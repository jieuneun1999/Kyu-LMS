"use client";

import { useState } from "react";
import { elapsedTime, isFinished, recordingPhase, type LectureDetail } from "@/features/lectures/domain";
import { LecturePill } from "./lecture-pill";

type SummaryAction = "summary" | "summary_publish" | "summary_unpublish";
const primary = "rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text disabled:opacity-50";
const secondary = "inline-flex min-h-[34px] items-center rounded-xl border border-border/80 bg-surface px-3.5 py-1.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-canvas hover:text-textPrimary disabled:opacity-50";
const pendingLabel: Record<SummaryAction, string> = {
  summary: "Generating summary…", summary_publish: "Publishing…", summary_unpublish: "Unpublishing…",
};

export function LectureSummary({ detail, onAction, onSegment }: {
  detail: LectureDetail; onAction: (action: SummaryAction) => Promise<void>; onSegment: (sequence: number) => void;
}) {
  const [pending, setPending] = useState<SummaryAction | null>(null);
  const [error, setError] = useState("");
  const { summary, canManage, recording } = detail;
  const finished = recording ? isFinished(recordingPhase(recording)) : false;

  async function run(action: SummaryAction) {
    if (pending) return;
    setPending(action);
    setError("");
    try { await onAction(action); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "That didn’t work. Try again."); }
    finally { setPending(null); }
  }

  let empty: string;
  if (!canManage) empty = "Your professor has not published a summary for this recording yet.";
  else if (!recording || !finished) empty = "A summary can be generated when the recording is complete.";
  else if (!detail.segments.length) empty = "This recording has no transcript to summarize.";
  else if (!detail.canSummarize) empty = "Lecture summaries are turned off right now.";
  else empty = "Generate a summary from this recording’s full transcript. Only you can see it until you publish it.";

  return (
    <section className="rounded-2xl border border-border/70 bg-surface shadow-2xs" aria-label="Lecture summary" aria-busy={pending !== null}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-bold">Lecture summary</h2>
        {summary && (canManage && !summary.published
          ? <LecturePill label="Draft · only you" tone="warning" />
          : <LecturePill label={canManage ? "Published to students" : "AI study summary"} tone={canManage ? "success" : "info"} />)}
      </div>
      <div className="space-y-3 p-4 sm:p-5">
        {summary ? <>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{summary.content}</p>
          <p className="text-xs text-textSecondary">
            Generated with {summary.model} from {summary.coverage === "full" ? "this recording’s full transcript" : "evenly spaced parts of this recording’s transcript"}
            {recording?.status === "incomplete" ? ". The recording is incomplete, so this covers only the transcript that was saved." : "."}
          </p>
          <div className="flex flex-wrap gap-2">{summary.citations.map((sequence, index) => {
            const segment = detail.segments.find(entry => entry.sequence === sequence);
            return segment && <button type="button" key={sequence + ":" + index} onClick={() => onSegment(sequence)}
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-link">[{index + 1}] {elapsedTime(segment.offset_ms)}</button>;
          })}</div>
          {canManage && <div className="flex flex-wrap items-center gap-2.5 border-t border-border/60 pt-3">
            {summary.published
              ? <button type="button" className={secondary} disabled={pending !== null} onClick={() => void run("summary_unpublish")}>
                  {pending === "summary_unpublish" ? pendingLabel.summary_unpublish : "Unpublish summary"}</button>
              : <>
                  <button type="button" className={primary} disabled={pending !== null} onClick={() => void run("summary_publish")}>
                    {pending === "summary_publish" ? pendingLabel.summary_publish : "Publish summary"}</button>
                  <span className="text-xs text-textSecondary">Students see it after you publish.</span>
                </>}
          </div>}
        </> : <>
          <p className="text-xs text-textSecondary">{empty}</p>
          {canManage && detail.canSummarize && (
            <button type="button" disabled={pending !== null} className={primary} onClick={() => void run("summary")}>
              {pending === "summary" ? pendingLabel.summary : "Generate summary"}
            </button>
          )}
        </>}
        {error && <p role="alert" className="text-xs text-warning">{error}</p>}
      </div>
    </section>
  );
}
