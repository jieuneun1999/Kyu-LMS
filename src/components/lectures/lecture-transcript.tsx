"use client";

import { SoftBookmarkIcon, SoftCopyIcon } from "@/components/atoms";
import { elapsedTime, type LectureSegment } from "@/features/lectures/domain";
import { LecturePill } from "./lecture-pill";

export function LectureTranscript({ segments, live, connected, source, onBookmark, onCopy, bookmarked }: {
  segments: LectureSegment[]; live: boolean; connected: boolean; source: "microphone" | "upload" | null;
  bookmarked: Set<number>;
  onBookmark: (sequence: number) => void;
  onCopy: (text: string) => void;
}) {
  const gap = segments.some((segment, index) => segment.sequence !== index + 1);
  return (
    <section className="overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs" aria-label="Lecture transcript">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-sm font-bold">Transcript</h2>
          <p className="text-[11px] text-textSecondary">
            {source === "upload" ? "Kyu transcription · Instructor-provided audio" : "Kyu transcription · Instructor microphone"}
            {" · Not an official Google Meet transcript"}
          </p>
        </div>
        {live && <LecturePill label={connected ? "Live" : "Checking for updates"} tone="info" dot />}
      </div>
      {gap && <p role="status" className="border-b border-border p-3 text-xs text-warning">Some transcript segments are missing. Kyu checks for retained segments automatically.</p>}
      {segments.length === 0 ? (
        <p className="px-5 py-8 text-sm text-textSecondary">{live ? "Waiting for the first saved clip." : "No transcript is available for this lecture."}</p>
      ) : (
        <ol className="divide-y divide-border">
          {segments.map(segment => (
            <li key={segment.sequence} id={"segment-" + segment.sequence} className="scroll-mt-24 space-y-2 p-4 target:bg-canvas">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-link">{elapsedTime(segment.offset_ms)}</span>
                <div className="flex gap-2 text-textSecondary">
                  <button type="button" title="Bookmark passage" aria-label={"Bookmark passage " + segment.sequence}
                    aria-pressed={bookmarked.has(segment.sequence)} className="rounded-lg p-2 hover:bg-hover"
                    onClick={() => onBookmark(segment.sequence)}><SoftBookmarkIcon filled={bookmarked.has(segment.sequence)} className="h-4 w-4" /></button>
                  <button type="button" title="Copy passage" aria-label={"Copy passage " + segment.sequence} className="rounded-lg p-2 hover:bg-hover"
                    onClick={() => onCopy(segment.content)}><SoftCopyIcon className="h-4 w-4" /></button>
                </div>
              </div>
              <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-textPrimary">{segment.content}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
