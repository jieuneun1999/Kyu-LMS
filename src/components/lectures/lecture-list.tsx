"use client";

import { useEffect, useState } from "react";
import { SoftAlertCircleIcon, SoftVideoIcon } from "@/components/atoms";
import type { LectureSession } from "@/features/lectures/types";
import { LectureRow } from "./lecture-row";

interface LectureListProps {
  courseCode: string;
  lectures: LectureSession[];
}

export function LectureList({ courseCode, lectures }: LectureListProps) {
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const upcoming = lectures.filter((l) => l.phase === "scheduled");
  const previous = lectures.filter((l) => l.phase === "ended");

  const handleFixtureJoin = (lecture: LectureSession) => {
    setNotice(
      `Fixture link for “${lecture.title}” — no live Google Meet meeting is joined in this preview. When Google Meet is connected, authorized meet.google.com links open in a new tab.`
    );
  };

  if (lectures.length === 0) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-textSecondary uppercase">
          <span>LECTURES · 0</span>
          <span className="font-medium tracking-normal text-textTertiary normal-case">
            Times shown in Manila (PHT)
          </span>
        </div>

        <div className="rounded-2xl border border-border/70 bg-surface p-8 text-center shadow-2xs space-y-2.5">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-border bg-button-secondary text-textSecondary">
            <SoftVideoIcon className="h-5 w-5" />
          </div>
          <p className="text-sm font-bold text-textPrimary">
            No lectures scheduled for {courseCode}
          </p>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-muted">
            Google Meet sessions shared for this course will appear here once Google Meet integration is connected in Settings.
          </p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3.5 text-xs text-muted shadow-2xs">
          <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-textTertiary" />
          <p className="text-[11px] leading-relaxed">
            Join opens Google Meet in a new browser tab. Kyu doesn’t record meetings or capture captions — a transcript appears here only when Google Meet created one you’re allowed to open.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {notice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-info-border bg-info-bg p-3 text-xs font-semibold text-info shadow-2xs"
        >
          <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {upcoming.length > 0 && (
        <section className="space-y-3" aria-label="Upcoming lectures">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-textSecondary">
            <span>UPCOMING · {upcoming.length}</span>
            <span className="hidden font-medium tracking-normal text-textTertiary sm:inline">
              Times shown in Manila (PHT)
            </span>
            <span className="font-medium tracking-normal text-textTertiary sm:hidden">
              Manila time
            </span>
          </div>

          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs">
            {upcoming.map((lecture) => (
              <LectureRow
                key={lecture.id}
                lecture={lecture}
                onFixtureJoin={handleFixtureJoin}
              />
            ))}
          </div>
        </section>
      )}

      {previous.length > 0 && (
        <section className="space-y-3 pt-2" aria-label="Previous lectures">
          <div className="flex items-center justify-between text-[11px] font-bold tracking-wider text-textSecondary">
            <span>PREVIOUS LECTURES · {previous.length}</span>
            <span className="font-medium tracking-normal text-textTertiary">
              Newest first
            </span>
          </div>

          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border/70 bg-surface shadow-2xs">
            {previous.map((lecture) => (
              <LectureRow
                key={lecture.id}
                lecture={lecture}
                onFixtureJoin={handleFixtureJoin}
              />
            ))}
          </div>
        </section>
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3.5 text-xs text-muted shadow-2xs">
        <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-textTertiary" />
        <p className="text-[11px] leading-relaxed">
          <span className="hidden sm:inline">
            Join opens Google Meet in a new browser tab. Kyu doesn’t record meetings or capture captions — a transcript appears here only when Google Meet created one you’re allowed to open.
          </span>
          <span className="sm:hidden">
            Join opens Google Meet in a new tab. Kyu doesn’t record meetings or capture captions.
          </span>
        </p>
      </div>
    </div>
  );
}
