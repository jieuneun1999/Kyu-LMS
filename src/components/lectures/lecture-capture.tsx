"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import type { LectureDetail } from "@/features/lectures/domain";

type Capture = {
  token: string;
  controller: AbortController;
  recording: AbortController;
  deadline: number;
  stopMic?: () => void;
  sent: number;
  pending?: Promise<void>;
};

const primary = "rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text disabled:opacity-50";
const secondary = "rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold disabled:opacity-50";

function recordClip(stream: MediaStream, mimeType: string, timeMs: number, signal: AbortSignal) {
  return new Promise<Blob>((resolve, reject) => {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48000 });
    const chunks: Blob[] = [];
    const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
    const timer = window.setTimeout(stop, timeMs);
    const clear = () => { window.clearTimeout(timer); signal.removeEventListener("abort", stop); };
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => { clear(); reject(new Error("The browser stopped recording.")); };
    recorder.onstop = () => { clear(); resolve(new Blob(chunks, { type: mimeType })); };
    signal.addEventListener("abort", stop, { once: true });
    try { recorder.start(); } catch (error) { clear(); reject(error); }
  });
}

function monitorMicrophone(stream: MediaStream, update: (level: number | null) => void) {
  if (typeof AudioContext === "undefined") return;
  const context = new AudioContext();
  try {
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    source.connect(analyser);
    const waveform = new Float32Array(analyser.fftSize);
    void context.resume().catch(() => {});
    const timer = window.setInterval(() => {
      if (context.state !== "running") return update(null);
      analyser.getFloatTimeDomainData(waveform);
      const rms = Math.sqrt(waveform.reduce((sum, sample) => sum + sample * sample, 0) / waveform.length);
      update(Math.min(100, Math.round(rms * 400)));
    }, 100);
    return () => {
      window.clearInterval(timer);
      source.disconnect();
      void context.close().catch(() => {});
      update(null);
    };
  } catch {
    void context.close().catch(() => {});
  }
}

