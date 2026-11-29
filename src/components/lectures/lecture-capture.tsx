"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, Plus, RotateCcw, Square, Upload } from "lucide-react";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import { elapsedTime, isFinished, recordingPhase, UPLOAD_GRACE_MS, type LectureDetail } from "@/features/lectures/domain";
import { cn } from "@/lib/utils";
import { LectureLiveMeter, type VoiceState } from "./lecture-live-meter";

export type CapturePhase = "idle" | "starting" | "listening" | "uploading" | "finishing";
export type CaptureActivity = { phase: CapturePhase; transcribing: boolean; recording: string | null };

type Capture = {
  recording: string;
  token: string;
  controller: AbortController;
  stopping: AbortController;
  deadline: number;
  pending?: Promise<void>;
};

const CLIP_MS = 12_000;
const MIN_FINAL_CLIP_MS = 700;
const primary = "inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-2xs transition-colors hover:bg-primary-hover disabled:opacity-50 sm:min-h-[34px]";
const secondary = "inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-surface px-4 py-2 text-xs font-bold text-textPrimary transition-colors hover:bg-canvas disabled:opacity-50 sm:min-h-[34px]";

function recordClip(stream: MediaStream, mimeType: string, timeMs: number, signal: AbortSignal) {
  return new Promise<{ blob: Blob; ms: number }>((resolve, reject) => {
    signal.throwIfAborted();
    const recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 48000 });
    const chunks: Blob[] = [];
    let began = performance.now();
    const stop = () => { if (recorder.state !== "inactive") recorder.stop(); };
    const timer = window.setTimeout(stop, timeMs);
    const clear = () => { window.clearTimeout(timer); signal.removeEventListener("abort", stop); };
    recorder.onstart = () => { began = performance.now(); };
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    recorder.onerror = () => { clear(); reject(new Error("The browser stopped recording.")); };
    recorder.onstop = () => { clear(); resolve({ blob: new Blob(chunks, { type: mimeType }), ms: performance.now() - began }); };
    signal.addEventListener("abort", stop, { once: true });
    try { recorder.start(); } catch (error) { clear(); reject(error); }
  });
}

function openAnalyser(stream: MediaStream) {
  if (typeof AudioContext === "undefined") return null;
  const context = new AudioContext();
  try {
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.6;
    source.connect(analyser);
    void context.resume().catch(() => {});
    return { analyser, close: () => { source.disconnect(); void context.close().catch(() => {}); } };
  } catch {
    void context.close().catch(() => {});
    return null;
  }
}

function minutes(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
}

