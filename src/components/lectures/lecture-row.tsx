"use client";

import Link from "next/link";
import {
  SoftChevronRightIcon,
  SoftCloseIcon,
  SoftPencilIcon,
} from "@/components/atoms";
import { JoinMeetButton } from "@/components/atoms/join-meet-button";
import { LectureDateTile } from "@/components/atoms/lecture-date-tile";
import type { LectureSession } from "@/features/lectures/types";
import { cn } from "@/lib/utils";
import { LecturePill } from "./lecture-pill";

interface LectureRowProps {
  lecture: LectureSession;
  courseBaseHref?: string;
  editingActive?: boolean;
  cancellingActive?: boolean;
  onEdit?: () => void;
  onCancel?: () => void;
}

export function LectureRow({
  lecture,
  courseBaseHref = "/courses",
  editingActive = false,
  cancellingActive = false,
  onEdit,
  onCancel,
}: LectureRowProps) {
  const isUpcoming = lecture.phase === "scheduled";
  const companionHref = `${courseBaseHref}/${lecture.courseId}/lectures/${lecture.id}`;
  const mobileTags = lecture.mobileTags ?? lecture.tags;
  const hasManageActions = Boolean(onEdit || onCancel);
  const compactCompanionLabel = lecture.actionLabel === "Open companion" ? "Companion" : lecture.actionLabel;

  const manageActionButtons = hasManageActions ? (
    <div className="flex items-center gap-1.5 shrink-0">
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${lecture.title}`}
          aria-expanded={editingActive}
          title="Edit lecture"
          className={cn(
            "inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border shadow-2xs transition-colors cursor-pointer",
            editingActive
              ? "border-primary bg-primary/10 text-primary"
              : "border-border/80 bg-surface text-textSecondary hover:border-divider-dash hover:bg-canvas hover:text-textPrimary"
          )}
        >
          <SoftPencilIcon className="h-3.5 w-3.5" />
        </button>
      )}
      {onCancel && (
        <button
          type="button"
          onClick={onCancel}
          aria-label={`Cancel ${lecture.title}`}
          aria-expanded={cancellingActive}
          title="Cancel lecture"
          className={cn(
            "inline-flex h-[34px] w-[34px] items-center justify-center rounded-xl border shadow-2xs transition-colors cursor-pointer",
            cancellingActive
              ? "border-warning/60 bg-warning/10 text-warning"
              : "border-border/80 bg-surface text-textSecondary hover:border-warning/40 hover:bg-warning/5 hover:text-warning"
          )}
        >
          <SoftCloseIcon className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  ) : null;

  return (
    <div
      className={cn(
        "@container/card flex flex-col p-4 transition-colors hover:bg-canvas/60",
        isUpcoming
          ? "gap-3 lg:gap-2"
          : "gap-3.5 lg:flex-row lg:items-center lg:justify-between lg:gap-4"
      )}
    >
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

          {/* Tags row — on desktop (lg+), aligns inline with action buttons; below lg, manage icons stay inline with tags while primary CTAs span full card width below */}
          <div
            className={cn(
              "mt-2",
              isUpcoming &&
                "mt-2.5 flex flex-wrap items-center justify-between gap-2"
            )}
          >
            {/* Desktop tags */}
            <div className="hidden flex-wrap gap-1.5 sm:flex">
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
            <div className="flex flex-wrap gap-1.5 sm:hidden">
              {mobileTags.map((tag) => (
                <LecturePill
                  key={tag.label}
                  label={tag.label}
                  tone={tag.tone}
                  dot={tag.dot}
                />
              ))}
            </div>

            {isUpcoming && manageActionButtons && (
              <div className="lg:hidden">{manageActionButtons}</div>
            )}

            {/* Desktop upcoming actions (>= 1024px): preserved inline on right */}
            {isUpcoming && (
              <div className="hidden lg:flex lg:flex-wrap lg:items-center lg:justify-end lg:gap-2">
                {manageActionButtons}
                <div className="flex flex-nowrap items-center gap-2 shrink-0">
                  <Link
                    href={companionHref}
                    className="inline-flex h-[34px] min-h-[34px] items-center justify-center rounded-xl border border-border/80 bg-surface px-3.5 py-1.5 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas whitespace-nowrap"
                  >
                    {lecture.actionLabel}
                  </Link>
                  <JoinMeetButton
                    label="Join Google Meet"
                    ariaLabel={`Join ${lecture.title} on Google Meet (opens in a new tab)`}
                    meetUrl={lecture.meetUrl}
                    className="h-[34px] min-h-[34px] py-1.5"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Tablet & Mobile upcoming actions (< 1024px): placed outside lecture info column, using full card width in 2 equal columns */}
      {isUpcoming && (
        <div className="grid w-full grid-cols-2 gap-2 lg:hidden">
          <Link
            href={companionHref}
            className="inline-flex min-h-[44px] min-w-0 items-center justify-center rounded-xl border border-border/80 bg-surface px-1.5 text-center text-[11px] font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas whitespace-nowrap @[294px]/card:min-h-[40px] sm:px-2.5 sm:text-xs"
          >
            <span className="@[294px]/card:hidden">{compactCompanionLabel}</span>
            <span className="hidden @[294px]/card:inline">{lecture.actionLabel}</span>
          </Link>
          <JoinMeetButton
            label="Join Google Meet"
            compactLabel="Join Meet"
            ariaLabel={`Join ${lecture.title} on Google Meet (opens in a new tab)`}
            meetUrl={lecture.meetUrl}
            className="min-h-[44px] sm:min-h-[44px] min-w-0 w-full gap-1 px-1.5 text-center text-[11px] @[294px]/card:min-h-[40px] @[294px]/card:sm:min-h-[40px] sm:gap-1.5 sm:px-2.5 sm:text-xs"
          />
        </div>
      )}

      {!isUpcoming && (
        <div className="flex w-full shrink-0 lg:w-auto lg:items-center">
          <Link
            href={companionHref}
            className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas sm:min-h-[34px] sm:w-auto"
          >
            <span>{lecture.actionLabel}</span>
            <SoftChevronRightIcon className="hidden h-3 w-3 text-textSecondary sm:block" />
          </Link>
        </div>
      )}
    </div>
  );
}
