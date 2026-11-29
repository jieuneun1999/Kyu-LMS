"use client";

import { useState } from "react";
import { elapsedTime, isFinished, recordingPhase, type LectureDetail, type LectureSegment } from "@/features/lectures/domain";
import { summaryParts } from "@/features/lectures/summary-passages";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { LecturePill } from "./lecture-pill";
import { LectureSummaryProgress } from "./lecture-summary-progress";

type SummaryAction = "summary" | "summary_publish" | "summary_unpublish";
const primary = "rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text disabled:opacity-50";
const secondary = "inline-flex min-h-[34px] items-center rounded-xl border border-border/80 bg-surface px-3.5 py-1.5 text-xs font-semibold text-textSecondary transition-colors hover:bg-canvas hover:text-textPrimary disabled:opacity-50";
const pendingLabel = {
  summary_publish: "Publishing…", summary_unpublish: "Unpublishing…",
};

export function LectureSummary({ detail, onAction, onSegment }: {
  detail: LectureDetail; onAction: (action: SummaryAction) => Promise<void>; onSegment: (sequence: number) => void;
}) {
  const [pending, setPending] = useState<SummaryAction | null>(null);
  const [error, setError] = useState("");
  // Only a summary generated on this screen is revealed; one that already existed renders at rest.
  const [fresh, setFresh] = useState(false);
  const { summary, canManage, recording } = detail;
  const finished = recording ? isFinished(recordingPhase(recording)) : false;
  const generating = pending === "summary";

  async function run(action: SummaryAction) {
    if (pending) return;
    setPending(action);
    setError("");
    try {
      await onAction(action);
      if (action === "summary") setFresh(true);
    }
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
        <h2 className="flex items-center gap-2 text-sm font-bold">
          Lecture summary
          {fresh && summary && <KyuMascot pose="done" size={26} className="kyu-hop -my-1" />}
        </h2>
        {summary && (canManage && !summary.published
          ? <LecturePill label="Draft · only you" tone="warning" />
          : <LecturePill label={canManage ? "Published to students" : "AI study summary"} tone={canManage ? "success" : "info"} />)}
      </div>
      <div className="space-y-3 p-4 sm:p-5">
        {summary ? <>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
            <SummaryText text={summary.content} reveal={fresh} citations={summary.citations} segments={detail.segments} onSegment={onSegment} />
          </p>
          <p className="text-xs text-textSecondary">
            Generated with {summary.model} from {summary.coverage === "full" ? "this recording’s full transcript" : "evenly spaced parts of this recording’s transcript"}
            {recording?.status === "incomplete" ? ". The recording is incomplete, so this covers only the transcript that was saved." : "."}
          </p>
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
        </> : generating ? <LectureSummaryProgress segments={detail.segments} /> : <>
          <p className="text-xs text-textSecondary">{empty}</p>
          {canManage && detail.canSummarize && (
            <button type="button" disabled={pending !== null} className={primary} onClick={() => void run("summary")}>
              Generate summary
            </button>
          )}
        </>}
        {error && <p role="alert" className="text-xs text-warning">{error}</p>}
      </div>
    </section>
  );
}

const REVEAL_MS = 1400;

/**
 * The model cites passages as [N]; each marker becomes a link to the first segment of that passage.
 * A fresh summary resolves word by word like the live transcript, with every word in the DOM from the first frame.
 */
function SummaryText({ text, reveal, citations, segments, onSegment }: {
  text: string; reveal: boolean; citations: number[]; segments: LectureSegment[]; onSegment: (sequence: number) => void;
}) {
  const parts = summaryParts(text);
  const step = Math.min(42, REVEAL_MS / Math.max(1, parts.filter(part => part.kind !== "space").length));
  let index = 0;
  return <>{parts.map((part, key) => {
    if (part.kind === "space") return part.text;
    const delay = reveal ? { className: "kyu-word", style: { animationDelay: Math.round(index++ * step) + "ms" } } : {};
    const sequence = part.kind === "cite" ? citations[part.passage - 1] : undefined;
    const segment = sequence === undefined ? undefined : segments.find(entry => entry.sequence === sequence);
    if (!segment) return reveal ? <span key={key} {...delay}>{part.text}</span> : part.text;
    return <span key={key} {...delay}>
      <button type="button" onClick={() => onSegment(segment.sequence)} aria-label={"Jump to " + elapsedTime(segment.offset_ms) + " in the transcript"}
        title={elapsedTime(segment.offset_ms)}
        className="ml-1 inline-flex h-[18px] min-w-[18px] -translate-y-px items-center justify-center rounded-md bg-info-bg px-1 align-middle text-[10px] font-bold tabular-nums text-link transition-colors hover:bg-primary hover:text-primary-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary">
        {part.kind === "cite" && part.passage}
      </button>
    </span>;
  })}</>;
}
