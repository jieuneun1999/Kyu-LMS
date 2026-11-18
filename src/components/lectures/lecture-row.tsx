"use client";

import Link from "next/link";
import { SoftChevronRightIcon } from "@/components/atoms";
import { JoinMeetButton } from "@/components/atoms/join-meet-button";
import { LectureDateTile } from "@/components/atoms/lecture-date-tile";
import type { LectureSession } from "@/features/lectures/types";
import { LecturePill } from "./lecture-pill";

interface LectureRowProps {
  lecture: LectureSession;
  onFixtureJoin: (lecture: LectureSession) => void;
}

export function LectureRow({ lecture, onFixtureJoin }: LectureRowProps) {
  const isUpcoming = lecture.phase === "scheduled";
  const companionHref = `/courses/${lecture.courseId}/lectures/${lecture.id}`;
  const reasonId = lecture.noLinkReason ? `nolink-${lecture.id}` : undefined;
  const mobileTags = lecture.mobileTags ?? lecture.tags;

  return (
    <div className="flex flex-col gap-3 p-4 transition-colors hover:bg-canvas/60 sm:flex-row sm:items-start sm:justify-between sm:gap-3.5">
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <LectureDateTile
          monthLabel={lecture.monthLabel}
          dayLabel={lecture.dayLabel}
          upcoming={isUpcoming}
        />

        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold leading-snug text-textPrimary">
            {lecture.title}
          </h3>
          <p className="mt-0.5 hidden text-xs text-textSecondary sm:block">
            {lecture.whenLabel}
          </p>
          <p className="mt-0.5 text-xs text-textSecondary sm:hidden">
            {lecture.whenCompact}
          </p>
          {isUpcoming && (
            <p className="mt-0.5 hidden text-[11px] text-textTertiary sm:block">
              {lecture.sourceNote}
            </p>
          )}

          {/* Desktop tags */}
          <div className="mt-2 hidden flex-wrap gap-1.5 sm:flex">
            {lecture.tags.map((tag) => (
              <LecturePill
                key={tag.label}
                label={tag.label}
                tone={tag.tone}
                dot={tag.dot}
              />
            ))}
          </div>

          {/* Mobile tags */}
          <div className="mt-2 flex flex-wrap gap-1.5 sm:hidden">
            {mobileTags.map((tag) => (
              <LecturePill
                key={tag.label}
                label={tag.label}
                tone={tag.tone}
                dot={tag.dot}
              />
            ))}
          </div>

          {lecture.noLinkReason && (
            <p id={reasonId} className="mt-2 text-[11px] text-textTertiary sm:hidden">
              {lecture.noLinkReason}
            </p>
          )}
        </div>
      </div>

      {/* Right actions on desktop; full-width row on mobile */}
      {isUpcoming ? (
        <div className="flex w-full shrink-0 items-stretch gap-2 sm:w-auto sm:flex-col sm:items-end sm:gap-1.5">
          <JoinMeetButton
            label="Join lecture"
            ariaLabel={`Join ${lecture.title} on Google Meet (opens in a new tab)`}
            meetUrl={lecture.meetUrl}
            hasFixtureMeetLink={lecture.hasFixtureMeetLink}
            disabledReasonId={reasonId}
            onFixtureJoin={() => onFixtureJoin(lecture)}
            className="flex-1 sm:flex-initial"
          />
          {lecture.noLinkReason && (
            <span className="hidden max-w-[230px] text-right text-[11px] leading-[1.35] text-textTertiary sm:block">
              {lecture.noLinkReason}
            </span>
          )}
          <Link
            href={companionHref}
            className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[10px] border border-border/80 bg-surface px-3 py-1.5 text-xs font-bold text-textSecondary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas hover:text-textPrimary sm:min-h-[30px] sm:flex-initial"
          >
            {lecture.actionLabel}
          </Link>
        </div>
      ) : (
        <div className="flex w-full shrink-0 sm:w-auto sm:items-end">
          <Link
            href={companionHref}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas sm:min-h-[34px] sm:w-auto"
          >
            <span>{lecture.actionLabel}</span>
            <SoftChevronRightIcon className="hidden h-3 w-3 text-textSecondary sm:block" />
          </Link>
        </div>
      )}
    </div>
  );
}
