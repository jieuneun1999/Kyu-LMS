"use client";

import { SoftBookmarkIcon, SoftCloseIcon, SoftSparkleIcon } from "@/components/atoms";
import type { LectureBookmark, LectureSession } from "@/features/lectures/types";
import { cn } from "@/lib/utils";
import { LecturePill } from "./lecture-pill";

interface LectureSideRailProps {
  courseCode: string;
  courseName: string;
  lecture: LectureSession;
  meta: { transcriptLabel: string; eligibilityAllowed: boolean; eligibilityLabel: string; sideStatusLabel: string; sideStatusTone: "success" | "neutral"; sideStatusText: string };
  notesShortStatus: string;
  bookmarks: LectureBookmark[];
  onRemoveBookmark: (id: string) => void;
  onOpenAI?: () => void;
  /** Students only; professors manage the summary from the recording card. */
  onOpenSummary?: () => void;
  summaryPublished?: boolean;
}

export function LectureSideRail({
  courseCode,
  courseName,
  lecture,
  meta,
  notesShortStatus,
  bookmarks,
  onRemoveBookmark,
  onOpenAI,
  onOpenSummary,
  summaryPublished = false,
}: LectureSideRailProps) {
  return (
    <aside aria-label="Lecture details" className="flex flex-col gap-4 min-w-0">
      {/* 1. Lecture Overview */}
      <section className="rounded-2xl border border-border/70 bg-surface p-4 sm:px-[18px] sm:py-4 shadow-2xs space-y-2.5">
        <h2 className="text-[13px] font-bold text-textPrimary">Lecture overview</h2>
        <div className="divide-y divide-border text-xs">
          <div className="hidden justify-between gap-3 py-1.5 sm:flex">
            <span className="text-textSecondary">Course</span>
            <span className="text-right font-semibold text-textPrimary">
              {courseCode} · {courseName}
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-textSecondary">When</span>
            <span className="text-right font-semibold text-textPrimary">
              {lecture.whenCompact.replace(" · Google Meet", "")}
            </span>
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-textSecondary">Where</span>
            {lecture.meetUrl ? (
              <a href={lecture.meetUrl} target="_blank" rel="noopener noreferrer" className="text-right font-semibold text-link hover:underline">
                Google Meet ↗
              </a>
            ) : <span className="text-right font-semibold text-textPrimary">Google Meet</span>}
          </div>
          <div className="flex justify-between gap-3 py-1.5">
            <span className="text-textSecondary">Transcript</span>
            <span className="text-right font-semibold text-textPrimary">
              {meta.transcriptLabel}
            </span>
          </div>
          <div className="flex justify-between gap-3 pt-1.5">
            <span className="text-textSecondary">Your notes</span>
            <span className="text-right font-semibold text-textPrimary">
              {notesShortStatus}
            </span>
          </div>
        </div>
      </section>

      {/* 2. Key Points (Bookmarks) */}
      <section className="rounded-2xl border border-border/70 bg-surface p-4 sm:px-[18px] sm:py-4 shadow-2xs space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[13px] font-bold text-textPrimary">Key points</h2>
          <LecturePill
            label={`${bookmarks.length} saved`}
            tone="neutral"
            className="text-[10px]"
          />
        </div>

        {bookmarks.length > 0 ? (
          <div className="space-y-2">
            {bookmarks.map((bm) => (
              <div
                key={bm.id}
                className="flex items-start gap-2 rounded-[10px] border border-border bg-canvas py-2 pl-2.5 pr-1 sm:pr-1.5"
              >
                <SoftBookmarkIcon
                  filled
                  className="mt-0.5 hidden h-3.5 w-3.5 shrink-0 text-primary sm:block"
                />
                <div className="min-w-0 flex-1">
                  <small className="block text-[10px] font-bold tracking-[0.03em] text-textTertiary">
                    {bm.sourceLabel}
                  </small>
                  <p className="break-words text-[13px] leading-snug text-textPrimary sm:text-xs">
                    {bm.text}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveBookmark(bm.id)}
                  aria-label="Remove bookmark"
                  title="Remove bookmark"
                  className="grid h-8 w-8 sm:h-[26px] sm:w-[26px] shrink-0 place-items-center rounded-lg text-textTertiary transition-colors hover:bg-hover hover:text-textPrimary cursor-pointer"
                >
                  <SoftCloseIcon className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-textSecondary leading-relaxed">
            Bookmark a line in your notes or a transcript passage to collect it here.
          </p>
        )}
      </section>

      {/* 3. Study with Kyu (students) / Lecture summary shortcut (teachers) */}
      {onOpenAI ? (
        <section className="rounded-2xl border border-border/70 bg-surface p-4 sm:px-[18px] sm:py-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-textPrimary">Study with Kyu</h2>
            <LecturePill
              label={meta.sideStatusLabel}
              tone={meta.sideStatusTone}
            />
          </div>

          <p className="hidden text-xs leading-relaxed text-textSecondary sm:block">
            {meta.sideStatusText}
          </p>

          <div
            aria-label="What Kyu can use"
            className="space-y-1.5 rounded-[10px] border border-border bg-canvas px-3 py-2.5 text-[11px]"
          >
            <div className="flex justify-between gap-2">
              <span className="text-textSecondary">Your notes</span>
              <span className="font-bold text-success">Private</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-textSecondary">Lecture transcript</span>
              <span
                className={cn(
                  meta.eligibilityAllowed
                    ? "font-bold text-success"
                    : "font-semibold text-textTertiary"
                )}
              >
                {meta.eligibilityLabel}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-textSecondary">{courseCode} materials</span>
              <span className="font-bold text-success">Indexed files only</span>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-0.5">
            <button
              type="button"
              onClick={onOpenAI}
              className="inline-flex min-h-[44px] sm:min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-2xs transition-colors hover:bg-primary-hover cursor-pointer"
            >
              <SoftSparkleIcon className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Ask Kyu</span>
              <span className="sm:hidden">Ask Kyu about this lecture</span>
            </button>

            {onOpenSummary && summaryPublished && <button
              type="button"
              onClick={onOpenSummary}
              className="hidden min-h-[34px] flex-1 items-center justify-center rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas cursor-pointer sm:inline-flex"
            >
              Open summary
            </button>}
          </div>
        </section>
      ) : onOpenSummary && (
        <section className="rounded-2xl border border-border/70 bg-surface p-4 sm:px-[18px] sm:py-4 shadow-2xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-[13px] font-bold text-textPrimary">Session summary</h2>
          </div>
          <p className="text-xs leading-relaxed text-textSecondary">
            {summaryPublished ? "Your professor published a study summary of this recording." : "Your professor hasn’t published a summary of this recording yet."}
          </p>
          {summaryPublished && <button
            type="button"
            onClick={onOpenSummary}
            className="inline-flex min-h-[38px] w-full items-center justify-center rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas cursor-pointer"
          >
            Open summary
          </button>}
        </section>
      )}
    </aside>
  );
}
