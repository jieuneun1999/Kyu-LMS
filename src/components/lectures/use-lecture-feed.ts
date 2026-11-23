"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import type { LectureDetail } from "@/features/lectures/domain";

function linkedSegment() {
  if (typeof window === "undefined") return null;
  const match = /^#segment-([1-9]\d{0,2})$/.exec(window.location.hash);
  return match ? Number(match[1]) : null;
}

// The server picks the live or latest recording unless the viewer chose one, or arrived through a cited segment.
export function useLectureFeed(owner: string, courseId: string, lectureId: string) {
  const [detail, setDetail] = useState<LectureDetail | null>(null);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const load = useRef<() => Promise<void>>(async () => {});
  const choice = useRef<{ recording?: string; segment?: number }>({});
  const refresh = useCallback(() => load.current(), []);
  const path = "/api/lectures/" + courseId + "/" + lectureId;
  const select = useCallback((recording: string | null) => {
    choice.current = recording ? { recording } : {};
    return load.current();
  }, []);
  const follow = useCallback((segment: number) => {
    choice.current = { segment };
    return load.current();
  }, []);

  useEffect(() => {
    let disposed = false, denied = false, inFlight: Promise<void> | undefined, queued = false;
    let disconnect: (() => void) | undefined;
    const segment = linkedSegment();
    if (segment) choice.current = { segment };
    async function fetchSnapshot() {
      if (disposed || denied) return;
      const { recording, segment } = choice.current;
      const query = recording ? "?recording=" + recording : segment ? "?segment=" + segment : "";
      try {
        const result = await workspaceApi(owner, path + query) as LectureDetail;
        if (disposed || choice.current.recording !== recording) return;
        setDetail(result);
        setError("");
      } catch (failure) {
        if (disposed) return;
        if (failure instanceof TaskApiError && failure.code === "NOT_FOUND" && recording) {
          choice.current = {};
          queued = true;
          return;
        }
        if (failure instanceof TaskApiError && ["NOT_FOUND", "UNAUTHENTICATED", "SESSION_CHANGED"].includes(failure.code)) {
          denied = true;
          disconnect?.();
          setDetail(null);
        }
        setError(failure instanceof Error ? failure.message : "The lecture could not be loaded.");
      }
    }
    load.current = async () => {
      if (inFlight) {
        queued = true;
        return inFlight;
      }
      inFlight = (async () => {
        do { queued = false; await fetchSnapshot(); } while (queued && !disposed && !denied);
      })();
      try { await inFlight; } finally { inFlight = undefined; }
    };
    void (async () => {
      await load.current();
      if (disposed || denied) return;
      try {
        const client = createClient();
        const { data: { session } } = await client.auth.getSession();
        if (disposed || denied || session?.user.id !== owner) return;
        await client.realtime.setAuth();
        if (disposed || denied) return;
        const channel = client.channel("kyu-lecture:" + lectureId, { config: { private: true } })
          .on("broadcast", { event: "changed" }, () => void load.current());
        disconnect = () => { if (!disposed) setConnected(false); void client.removeChannel(channel); };
        channel.subscribe(status => {
          if (disposed || denied) return;
          setConnected(status === "SUBSCRIBED");
          if (status === "SUBSCRIBED") void load.current();
        });
      } catch {
        if (!disposed) setConnected(false);
      }
    })();
    const poll = window.setInterval(() => { if (document.visibilityState === "visible") void load.current(); }, 12000);
    const online = () => void load.current();
    window.addEventListener("online", online);
    document.addEventListener("visibilitychange", online);
    return () => {
      disposed = true;
      disconnect?.();
      window.clearInterval(poll);
      window.removeEventListener("online", online);
      document.removeEventListener("visibilitychange", online);
    };
  }, [path, lectureId, owner]);

  return { detail, error, connected, refresh, select, follow, path };
}
