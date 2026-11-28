"use client";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useThemeStore, type CourseFolderLayers } from "@/stores/theme-store";
import {
  calculateBackLayer,
  calculateTextColor,
  normalizeHex,
  resolveCourseVisuals,
  useResolvedDarkMode,
} from "@/lib/course-pastels";
import { GoogleClassroomLogo, MicrosoftTeamsLogo, SimulatedLmsIcon } from "@/components/atoms/brand-icons";
import { SoftDotsHorizontalIcon } from "@/components/atoms";
import type { Course } from "@/features/courses/types";

export interface CourseCardCustomColors {
  front?: string;
  back?: string;
  text?: string;
}

interface CourseCardProps {
  course: Course;
  href?: string;
  secondarySubtitle?: string;
  stats?: {
    dueText: string;
    updatesText: string;
  };
  customColors?: CourseCardCustomColors | CourseFolderLayers;
  className?: string;
}

/**
 * CourseCard: Authentic solid-fill skeuomorphic layered folder card.
 *
 * Geometric Structure:
 * - LAYER 1: Protruding tab flush left, seamlessly fused with the body (no gaps, no offsets).
 * - LAYER 2: Constrained slanted document sheets tucked safely behind the pocket.
 * - LAYER 3: Clean, solid front pocket spanning 100% width with zero inward cutouts.
 */