export function LectureCapture({ owner, path, detail, refresh }: {
  owner: string; path: string; detail: LectureDetail; refresh: () => Promise<void>;
}) {
  const [notice, setNotice] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [status, setStatus] = useState("idle");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(0);
  const [micLevel, setMicLevel] = useState<number | null>(null);
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = useState("");
  const capture = useRef<Capture | null>(null);
  const opening = useRef<AbortController | null>(null);
  const { lecture, limits } = detail;

  const end = useCallback((publisher?: string, incomplete = false) => fetch(path, {
    method: "POST", credentials: "same-origin", cache: "no-store", keepalive: true,
    headers: { "Content-Type": "application/json", "X-Kyu-Student": owner },
    body: JSON.stringify({ action: "end", publisher, incomplete }),
  }), [owner, path]);

  const stop = useCallback(async () => {
    if (opening.current) {
      opening.current.abort();
      return;
    }
    const active = capture.current;
    if (active) {
      setStatus("finishing");
      active.recording.abort();
      active.stopMic?.();
      return;
    }
    try {
      const response = await end(undefined, true);
      if (!response.ok) throw new Error("Kyu could not confirm that the session ended. Your microphone has stopped.");
    } finally {
      await refresh();
    }
  }, [end, refresh]);

  useEffect(() => {
    function cleanup() {
      opening.current?.abort();
      const active = capture.current;
      capture.current = null;
      active?.controller.abort();
      active?.stopMic?.();
      if (active) void end(active.token, true).catch(() => {});
    }
    window.addEventListener("pagehide", cleanup);
    return () => { window.removeEventListener("pagehide", cleanup); cleanup(); };
  }, [end]);

  async function send(active: Capture, file: Blob) {
    if (!file.size || file.size > limits.clipBytes) throw new Error("The audio clip exceeds its size limit or is empty.");
    const sequence = active.sent + 1;
    const response = await fetch(path + "/audio", {
      method: "POST", credentials: "same-origin", cache: "no-store",
      headers: {
        "X-Kyu-Student": owner, "X-Kyu-Publisher": active.token, "X-Kyu-Clip": crypto.randomUUID(),
        "X-Kyu-Sequence": String(sequence), "Content-Type": file.type || "application/octet-stream",
      },
      signal: AbortSignal.any([active.controller.signal, AbortSignal.timeout(41000)]),
      body: file,
    });
    const result: unknown = await response.json();
    if (!response.ok || !isObject(result) || result.ownerId !== owner || result.ok !== true) {
      const message = isObject(result) && isObject(result.error) && typeof result.error.message === "string" ? result.error.message : "The clip was not saved.";
      throw new Error(message);
    }
    active.sent = sequence;
    setSent(sequence);
    await refresh();
  }

  async function run(file?: File) {
    if (opening.current || capture.current || !agreed) return;
    setError("");
    setStatus("starting");
    const controller = new AbortController();
    opening.current = controller;
    let stream: MediaStream | undefined;
    let stopMonitor: (() => void) | undefined;
    const stopMicrophone = () => {
      stream?.getTracks().forEach(track => track.stop());
      stopMonitor?.();
      stopMonitor = undefined;
    };
    let token: string | undefined;
    let incomplete = false;
    try {
      const type = !file && typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus" : null;
      if (!file && (!type || !navigator.mediaDevices?.getUserMedia)) throw new Error("Microphone recording is unavailable in this browser. Use a short WebM or WAV file.");
      if (!file) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: device ? { deviceId: { exact: device } } : true, video: false });
        controller.signal.throwIfAborted();
        controller.signal.addEventListener("abort", stopMicrophone, { once: true });
        if (stream.getAudioTracks().length === 0) throw new Error("No microphone audio track is available.");
      }
      controller.signal.throwIfAborted();
      const payload = { action: "start", source: file ? "upload" : "microphone", noticeAccepted: true, publisher: crypto.randomUUID() };
      token = payload.publisher;
      const start = () => workspaceApi(owner, path, "POST", payload);
      const started = await start().catch(failure => {
        if (controller.signal.aborted || failure instanceof TaskApiError) throw failure;
        return start();
      });
      if (!isObject(started) || !isUuid(started.publisher) || started.publisher !== token || typeof started.deadline !== "string" || !Number.isFinite(Date.parse(started.deadline))) throw new Error("No recording session was started.");
      token = started.publisher;
      controller.signal.throwIfAborted();
      const active: Capture = {
        token, controller, recording: new AbortController(), deadline: Date.parse(started.deadline), sent: 0,
        stopMic: stopMicrophone,
      };
      capture.current = active;
      opening.current = null;
      setNotice(false);
      setAgreed(false);
      setStatus(file ? "uploading" : "recording");
      void refresh();
      if (file) await send(active, file);
      if (stream && type) {
        try { stopMonitor = monitorMicrophone(stream, setMicLevel); } catch { /* Capture still works without metering. */ }
        const recordSignal = AbortSignal.any([controller.signal, active.recording.signal]);
        while (!recordSignal.aborted && active.deadline - Date.now() > 2000) {
          const localStream = stream;
          if (localStream.getAudioTracks().every(track => track.readyState !== "live")) throw new Error("The microphone disconnected.");
          const clip = await recordClip(localStream, type, Math.min(18000, active.deadline - Date.now() - 1500), recordSignal);
          if (controller.signal.aborted) break;
          if (active.recording.signal.aborted) {
            await active.pending;
            if (!controller.signal.aborted && clip.size && Date.now() < active.deadline) await send(active, clip);
            break;
          }
          if (active.pending) throw new Error("A clip took too long to process. Recording stopped and some speech was missed.");
          active.pending = send(active, clip).catch(failure => {
            if (!controller.signal.aborted) {
              incomplete = true;
              controller.abort();
              setError((failure instanceof Error ? failure.message : "The clip failed.") + " Some speech may be missing.");
            }
          }).finally(() => { active.pending = undefined; });
        }
        active.stopMic?.();
        setStatus("finishing");
        await active.pending;
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        incomplete = true;
        controller.abort();
        setError((failure instanceof Error ? failure.message : "Capture stopped.") + (token ? " Some speech may be missing." : ""));
      }
    } finally {
      controller.signal.removeEventListener("abort", stopMicrophone);
      stopMicrophone();
      if (opening.current === controller) opening.current = null;
      if (token && (capture.current?.controller === controller || !capture.current)) {
        capture.current = null;
        try { if (!(await end(token, incomplete || controller.signal.aborted)).ok) setError("Kyu could not confirm that capture ended. Your microphone has stopped."); }
        catch { setError("Kyu could not confirm that capture ended. Your microphone has stopped."); }
        await refresh();
      }
      setStatus("idle");
    }
  }

  const live = detail.captureLive;
  const stillOpen = Boolean(lecture.capture_started_at && !lecture.capture_ended_at);
  const running = status !== "idle";
  const canStart = detail.sttEnabled && !lecture.capture_started_at && lecture.status === "published";
  return (
    <section className="space-y-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs" aria-label="Instructor transcription">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-bold">Lecture transcription</h2>
          <p role="status" className="text-textSecondary">
            {status === "recording" ? "Microphone active" : status === "finishing" ? "Saving captured audio…" : status === "uploading" ? "Processing audio upload" : status === "starting" ? "Opening capture…" :
              live ? "Capture is active in another tab" : stillOpen ? "Capture limit reached" : lecture.capture_started_at ? "Capture ended" : detail.sttEnabled ? "Microphone off" : "Transcription is disabled in this environment"}
            {" · "}{Math.max(sent, detail.segments.length)} clips saved · up to {limits.seconds < 60 ? `${limits.seconds} sec` : `${Math.floor(limits.seconds / 60)} min`}
          </p>
        </div>
        {canStart && !running && !notice && <button className={primary} type="button" onClick={() => {
          setNotice(true);
          void navigator.mediaDevices?.enumerateDevices().then(devices => setMicrophones(devices.filter(entry => entry.kind === "audioinput"))).catch(() => {});
        }}>Start Transcription</button>}
        {(running || stillOpen) && <button className={secondary} type="button" disabled={status === "finishing"} onClick={() => void stop().catch(failure => setError(String(failure.message)))}>End Transcription</button>}
      </div>
      {status === "recording" && micLevel !== null && <div className="flex flex-wrap items-center gap-2 text-textSecondary">
        <meter aria-label="Microphone input level" min={0} max={100} value={micLevel} className="h-2.5 w-24" />
        <span>{micLevel >= 3 ? "Sound detected" : "Waiting for sound"}</span>
      </div>}
      {error && <p role="alert" className="text-warning">{error}</p>}
      {notice && !running && canStart && (
        <div className="space-y-3 border-t border-border pt-3">
          <p>Kyu sends your selected microphone or uploaded clip to OpenRouter to transcribe it. Authorized course members can read the saved transcript. Use this only after giving the required notice and getting any required permission.</p>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
            <span>I gave the required notice and have permission to transcribe this audio.</span>
          </label>
          {microphones.length > 1 && <label className="flex items-center gap-2">Microphone
            <select className="rounded border border-border bg-canvas px-2 py-1" value={device} onChange={event => setDevice(event.target.value)}>
              <option value="">System default</option>
              {microphones.filter(entry => entry.deviceId).map((entry, index) =>
                <option key={entry.deviceId} value={entry.deviceId}>{entry.label || "Microphone " + (index + 1)}</option>)}
            </select>
          </label>}
          <div className="flex flex-wrap items-center gap-3">
            <button className={primary} type="button" disabled={!agreed} onClick={() => void run()}>Start microphone</button>
            <label className="flex flex-wrap items-center gap-2">Or upload WebM or WAV
              <input type="file" className="min-w-0 max-w-full" accept=".webm,.wav,audio/webm,audio/wav" disabled={!agreed} onChange={event => {
                const file = event.target.files?.[0];
                if (file) void run(file);
              }} />
            </label>
            <button className="font-semibold text-link" type="button" onClick={() => { setNotice(false); setAgreed(false); }}>Close</button>
          </div>
        </div>
      )}
    </section>
  );
}