export function LectureCapture({ owner, path, detail, refresh, onSelect, onActivity, history, footer }: {
  owner: string; path: string; detail: LectureDetail; refresh: () => Promise<void>;
  onSelect: (recording: string | null) => Promise<void>;
  onActivity: (activity: CaptureActivity) => void;
  history?: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const [notice, setNotice] = useState<"start" | "resume" | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [phase, setPhase] = useState<CapturePhase>("idle");
  const [transcribing, setTranscribing] = useState(false);
  const [error, setError] = useState("");
  const [voice, setVoice] = useState<VoiceState>("quiet");
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [microphones, setMicrophones] = useState<MediaDeviceInfo[]>([]);
  const [device, setDevice] = useState("");
  const [liveRecording, setLiveRecording] = useState<string | null>(null);
  const capture = useRef<Capture | null>(null);
  const opening = useRef<AbortController | null>(null);
  const { limits, usage, recordings, recording: selected } = detail;

  useEffect(() => { onActivity({ phase, transcribing, recording: liveRecording }); }, [onActivity, phase, transcribing, liveRecording]);
  useEffect(() => {
    if (phase !== "listening") return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  const end = useCallback((recording: string, publisher?: string, incomplete = false) => fetch(path, {
    method: "POST", credentials: "same-origin", cache: "no-store", keepalive: true,
    headers: { "Content-Type": "application/json", "X-Kyu-Student": owner },
    body: JSON.stringify({ action: "end", recording, publisher, incomplete }),
  }), [owner, path]);

  useEffect(() => {
    function cleanup() {
      opening.current?.abort();
      const active = capture.current;
      capture.current = null;
      active?.controller.abort();
      if (active) void end(active.recording, active.token, true).catch(() => {});
    }
    window.addEventListener("pagehide", cleanup);
    return () => { window.removeEventListener("pagehide", cleanup); cleanup(); };
  }, [end]);

  async function send(active: Capture, file: Blob) {
    if (!file.size || file.size > limits.clipBytes) throw new Error("The audio clip exceeds its size limit or is empty.");
    const clipId = crypto.randomUUID();
    setTranscribing(true);
    try {
      for (let attempt = 0; ; attempt++) {
        let response: Response;
        try {
          response = await fetch(path + "/audio", {
            method: "POST", credentials: "same-origin", cache: "no-store",
            headers: {
              "X-Kyu-Student": owner, "X-Kyu-Recording": active.recording, "X-Kyu-Publisher": active.token,
              "X-Kyu-Clip": clipId, "Content-Type": file.type || "application/octet-stream",
            },
            signal: AbortSignal.any([active.controller.signal, AbortSignal.timeout(41000)]),
            body: file,
          });
        } catch (failure) {
          // The same clip ID makes a retry safe: the server never sends one clip to the provider twice.
          if (attempt === 0 && !active.controller.signal.aborted) continue;
          throw failure;
        }
        const result: unknown = await response.json().catch(() => null);
        if (!response.ok || !isObject(result) || result.ownerId !== owner || result.ok !== true) {
          const message = isObject(result) && isObject(result.error) && typeof result.error.message === "string" ? result.error.message : "The clip was not saved.";
          throw new Error(message);
        }
        break;
      }
    } finally {
      setTranscribing(false);
    }
    await refresh();
  }

  async function run(mode: "start" | "resume", file?: File) {
    if (opening.current || capture.current || !agreed) return;
    setError("");
    setPhase("starting");
    const controller = new AbortController();
    opening.current = controller;
    let stream: MediaStream | undefined;
    let meter: ReturnType<typeof openAnalyser> = null;
    const stopMicrophone = () => {
      stream?.getTracks().forEach(track => track.stop());
      meter?.close();
      meter = null;
      setAnalyser(null);
    };
    let active: Capture | undefined;
    // Set as soon as the server confirms the attempt, so a cancel during opening still ends what was created.
    let begun: { recording: string; token: string } | undefined;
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
      const publisher = crypto.randomUUID();
      const payload = {
        action: mode, recording: mode === "resume" ? selected?.id : undefined,
        source: file ? "upload" : "microphone", noticeAccepted: true, publisher,
      };
      const begin = () => workspaceApi(owner, path, "POST", payload);
      const started = await begin().catch(failure => {
        if (controller.signal.aborted || failure instanceof TaskApiError) throw failure;
        return begin();
      });
      if (!isObject(started) || !isUuid(started.recording) || started.publisher !== publisher || typeof started.deadline !== "string" || !Number.isFinite(Date.parse(started.deadline))) throw new Error("No recording was started.");
      begun = { recording: started.recording, token: publisher };
      setNotice(null);
      setAgreed(false);
      controller.signal.throwIfAborted();
      active = { recording: started.recording, token: publisher, controller, stopping: new AbortController(), deadline: Date.parse(started.deadline) };
      capture.current = active;
      opening.current = null;
      setLiveRecording(active.recording);
      setStartedAt(Date.now());
      setPhase(file ? "uploading" : "listening");
      void onSelect(active.recording);
      if (file) await send(active, file);
      if (stream && type) {
        meter = openAnalyser(stream);
        setAnalyser(meter?.analyser ?? null);
        const capturing = active;
        const recordSignal = AbortSignal.any([controller.signal, capturing.stopping.signal]);
        while (!recordSignal.aborted && capturing.deadline - Date.now() > 1000) {
          if (stream.getAudioTracks().every(track => track.readyState !== "live")) throw new Error("The microphone disconnected.");
          const length = Math.min(CLIP_MS, capturing.deadline - Date.now() - 500);
          const recorded = await recordClip(stream, type, length, recordSignal);
          if (controller.signal.aborted) break;
          if (capturing.stopping.signal.aborted) {
            setPhase("finishing");
            await capturing.pending;
            // The server accepts clips reserved within the grace window, so a final clip recorded before End is kept.
            if (!controller.signal.aborted && recorded.blob.size && recorded.ms >= MIN_FINAL_CLIP_MS
                && Date.now() < capturing.deadline + UPLOAD_GRACE_MS - 2000) await send(capturing, recorded.blob);
            break;
          }
          if (capturing.pending) throw new Error("A clip took too long to process. Recording stopped and some speech was missed.");
          capturing.pending = send(capturing, recorded.blob).catch(failure => {
            if (!controller.signal.aborted) {
              incomplete = true;
              controller.abort();
              setError((failure instanceof Error ? failure.message : "The clip failed.") + " Some speech may be missing.");
            }
          }).finally(() => { capturing.pending = undefined; });
        }
        setPhase("finishing");
        stopMicrophone();
        await capturing.pending;
      }
    } catch (failure) {
      if (!controller.signal.aborted) {
        incomplete = true;
        controller.abort();
        setError((failure instanceof Error ? failure.message : "Capture stopped.") + (active ? " Some speech may be missing." : ""));
      }
    } finally {
      controller.signal.removeEventListener("abort", stopMicrophone);
      stopMicrophone();
      if (opening.current === controller) opening.current = null;
      if (begun && (!capture.current || capture.current === active)) {
        capture.current = null;
        setPhase("finishing");
        try { if (!(await end(begun.recording, begun.token, incomplete)).ok) setError("Kyu could not confirm that the recording ended. Your microphone has stopped."); }
        catch { setError("Kyu could not confirm that the recording ended. Your microphone has stopped."); }
        await refresh();
      }
      setLiveRecording(null);
      setStartedAt(null);
      setPhase("idle");
    }
  }

  async function stop() {
    if (opening.current) { opening.current.abort(); return; }
    const active = capture.current;
    if (active) {
      setPhase("finishing");
      active.stopping.abort();
      return;
    }
    const open = recordings.find(entry => entry.status === "recording");
    if (!open) return;
    try {
      if (!(await end(open.id, undefined, true)).ok) throw new Error("Kyu could not confirm that the recording ended.");
    } finally {
      await refresh();
    }
  }

  const running = phase !== "idle";
  const openElsewhere = !running ? recordings.find(entry => entry.status === "recording" || entry.status === "processing") : undefined;
  const elsewherePhase = openElsewhere && recordingPhase(openElsewhere);
  const remainingMs = usage ? usage.limitMs - usage.usedMs : 0;
  const canCapture = detail.sttEnabled && detail.lecture.status === "published" && !openElsewhere && remainingMs >= 5000;
  const canResume = canCapture && selected && isFinished(selected.status);
  const live = phase === "listening" || phase === "uploading";
  const statusText = phase === "starting" ? "Starting…"
    : phase === "finishing" ? "Saving the last passage…"
    : phase === "uploading" ? "Transcribing your upload…"
    : phase === "listening" ? (voice === "speech" ? "Recording · hearing you" : voice === "silent" ? "Recording · no sound, check your microphone" : "Recording")
    : elsewherePhase === "recording" ? "Recording in another tab"
    : elsewherePhase === "processing" ? "Saving the last recording…"
    : !detail.sttEnabled ? "Transcription is off for this course"
    : remainingMs < 5000 ? "Transcription time used up"
    : "Not recording";
  const usedShare = usage ? Math.min(1, usage.usedMs / usage.limitMs) : 0;
  const choices = microphones.filter(entry => entry.deviceId && entry.deviceId !== "default" && entry.deviceId !== "communications");

  return (
    <section aria-label="Lecture recording"
      className={cn("overflow-hidden rounded-2xl border bg-surface text-xs shadow-2xs transition-colors duration-300",
        live ? "border-info-border" : "border-border/70")}>
      <div className="grid gap-3 px-4 py-3.5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className={cn("relative grid h-10 w-10 shrink-0 place-items-center rounded-full",
            live ? "bg-info-bg text-info" : "bg-button-secondary text-textSecondary")}>
            {live && <span className="kyu-live-halo absolute inset-0 rounded-full" />}
            <Mic className="relative h-4 w-4" />
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <h2 className="text-[13px] font-bold text-textPrimary">Transcription</h2>
              <p role="status" aria-live="polite" className={cn("font-semibold", live ? "text-info" : "text-textSecondary")}>{statusText}</p>
            </div>
            {usage && <div className="flex items-center gap-2 text-[11px] text-textSecondary">
              <span className="h-1 w-20 overflow-hidden rounded-full bg-border" aria-hidden="true">
                <span className={cn("block h-full rounded-full", usedShare >= 0.85 ? "bg-warning" : "bg-primary")} style={{ width: usedShare * 100 + "%" }} />
              </span>
              <span className="tabular-nums">{minutes(usage.usedMs)} of {minutes(usage.limitMs)} used</span>
            </div>}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          {!running && !notice && canResume && <button type="button" className={cn(secondary, "justify-center")} onClick={() => { setNotice("resume"); listMicrophones(); }}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Resume</button>}
          {!running && !notice && canCapture && <button type="button" className={cn(primary, "justify-center", !canResume && "col-span-2")} onClick={() => { setNotice("start"); listMicrophones(); }}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />New recording</button>}
          {(running || elsewherePhase === "recording") && <button type="button" className={cn(secondary, "col-span-2 justify-center")} disabled={phase === "finishing"}
            onClick={() => void stop().catch(failure => setError(String(failure.message)))}>
            <Square className="h-3 w-3 fill-current" aria-hidden="true" />{phase === "finishing" ? "Ending…" : "End recording"}</button>}
        </div>
      </div>

      {phase === "listening" && (
        <div className="flex items-center gap-4 border-t border-border px-4 py-3">
          <span className="font-mono text-lg font-bold tabular-nums text-textPrimary">{startedAt ? elapsedTime(now - startedAt).replace(/^00:/, "") : "00:00"}</span>
          <LectureLiveMeter analyser={analyser} onVoice={setVoice}
            className={cn("min-w-0 flex-1 justify-start transition-colors duration-300", voice === "speech" ? "text-info" : "text-textTertiary")} />
          {transcribing && <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold text-info">
            <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current kyu-blink" />Transcribing</span>}
        </div>
      )}

      {error && <p role="alert" className="border-t border-border px-4 py-2.5 text-warning">{error}</p>}
      {notice && !running && (notice === "start" ? canCapture : canResume) && (
        <div className="space-y-3 border-t border-border bg-canvas/60 px-4 py-3.5">
          <p className="font-semibold text-textPrimary">
            {notice === "resume" ? "Resume adds to the end of this recording." : "A new recording gets its own dated transcript."}
          </p>
          <label className="flex min-h-[40px] cursor-pointer items-start gap-2.5 text-textPrimary">
            <input type="checkbox" className="mt-0.5 h-4.5 w-4.5 shrink-0 cursor-pointer accent-primary" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
            <span>I told the class this lecture is being transcribed and have permission to do so.</span>
          </label>
          <details className="text-textSecondary">
            <summary className="cursor-pointer list-none font-semibold text-link [&::-webkit-details-marker]:hidden">Where the audio goes</summary>
            <p className="mt-1.5 leading-relaxed">Kyu sends the audio to OpenRouter for transcription and does not keep it. Enrolled course members can read the saved transcript.</p>
          </details>
          {choices.length > 1 && <label className="block space-y-1 font-semibold text-textPrimary">Microphone
            <select className="block min-h-[40px] w-full rounded-xl border border-border bg-surface px-3 text-xs font-normal sm:w-80" value={device} onChange={event => setDevice(event.target.value)}>
              <option value="">System default</option>
              {choices.map((entry, index) => <option key={entry.deviceId} value={entry.deviceId}>{entry.label || "Microphone " + (index + 1)}</option>)}
            </select>
          </label>}
          <div className="flex flex-wrap items-center gap-2">
            <button className={primary} type="button" disabled={!agreed} onClick={() => void run(notice)}>
              <Mic className="h-3.5 w-3.5" aria-hidden="true" />Start recording</button>
            <label className={cn(secondary, "cursor-pointer", !agreed && "pointer-events-none opacity-50")}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />Upload audio
              <input type="file" className="sr-only" accept=".webm,.wav,audio/webm,audio/wav" disabled={!agreed} onChange={event => {
                const file = event.target.files?.[0];
                if (file) void run(notice, file);
              }} />
            </label>
            <button className="min-h-[40px] px-2 font-semibold text-textSecondary hover:text-textPrimary" type="button" onClick={() => { setNotice(null); setAgreed(false); }}>Cancel</button>
          </div>
        </div>
      )}
      {history && <div className="border-t border-border">{history}</div>}
      {footer && <div className="space-y-2.5 border-t border-border px-4 py-2.5 empty:hidden">{footer}</div>}
    </section>
  );

  function listMicrophones() {
    void navigator.mediaDevices?.enumerateDevices().then(devices => setMicrophones(devices.filter(entry => entry.kind === "audioinput"))).catch(() => {});
  }
}