export function CourseCard({ course, href, secondarySubtitle, stats, customColors, className }: CourseCardProps) {
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const overrideLayers: CourseFolderLayers | undefined = customColors
    ? (() => {
        const rawFront = "layer1" in customColors ? customColors.layer1 : customColors.front;
        const front = normalizeHex(rawFront);
        if (!front) return undefined;
        const rawBack = "layer2" in customColors ? customColors.layer2 : customColors.back;
        const rawText = "layer3" in customColors ? customColors.layer3 : customColors.text;
        return {
          layer1: front,
          layer2: normalizeHex(rawBack) ?? calculateBackLayer(front),
          layer3: normalizeHex(rawText) ?? calculateTextColor(front),
        };
      })()
    : undefined;

  const visuals = resolveCourseVisuals({
    course,
    customOverride: overrideLayers,
    courseColors,
    customCourseColors,
    workspaceTheme,
    workspaceFrame,
    isDark,
  });

  const isTeams = course.provider === "microsoft_teams";
  const sourceLabel = (course.provider === "simulated_lms" ? SIMULATED_LABEL : isTeams ? "Microsoft Teams" : "Google Classroom") + (course.stale ? " · Stale" : " · Synced");

  const resolvedStats = stats ?? { dueText: `${course.upcomingCount} to do`, updatesText: `${course.itemCount} saved` };
  const primaryTitle = course.name;
  const secondaryTitle = secondarySubtitle ?? course.code;

  return (
    <Link
      href={href ?? `/courses/${course.id}`}
      style={{
        ["--f-front" as string]: visuals.folderPocketBg,
        ["--f-back" as string]: visuals.folderBackBg,
        ["--f-title" as string]: visuals.titleHex,
        ["--f-copy" as string]: visuals.copyHex,
        ["--doc-line-primary" as string]: visuals.docLinePrimary,
      }}
      className={cn(
        "group relative block transition-all duration-300 ease-out hover:-translate-y-1.5 focus-visible:outline-hidden select-none",
        className
      )}
    >
      <div className="relative isolate overflow-visible">
        {/* ─── LAYER 1: FOLDER TAB (flush left, seamlessly connected to body) ─── */}
        <div className="w-24 sm:w-32 md:w-36 h-[28px] sm:h-[34px] md:h-[38px] rounded-t-xl transition-colors bg-[var(--f-back)]" />

        {/* ─── FOLDER BODY (flush w-full, solid darker pastel wash, +2px elevated vertical height with pt-[6px] headroom) ─── */}
        <div className="relative w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none transition-colors -mt-[6px] pt-[6px] shadow-md shadow-slate-200/50 dark:shadow-none dark:border dark:border-white/10 bg-[var(--f-back)]">
          {/* ─── LAYER 2: GAP-FREE DOCUMENT STACK (HIGH VISIBILITY & DEEP POCKET OVERLAP) ─── */}
          <div className="relative h-14 sm:h-16 md:h-18 w-full px-3 sm:px-5">
            {/* Back Paper Layer: Depth Sheet (straight rotate-0, inset right to clear corner curve) */}
            <div
              className="absolute top-[13px] left-5 right-4 sm:left-8 sm:right-6 h-28 rounded-t-xl bg-paper-back shadow-2xs pointer-events-none rotate-0"
            />

            {/* Front Paper Layer: Slanted Active Sheet with physical document header padding (pt-6) */}
            <div
              className="absolute top-[10px] left-3.5 right-4 sm:left-5 sm:right-7 h-28 rounded-t-xl bg-paper shadow-sm shadow-black/5 px-3 sm:px-4 pt-5 sm:pt-6 pointer-events-none transform rotate-[-1.5deg] origin-bottom-left transition-transform duration-300 ease-out group-hover:rotate-[-2deg]"
            >
              {/* 2-Line Document Content Stack (Thematic Header Line + 1 Neutral Gray Body Line) */}
              <div className="flex flex-col gap-1.5 sm:gap-2">
                {/* Line 1 (Top): Thematic pastel line (80% width) */}
                <div className="h-1.5 w-[80%] rounded-full bg-[var(--doc-line-primary)]" />
                {/* Line 2 (Bottom): Neutral gray line (50% width) */}
                <div className="h-1.5 w-[50%] rounded-full bg-paper-line" />
              </div>
            </div>
          </div>

          {/* ─── LAYER 3: SOLID FRONT POCKET (floating 3D effect with deeply diffused drop shadow) ─── */}
          <div className="relative z-10 w-full rounded-2xl -mt-4 p-3.5 sm:p-5 md:p-6 flex flex-col justify-between min-h-[148px] sm:min-h-[160px] md:min-h-[168px] shadow-md shadow-slate-200/50 dark:shadow-none dark:border dark:border-white/10 transition-all duration-300 group-hover:shadow-lg group-hover:shadow-slate-300/60 bg-[var(--f-front)] text-[var(--f-title)]">
            <div className="min-w-0">
              {/* Top Row: Source Label & Menu */}
              <div className="flex items-center justify-between text-xs gap-1.5 min-w-0">
                <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-[10px] sm:text-[11px] md:text-xs font-semibold text-[var(--f-copy)] tracking-tight">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 items-center justify-center"
                  >
                    {course.provider === "simulated_lms" ? (
                      <SimulatedLmsIcon className="h-full w-full" />
                    ) : isTeams ? (
                      <MicrosoftTeamsLogo className="h-full w-full" />
                    ) : (
                      <GoogleClassroomLogo className="h-full w-full" />
                    )}
                  </span>
                  <span className="truncate">{sourceLabel}</span>
                </span>
                <div className="text-[var(--f-copy)] opacity-75 group-hover:opacity-100 transition-opacity shrink-0">
                  <SoftDotsHorizontalIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>

              {/* Course Code & Title with High-Contrast Typography & Breathing Space */}
              <div className="mt-2.5 sm:mt-3.5 space-y-1 min-w-0">
                <h3 className="text-base sm:text-2xl font-black tracking-tight transition-colors duration-200 truncate text-[var(--f-title)]">
                  {primaryTitle}
                </h3>
                <p className="text-[11px] sm:text-xs md:text-sm font-medium text-[var(--f-copy)] truncate">
                  {secondaryTitle}
                </p>
              </div>
            </div>

            {/* Bottom Row: Due Text & Unread Pill */}
            <div
              style={{ borderColor: visuals.dividerHex }}
              className="mt-3.5 sm:mt-5 flex flex-col sm:flex-row gap-1 sm:items-center sm:justify-between pt-2.5 sm:pt-3 text-[10px] sm:text-xs border-t min-w-0"
            >
              <span className="font-medium text-[var(--f-copy)] text-[10px] sm:text-[11px] md:text-xs truncate min-w-0">
                {resolvedStats.dueText}
              </span>

              <span
                style={{
                  backgroundColor: visuals.badgeBgHex,
                  color: visuals.badgeTextHex,
                  borderColor: visuals.badgeBorderHex,
                }}
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-full border px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-bold transition-colors shadow-2xs self-start sm:self-auto shrink-0 max-w-full"
              >
                <span
                  style={{ backgroundColor: visuals.dotHex }}
                  className="h-1.5 w-1.5 rounded-full shrink-0"
                />
                <span className="truncate">{resolvedStats.updatesText}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
