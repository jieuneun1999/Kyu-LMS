"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useStudent } from "@/components/auth/student-provider";
import { TaskApiError } from "@/features/personal-tasks/client";
import { readSimulated, turnInSimulated, type SimulatedReadback } from "@/features/simulated-lms/client";
import type { GoogleSubmissionView } from "@/features/submissions/google-pilot";
import { useAcademicStore } from "@/stores/academic-store";
import type { LiveSubmission } from "@/components/organisms/submission-panel";

type Phase = "turn_in" | "refresh" | "reconnect";
const RECONNECT = ["RECONNECT_REQUIRED", "NOT_CONNECTED"];

/** Maps a simulated readback onto the view Mae's submission panel already renders. */
function toView(readback: SimulatedReadback, verifiedAt: string): GoogleSubmissionView {
  const done = readback?.state === "turned_in" || readback?.state === "returned";
  return {
    capability: "eligible",
    state: readback?.state === "returned" ? "RETURNED" : done ? "TURNED_IN" : null,
    verifiedAt: done ? verifiedAt : null,
    file: done && readback?.fileName ? { name: readback.fileName, state: "attached" } : null,
    pending: false,
  };
}

const reconnectView: GoogleSubmissionView = { capability: "reconnect_required", state: null, verifiedAt: null, file: null, pending: false };

/** Drives SubmissionPanel for a Simulated Microsoft Teams item. "Turned in" appears only after Kyu's own readback. */
export function useSimulatedSubmission(itemId: string | null): LiveSubmission {
  const { id: ownerId } = useStudent();
  const router = useRouter();
  const [readback, setReadback] = useState<SimulatedReadback>(null);
  const [result, setResult] = useState<GoogleSubmissionView | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase | null>(null);
  const [error, setError] = useState<string | null>(null);
  const operation = useRef(false);

  async function load(id: string) {
    try {
      const next = await readSimulated(ownerId, id);
      setReadback(next);
      setResult(toView(next, new Date().toISOString()));
    } catch (reason) {
      if (reason instanceof TaskApiError && RECONNECT.includes(reason.code)) { setResult(reconnectView); return; }
      throw reason;
    }
  }

  // Background sync updates the stored state; re-read the receipt when it changes (for example, returned with feedback).
  const syncedStamp = useAcademicStore((store) => {
    const synced = itemId ? store.items.find((item) => item.id === itemId)?.simulated : undefined;
    return synced ? `${synced.state}|${synced.feedback?.at ?? synced.grade?.publishedAt ?? ""}` : "";
  });

  useEffect(() => {
    if (!itemId) return;
    let active = true;
    readSimulated(ownerId, itemId)
      .then((next) => { if (active) { setReadback(next); setResult(toView(next, new Date().toISOString())); } })
      .catch((reason) => {
        if (!active) return;
        if (reason instanceof TaskApiError && RECONNECT.includes(reason.code)) setResult(reconnectView);
        else setError(reason instanceof Error ? reason.message : "The submission status could not be read.");
      });
    return () => { active = false; };
  }, [ownerId, itemId, syncedStamp]);

  async function perform(action: "refresh" | "reconnect" | "submit") {
    if (!itemId || operation.current) return;
    if (action === "reconnect") { router.push("/settings?tab=account-connections"); return; }
    operation.current = true;
    setError(null);
    try {
      if (action === "submit") {
        if (!file) return;
        setPhase("turn_in");
        await turnInSimulated(ownerId, itemId, file);
        setFile(null);
      } else {
        setPhase("refresh");
      }
      await load(itemId);
      if (action === "submit") await useAcademicStore.getState().loadTasks();
    } catch (reason) {
      if (reason instanceof TaskApiError && ["UNAUTHENTICATED", "SESSION_CHANGED"].includes(reason.code)) useAcademicStore.getState().sessionChanged();
      setError(reason instanceof Error ? reason.message : "The simulated LMS did not confirm the change. Check status before retrying.");
      setResult(null);
      try { await load(itemId); } catch { /* Status stays unknown until a successful readback. */ }
    } finally {
      setPhase(null);
      operation.current = false;
    }
  }

  return {
    result, file, setFile, phase, error, perform,
    feedback: readback?.feedback ?? null,
    grade: readback?.grade ?? null,
    returned: readback?.state === "returned",
    submittedAt: readback?.submittedAt ?? null,
    late: readback?.late ?? false,
  };
}
