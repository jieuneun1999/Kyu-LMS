"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, FileUp, MessageSquareText } from "lucide-react";
import { useStudent } from "@/components/auth/student-provider";
import { TaskApiError } from "@/features/personal-tasks/client";
import type { AcademicItem } from "@/features/academic-items/types";
import { SIMULATED_ACCEPT, SIMULATED_DISCLAIMER, SIMULATED_MAX_BYTES, SIMULATED_RECEIPT_LABEL } from "@/features/simulated-lms/contract";
import { readSimulated, turnInSimulated, type SimulatedReadback } from "@/features/simulated-lms/client";
import { useAcademicStore } from "@/stores/academic-store";
import { cn } from "@/lib/utils";

const stamp = (iso: string) => new Intl.DateTimeFormat("en-PH", { timeZone: "Asia/Manila", dateStyle: "medium", timeStyle: "short" }).format(new Date(iso));

/** Turn in to CourseBridge through Kyu. Success is shown only after Kyu's independent readback. */
export function SimulatedSubmissionPanel({ item }: { item: AcademicItem }) {
  const { id: ownerId } = useStudent();
  const [readback, setReadback] = useState<SimulatedReadback | undefined>(undefined);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    readSimulated(ownerId, item.id).then((r) => { if (active) setReadback(r); })
      .catch((e) => { if (active) { setReadback(undefined); setError(e instanceof Error ? e.message : "Status unavailable."); } });
    return () => { active = false; };
  }, [ownerId, item.id]);

  const state = readback === undefined ? item.simulated?.state ?? "assigned" : readback?.state ?? "assigned";
  const confirmed = readback !== undefined ? state !== "assigned" : !!item.simulated?.confirmedAt;
  const feedback = readback?.feedback ?? item.simulated?.feedback ?? null;

  function choose(next: File | null) {
    setError(null);
    if (!next) return setFile(null);
    if (!/\.(pdf|docx|pptx)$/i.test(next.name)) return setError("Choose a PDF, DOCX or PPTX file.");
    if (next.size > SIMULATED_MAX_BYTES) return setError("Files must be 10 MB or smaller.");
    setFile(next);
  }

  async function submit() {
    if (!file || busy) return;
    setBusy(true); setError(null);
    try {
      await turnInSimulated(ownerId, item.id, file);
      setReadback(await readSimulated(ownerId, item.id));
      setFile(null);
      await useAcademicStore.getState().loadTasks();
    } catch (e) {
      if (e instanceof TaskApiError && ["UNAUTHENTICATED", "SESSION_CHANGED"].includes(e.code)) useAcademicStore.getState().sessionChanged();
      setError(e instanceof Error ? e.message : "The submission could not be confirmed.");
    } finally { setBusy(false); }
  }

  return (
    <section aria-label="Simulated LMS submission" aria-busy={busy} className="rounded-2xl border border-border bg-surface p-5 space-y-4 shadow-xs">
      <div className="space-y-1">
        <h2 className="text-sm font-bold text-textPrimary">Your work</h2>
        <p className="text-[11px] text-textTertiary">{SIMULATED_DISCLAIMER}</p>
      </div>

      {confirmed ? (
        <div role="status" className="rounded-xl border border-success-border bg-success-bg p-3 space-y-1">
          <p className="flex items-center gap-1.5 text-sm font-bold text-success"><CheckCircle2 className="h-4 w-4" />{state === "returned" ? `Returned · ${SIMULATED_RECEIPT_LABEL}` : SIMULATED_RECEIPT_LABEL}</p>
          {readback?.fileName && <p className="text-xs text-textSecondary break-all">{readback.fileName}</p>}
          {readback?.submittedAt && <p className="text-[11px] text-textTertiary">Turned in {stamp(readback.submittedAt)} · Manila{readback.late ? " · Late" : ""}</p>}
          <p className="text-[11px] text-textTertiary">Kyu re-read this submission from the simulated LMS. It is not an official school record.</p>
        </div>
      ) : (
        <div className="space-y-3">
          <input ref={input} type="file" accept={SIMULATED_ACCEPT} className="sr-only" onChange={(e) => choose(e.target.files?.[0] ?? null)} />
          <button type="button" disabled={busy} onClick={() => input.current?.click()}
            className="w-full min-h-[44px] rounded-xl border border-dashed border-border bg-canvas px-4 py-3 text-xs font-semibold text-textSecondary hover:bg-button-secondary/80 transition-colors flex items-center justify-center gap-2 disabled:opacity-50">
            <FileUp className="h-4 w-4" />{file ? file.name : "Attach PDF, DOCX or PPTX (max 10 MB)"}
          </button>
          <button type="button" disabled={!file || busy} onClick={() => void submit()}
            className={cn("w-full min-h-[44px] rounded-xl bg-primary px-4 py-2.5 text-xs font-bold text-primary-text transition-colors hover:bg-primary-hover disabled:opacity-50", busy && "cursor-wait")}>
            {busy ? "Turning in and confirming…" : "Turn in to simulated LMS"}
          </button>
        </div>
      )}

      {feedback && (
        <div className="rounded-xl border border-border bg-canvas p-3 space-y-1">
          <p className="flex items-center gap-1.5 text-xs font-bold text-textPrimary"><MessageSquareText className="h-3.5 w-3.5" />Teacher feedback</p>
          <p className="whitespace-pre-wrap break-words text-xs text-textSecondary">{feedback.text}</p>
          <p className="text-[11px] text-textTertiary">{stamp(feedback.at)} · Manila</p>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </section>
  );
}
