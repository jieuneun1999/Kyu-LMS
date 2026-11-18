"use client";

import Link from "next/link";
import {
  SoftAlertCircleIcon,
  SoftBookmarkIcon,
  SoftClockIcon,
  SoftCopyIcon,
  SoftFileTextIcon,
  SoftLockIcon,
} from "@/components/atoms";
import {
  FIXTURE_SIMULATED_SEGMENTS,
  FIXTURE_TRANSCRIPT_ENTRIES,
} from "@/features/lectures/fixtures";
import type {
  LectureBookmark,
  LectureSessionPhase,
  TranscriptAvailability,
} from "@/features/lectures/types";
import { cn } from "@/lib/utils";
import { LecturePill } from "./lecture-pill";

interface LectureTranscriptProps {
  phase: LectureSessionPhase;
  transcriptState: TranscriptAvailability;
  bookmarks: LectureBookmark[];
  simVisibleCount: number;
  simRunning: boolean;
  onToggleBookmark: (bookmark: LectureBookmark) => void;
  onCopyPassage: (text: string) => void;
  onBackToNotes: () => void;
}

export function LectureTranscript({
  phase,
  transcriptState,
  bookmarks,
  simVisibleCount,
  simRunning,
  onToggleBookmark,
  onCopyPassage,
  onBackToNotes,
}: LectureTranscriptProps) {
  const effectiveState: TranscriptAvailability =
    phase === "scheduled" ? "not_yet" : transcriptState;

  const isBookmarked = (id: string) => bookmarks.some((b) => b.id === id);

  return (
    <div className="overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs animate-in fade-in duration-200">
      {/* 1. Before lecture */}
      {effectiveState === "not_yet" && (
        <div className="flex flex-col items-center px-5 py-10 text-center sm:px-8 sm:py-12 gap-2">
          <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl border border-info-border bg-info-bg text-info">
            <SoftClockIcon className="h-5 w-5" />
          </span>
          <h3 className="text-[15px] font-bold text-textPrimary">No transcript yet</h3>
          <p className="max-w-[400px] text-xs sm:text-xs leading-relaxed text-textSecondary">
            A transcript can only exist after the meeting ends, and only if one was turned on in Google Meet. Kyu checks after the lecture — nothing is recorded or captured from here.
          </p>
          <div className="mt-2 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={onBackToNotes}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas cursor-pointer"
            >
              Back to notes
            </button>
          </div>
        </div>
      )}

      {/* 2. Official Transcript Available (Design Fixture) */}
      {effectiveState === "available" && (
        <>
          <div className="flex flex-col gap-1.5 border-b border-border px-4 py-3 text-[11px] text-textSecondary sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <LecturePill label="Google Meet transcript" tone="info" dot />
              <span>Example authorized transcript · design fixture, not a Google artifact</span>
            </div>
            <div className="flex shrink-0 items-center gap-2 whitespace-nowrap">
              <span>00:00 – 01:28:40</span>
              <span className="text-textTertiary">·</span>
              <span>{FIXTURE_TRANSCRIPT_ENTRIES.length} passages</span>
            </div>
          </div>

          <div className="divide-y divide-border">
            {FIXTURE_TRANSCRIPT_ENTRIES.map((entry) => {
              const active = isBookmarked(entry.id);
              return (
                <div
                  key={entry.id}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-4 py-3 transition-colors sm:grid-cols-[76px_minmax(0,1fr)_auto] sm:gap-3 sm:pl-5 sm:pr-3",
                    active ? "bg-today-band/80" : "hover:bg-canvas/60"
                  )}
                >
                  <span className="hidden justify-self-start rounded-md bg-today-band px-1.5 py-0.5 font-mono text-[11px] font-semibold text-link sm:mt-0.5 sm:inline-block">
                    {entry.timestamp}
                  </span>

                  <div className="min-w-0">
                    <p className="mb-1 flex items-center gap-2 text-[11px] font-bold text-textSecondary sm:mb-0.5">
                      <span className="inline-block rounded-md bg-today-band px-1.5 py-0.5 font-mono text-[11px] font-semibold text-link sm:hidden">
                        {entry.timestamp}
                      </span>
                      {entry.speaker && <span>{entry.speaker}</span>}
                    </p>
                    <p className="text-[15px] leading-[1.65] text-textPrimary sm:text-sm">
                      {entry.text}
                    </p>
                  </div>

                  <div className="flex flex-col gap-0.5 sm:flex-row">
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={
                        active
                          ? `Remove bookmark at ${entry.timestamp}`
                          : `Bookmark passage at ${entry.timestamp}`
                      }
                      title={
                        active
                          ? `Remove bookmark at ${entry.timestamp}`
                          : `Bookmark passage at ${entry.timestamp}`
                      }
                      onClick={() =>
                        onToggleBookmark({
                          id: entry.id,
                          source: "TRANSCRIPT",
                          sourceLabel: `TRANSCRIPT · ${entry.timestamp}`,
                          text: entry.text,
                        })
                      }
                      className={cn(
                        "grid h-10 w-10 place-items-center rounded-lg transition-colors sm:h-8 sm:w-8 cursor-pointer",
                        active
                          ? "text-primary hover:bg-hover"
                          : "text-textTertiary hover:bg-hover hover:text-textPrimary"
                      )}
                    >
                      <SoftBookmarkIcon className="h-4 w-4" filled={active} />
                    </button>

                    <button
                      type="button"
                      aria-label={`Copy passage at ${entry.timestamp}`}
                      title="Copy passage"
                      onClick={() => onCopyPassage(entry.text)}
                      className="grid h-10 w-10 place-items-center rounded-lg text-textTertiary transition-colors hover:bg-hover hover:text-textPrimary sm:h-8 sm:w-8 cursor-pointer"
                    >
                      <SoftCopyIcon className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-border bg-canvas/50 px-4 py-2.5 text-[11px] text-textTertiary sm:px-5">
            <span>
              Read-only. Speaker names appear only when Google Meet supplies them.
            </span>
            <span className="hidden sm:inline">
              Source: Meet transcript shared by the organizer · checked Nov 20, 12:05 PM
            </span>
          </div>
        </>
      )}

      {/* 3. Transcript Unavailable */}
      {effectiveState === "unavailable" && (
        <div className="flex flex-col items-center px-5 py-10 text-center sm:px-8 sm:py-12 gap-2">
          <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-button-secondary text-textSecondary">
            <SoftFileTextIcon className="h-5 w-5" />
          </span>
          <h3 className="text-[15px] font-bold text-textPrimary">No transcript available</h3>
          <p className="max-w-[400px] text-xs leading-relaxed text-textSecondary">
            This meeting does not have an accessible transcript. You can continue using your personal lecture notes.
          </p>
          <div className="mt-2 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <button
              type="button"
              onClick={onBackToNotes}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-2xs transition-colors hover:bg-primary-hover cursor-pointer"
            >
              Return to notes
            </button>
          </div>
        </div>
      )}

      {/* 4. Permission Required */}
      {effectiveState === "permission_required" && (
        <div className="flex flex-col items-center px-5 py-10 text-center sm:px-8 sm:py-12 gap-2">
          <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl border border-warning-border bg-warning-bg text-warning">
            <SoftLockIcon className="h-5 w-5" />
          </span>
          <h3 className="text-[15px] font-bold text-textPrimary">
            Google Meet access required
          </h3>
          <p className="max-w-[400px] text-xs leading-relaxed text-textSecondary">
            Kyu needs your permission to check supported meeting records and transcripts. Connecting Google Classroom doesn’t include this — connect Google Meet in Settings.
          </p>
          <div className="mt-2 flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
            <Link
              href="/settings?tab=account-connections"
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-2xs transition-colors hover:bg-primary-hover"
            >
              Open Account &amp; Connections
            </Link>
            <button
              type="button"
              onClick={onBackToNotes}
              className="inline-flex min-h-[44px] sm:min-h-[34px] items-center justify-center rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas cursor-pointer"
            >
              Back to notes
            </button>
          </div>
        </div>
      )}

      {/* 5. Processing */}
      {effectiveState === "processing" && (
        <div>
          <div className="flex flex-col items-center px-5 pt-10 pb-6 text-center sm:px-8 sm:pt-12 gap-2">
            <span className="mb-1 flex h-11 w-11 items-center justify-center rounded-xl border border-info-border bg-info-bg text-info">
              <span className="h-[18px] w-[18px] animate-spin rounded-full border-2 border-border border-t-primary motion-reduce:animate-none" />
            </span>
            <h3 className="text-[15px] font-bold text-textPrimary">
              Checking for a transcript
            </h3>
            <p className="max-w-[400px] text-xs leading-relaxed text-textSecondary">
              Google Meet can take a while to prepare a transcript after the meeting ends. Your notes stay available meanwhile.
            </p>
          </div>
          <div
            aria-hidden="true"
            className="flex flex-col gap-3 px-5 pb-7 sm:px-7 sm:pb-8"
          >
            <div className="h-2.5 w-[92%] animate-pulse rounded-md bg-button-secondary motion-reduce:animate-none" />
            <div className="h-2.5 w-[78%] animate-pulse rounded-md bg-button-secondary motion-reduce:animate-none" />
            <div className="h-2.5 w-[85%] animate-pulse rounded-md bg-button-secondary motion-reduce:animate-none" />
            <div className="h-2.5 w-[60%] animate-pulse rounded-md bg-button-secondary motion-reduce:animate-none" />
          </div>
        </div>
      )}

      {/* 6. Simulated Live Transcript */}
      {effectiveState === "simulated" && (
        <>
          <div className="flex items-start gap-2.5 border-b border-warning-border bg-warning-bg px-4 py-3 text-xs text-warning">
            <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <strong className="block text-[13px] font-bold">
                Simulated live transcript
              </strong>
              <span>
                No Google Meet audio is being captured. Prewritten lecture segments from one authorized demo publisher.
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 border-b border-border px-4 py-3 text-[11px] text-textSecondary sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <LecturePill label="Simulated · not official" tone="warning" />
              <span className="inline-flex items-center gap-1.5 font-semibold text-warning">
                <span
                  aria-hidden="true"
                  className={cn(
                    "inline-block h-[7px] w-[7px] rounded-full bg-current",
                    simRunning && "animate-pulse motion-reduce:animate-none"
                  )}
                />
                <span>
                  {simRunning
                    ? "Receiving segments"
                    : simVisibleCount >= FIXTURE_SIMULATED_SEGMENTS.length
                    ? "Session finished"
                    : "Paused by publisher"}
                </span>
              </span>
            </div>
            <span className="hidden sm:inline">
              Pilot delivery: Supabase Realtime · this prototype: scripted locally
            </span>
          </div>

          <div className="divide-y divide-border">
            {FIXTURE_SIMULATED_SEGMENTS.slice(0, simVisibleCount).map((segment, index) => {
              const id = `sim-${index}`;
              const totalSeconds = index * 15;
              const stamp = `+${String(Math.floor(totalSeconds / 60)).padStart(2, "0")}:${String(totalSeconds % 60).padStart(2, "0")}`;
              const active = isBookmarked(id);

              return (
                <div
                  key={id}
                  className={cn(
                    "grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 px-4 py-3 transition-colors sm:grid-cols-[76px_minmax(0,1fr)_auto] sm:gap-3 sm:pl-5 sm:pr-3 animate-in fade-in duration-200",
                    active ? "bg-today-band/80" : "hover:bg-canvas/60"
                  )}
                >
                  <span className="hidden justify-self-start rounded-md bg-today-band px-1.5 py-0.5 font-mono text-[11px] font-semibold text-link sm:mt-0.5 sm:inline-block">
                    {stamp}
                  </span>

                  <div className="min-w-0">
                    <p className="mb-1 flex items-center gap-2 text-[11px] font-bold text-textSecondary sm:mb-0.5">
                      <span className="inline-block rounded-md bg-today-band px-1.5 py-0.5 font-mono text-[11px] font-semibold text-link sm:hidden">
                        {stamp}
                      </span>
                      <span>Demo lecturer (fictional)</span>
                    </p>
                    <p className="text-[15px] leading-[1.65] text-textPrimary sm:text-sm">
                      {segment}
                    </p>
                  </div>

                  <div className="flex">
                    <button
                      type="button"
                      aria-pressed={active}
                      aria-label={active ? "Remove bookmark" : "Bookmark segment"}
                      title={active ? "Remove bookmark" : "Bookmark segment"}
                      onClick={() =>
                        onToggleBookmark({
                          id,
                          source: "SIMULATED",
                          sourceLabel: `SIMULATED · ${stamp}`,
                          text: segment,
                        })
                      }
                      className={cn(
                        "grid h-10 w-10 place-items-center rounded-lg transition-colors sm:h-8 sm:w-8 cursor-pointer",
                        active
                          ? "text-primary hover:bg-hover"
                          : "text-textTertiary hover:bg-hover hover:text-textPrimary"
                      )}
                    >
                      <SoftBookmarkIcon className="h-4 w-4" filled={active} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-b-2xl border-t border-border bg-canvas/50 px-4 py-2.5 text-[11px] text-textTertiary sm:px-5">
            <span>Your bookmarks stay private to you.</span>
            <span>
              Segment {simVisibleCount} of {FIXTURE_SIMULATED_SEGMENTS.length}
            </span>
          </div>
        </>
      )}
    </div>
  );
}
