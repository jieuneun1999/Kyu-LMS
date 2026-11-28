"use client";

import Link from "next/link";
import {
  SoftChevronLeftIcon,
  SoftLinkIcon,
  SoftSparkleIcon,
} from "@/components/atoms";
import { JoinMeetButton } from "@/components/atoms/join-meet-button";
import type { CourseVisuals, PastelPalette } from "@/lib/course-pastels";
import type { LectureSession, LectureSessionPhase } from "@/features/lectures/types";
import { LecturePill } from "./lecture-pill";

interface LectureHeaderProps {
  courseId: string;
  courseCode: string;
  lecture: LectureSession;
  phase: LectureSessionPhase;
  pastel: PastelPalette | CourseVisuals;
  onOpenAI?: () => void;
  isInstructor?: boolean;
  courseBaseHref?: string;
}

export function LectureHeader({
  courseId,
  courseCode,
  lecture,
  phase,
  pastel,
  onOpenAI,
  isInstructor = false,
  courseBaseHref = "/courses",
}: LectureHeaderProps) {
  const isBefore = phase === "scheduled";
  const parentLabel = courseBaseHref === "/teacher/classes" ? "My Classes" : "Courses";

  return (
    <div className="space-y-2.5 sm:rounded-2xl sm:border sm:border-border/70 sm:bg-surface sm:px-6 sm:py-5 sm:shadow-2xs sm:space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 flex-1 sm:basis-[520px]">
          <Link
            href={`${courseBaseHref}/${courseId}?tab=lectures`}
            className="inline-flex min-h-[32px] sm:min-h-0 items-center gap-1.5 text-xs font-semibold text-textSecondary transition-colors hover:text-textPrimary"
          >
            <SoftChevronLeftIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{parentLabel}</span>
            <span className="hidden text-textTertiary sm:inline">/</span>
            <span>{courseCode}</span>
            <span className="text-textTertiary">/</span>
            <span className="font-bold text-textPrimary">Lectures</span>
          </Link>

          <h1 className="mt-1 sm:mt-1.5 text-xl min-[400px]:text-[22px] sm:text-2xl text-balance font-black tracking-[-0.022em] leading-[1.25] text-textPrimary">
            {lecture.title}
          </h1>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-textSecondary">
            <span
              style={{
                backgroundColor: pastel.cardBgHex,
                borderColor: pastel.borderHex,
                color: pastel.textHex,
              }}
              className="rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition-colors"
            >
              {courseCode}
            </span>
            <span>{lecture.whenLabel}</span>
            <LecturePill label={phase === "cancelled" ? "Cancelled" : isBefore ? "Scheduled" : "Past lecture"} tone={isBefore ? "info" : "neutral"} />
          </div>
        </div>

        <div className="flex w-full items-center gap-2 sm:w-auto sm:flex-wrap">
          {onOpenAI && (
            <button
              type="button"
              onClick={onOpenAI}
              className="inline-flex min-h-[44px] sm:min-h-[34px] flex-1 sm:flex-initial items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs transition-colors hover:border-divider-dash hover:bg-canvas cursor-pointer"
            >
              <SoftSparkleIcon className="h-3.5 w-3.5 text-link" />
              <span className="hidden sm:inline">Ask Kyu about this lecture</span>
              <span className="sm:hidden">Ask Kyu</span>
            </button>
          )}

          {lecture.meetUrl && (
            <JoinMeetButton
              label={isBefore ? "Join Google Meet" : "Open Google Meet"}
              ariaLabel={(isBefore ? "Join" : "Open") + " Google Meet (opens in a new tab)"}
              meetUrl={lecture.meetUrl}
              className="flex-[2] sm:flex-initial"
            />
          )}
        </div>
      </div>

      <div className="flex items-start sm:items-center gap-1.5 text-[11px] text-textTertiary sm:border-t sm:border-border sm:pt-3">
        <SoftLinkIcon className="mt-0.5 sm:mt-0 hidden sm:block h-3.5 w-3.5 shrink-0" />
        <p className="leading-relaxed">{isInstructor ? "Students join with this same link. " : "Your instructor shared this link. "}Google Meet opens in a new tab.</p>
      </div>
    </div>
  );
}
