"use client";

import { useState } from "react";
import { elapsedTime, type LectureDetail } from "@/features/lectures/domain";
import { LecturePill } from "./lecture-pill";

export function LectureSummary({ detail, onGenerate, onSegment }: {
  detail: LectureDetail; onGenerate: () => Promise<void>; onSegment: (sequence: number) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const summary = detail.summary;
  async function generate() {
    setPending(true);
    setError("");
    try { await onGenerate(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Kyu could not generate a summary."); }
    finally { setPending(false); }
  }
  return (
    <section className="rounded-2xl border border-border/70 bg-surface shadow-2xs" aria-label="Lecture summary">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-sm font-bold">Lecture summary</h2>
        {summary && <LecturePill label="AI study summary" tone="info" />}
      </div>
      <div className="space-y-3 p-4 sm:p-5">
        {summary ? <>
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{summary.content}</p>
          <p className="text-xs text-textSecondary">Generated with {summary.model} from selected transcript excerpts.</p>
          <div className="flex flex-wrap gap-2">{summary.citations.map((sequence, index) => {
            const segment = detail.segments.find(entry => entry.sequence === sequence);
            return segment && <button type="button" key={sequence} onClick={() => onSegment(sequence)}
              className="rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-link">[{index + 1}] {elapsedTime(segment.offset_ms)}</button>;
          })}</div>
        </> : <>
          <p className="text-xs text-textSecondary">
            {detail.canStudy && detail.segments.length ? "Generate a study summary from approved excerpts of this transcript."
              : "A study summary requires a finished transcript and instructor approval."}
          </p>
          {detail.canStudy && detail.segments.length > 0 && <button type="button" disabled={pending}
            className="rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text disabled:opacity-50"
            onClick={() => void generate()}>{pending ? "Generating…" : "Generate study summary"}</button>}
          {error && <p role="alert" className="text-xs text-warning">{error}</p>}
        </>}
      </div>
    </section>
  );
}
