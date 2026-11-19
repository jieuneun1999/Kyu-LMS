"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { TaskApiError, workspaceApi } from "@/features/personal-tasks/client";
import type { LectureDetail } from "@/features/lectures/domain";

export function useLectureFeed(owner: string, courseId: string, lectureId: string) {
  const [detail, setDetail] = useState<LectureDetail | null>(null);
  const [error, setError] = useState("");
  const [connected, setConnected] = useState(false);
  const load = useRef<() => Promise<void>>(async () => {});
  const refresh = useCallback(() => load.current(), []);
  const path = "/api/lectures/" + courseId + "/" + lectureId;

  useEffect(() => {
    let disposed = false, denied = false, inFlight: Promise<void> | undefined, queued = false;
    let disconnect: (() => void) | undefined;
    async function fetchSnapshot() {
      if (disposed || denied) return;
      try {
        const result = await workspaceApi(owner, path) as LectureDetail;
        if (disposed) return;
        setDetail(result);
        setError("");
      } catch (failure) {
        if (disposed) return;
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

  return { detail, error, connected, refresh, path };
}
