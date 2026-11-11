"use client";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useThemeStore, type CourseFolderLayers } from "@/stores/theme-store";
import { getPastelScheme } from "@/lib/course-pastels";
import { SoftDotsHorizontalIcon } from "@/components/atoms";
import type { Course } from "@/features/courses/types";

export interface CourseCardCustomColors {
  front?: string;
  back?: string;
  text?: string;
}

interface CourseCardProps {
  course: Course;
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
export function CourseCard({ course, stats, customColors, className }: CourseCardProps) {
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);

  // Retrieve custom 3-layer color configuration from props or store (keyed by id or code)
  const storeCustom =
    customCourseColors[course.id] ||
    customCourseColors[course.code] ||
    (course.code === "IM201" ? customCourseColors["course-im201"] : undefined);

  const resolvedFront = customColors
    ? ("layer1" in customColors ? customColors.layer1 : customColors.front)
    : storeCustom?.layer1;
  const resolvedBack = customColors
    ? ("layer2" in customColors ? customColors.layer2 : customColors.back)
    : storeCustom?.layer2;
  const resolvedText = customColors
    ? ("layer3" in customColors ? customColors.layer3 : customColors.text)
    : storeCustom?.layer3;

  const isNet = course.code === "NET101";
  const isIM = course.code === "IM201" || course.name.toLowerCase().includes("information management");
  const isDSA = course.code === "DSA301" || course.code === "DSA";
  const isPM = course.code === "PM101" || course.name.toLowerCase().includes("project management");
  const isOOP = course.code === "OOP201" || course.name.toLowerCase().includes("object oriented");

  const defaultColorKey = isNet
    ? "campus-blue"
    : isIM
    ? "teal"
    : isDSA
    ? "violet"
    : isPM
    ? "clay"
    : isOOP
    ? "graphite"
    : "campus-blue";
  const colorKey = courseColors[course.id] || defaultColorKey;
  const pastel = getPastelScheme(colorKey);

  const isTeams = course.provider === "microsoft_teams";
  const sourceLabel = (course.provider === "simulated_lms" ? SIMULATED_LABEL : isTeams ? "Microsoft Teams" : "Google Classroom") + (course.isDemo ? " · Sample" : course.stale ? " · Stale" : " · Synced");

  const resolvedStats = stats || (!course.isDemo ? {dueText: `${course.upcomingCount} to do`,updatesText: `${course.itemCount} saved`} : (() => {
    switch (course.code) {
      case "NET101":
        return { dueText: "1 open · Due Mon, Oct 26", updatesText: "1 new" };
      case "IM201":
        return { dueText: "1 open · Due Wed, Oct 28", updatesText: "1 new" };
      case "DSA301":
      case "DSA":
        return { dueText: "1 open · Due Fri, Oct 30", updatesText: "1 new" };
      case "PM101":
        return { dueText: "1 open · Due Thu, Oct 29", updatesText: "1 new" };
      case "OOP201":
        return { dueText: "1 open · Due Sat, Oct 31", updatesText: "1 new" };
      default:
        return { dueText: `${course.upcomingCount || 1} open requirement`, updatesText: "1 new" };
    }
  })());

  const primaryTitle = !course.isDemo ? course.name : isNet
    ? "NET101"
    : isIM
    ? "Information Management"
    : isDSA
    ? "DSA"
    : isPM
    ? "Project Management"
    : isOOP
    ? "OOP"
    : course.code;

  const secondaryTitle = !course.isDemo ? course.code : isNet
    ? "Networking Fundamentals"
    : isIM
    ? "Databases"
    : isDSA
    ? "Data Structures and Algorithms"
    : isPM
    ? "Software PM"
    : isOOP
    ? "Object Oriented Programming"
    : course.name;

  return (
    <Link
      href={`/courses/${course.id}`}
      style={{
        ["--custom-front" as string]: resolvedFront,
        ["--custom-back" as string]: resolvedBack,
        ["--custom-text" as string]: resolvedText,
      }}
      className={cn(
        "group relative block transition-all duration-300 ease-out hover:-translate-y-1.5 focus-visible:outline-hidden select-none",
        className
      )}
    >
      <div className="relative overflow-visible">
        {/* ─── LAYER 1: FOLDER TAB (flush left, seamlessly connected to body) ─── */}
        <div
          className="w-24 sm:w-32 md:w-36 h-[28px] sm:h-[34px] md:h-[38px] rounded-t-xl transition-colors bg-[var(--custom-back,var(--default-back))]"
          style={{
            ["--default-back" as string]: pastel.folderBackBg,
          }}
        />

        {/* ─── FOLDER BODY (flush w-full, solid darker pastel wash, +2px elevated vertical height with pt-[6px] headroom) ─── */}
        <div
          className="relative w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none transition-colors -mt-[6px] pt-[6px] shadow-md shadow-slate-200/50 dark:shadow-none dark:border dark:border-white/10 bg-[var(--custom-back,var(--default-back))]"
          style={{
            ["--default-back" as string]: pastel.folderBackBg,
          }}
        >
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
                <div
                  className="h-1.5 w-[80%] rounded-full bg-[var(--custom-back,var(--doc-line-primary))]"
                  style={{
                    ["--doc-line-primary" as string]: pastel.docLinePrimary,
                  }}
                />
                {/* Line 2 (Bottom): Neutral gray line (50% width) */}
                <div className="h-1.5 w-[50%] rounded-full bg-paper-line" />
              </div>
            </div>
          </div>

          {/* ─── LAYER 3: SOLID FRONT POCKET (floating 3D effect with deeply diffused drop shadow) ─── */}
          <div
            className="relative z-20 w-full rounded-2xl -mt-4 p-4 sm:p-5 md:p-6 flex flex-col justify-between min-h-[148px] sm:min-h-[160px] md:min-h-[168px] shadow-md shadow-slate-200/50 dark:shadow-none dark:border dark:border-white/10 transition-all duration-300 group-hover:shadow-lg group-hover:shadow-slate-300/60 bg-[var(--custom-front,var(--default-front))] text-[var(--custom-text,inherit)]"
            style={{
              ["--default-front" as string]: pastel.folderPocketBg,
              ["--f-title" as string]: pastel.titleHex,
              ["--f-copy" as string]: pastel.copyHex,
            }}
          >
            <div>
              {/* Top Row: Source Label & Menu */}
              <div className="flex items-center justify-between text-xs gap-1">
                <span className="text-[10px] sm:text-[11px] md:text-xs font-semibold text-[var(--f-copy)] tracking-tight truncate max-w-[120px] sm:max-w-none">
                  {sourceLabel}
                </span>
                <div className="text-[var(--f-copy)]/70 group-hover:text-[var(--f-copy)] transition-colors shrink-0">
                  <SoftDotsHorizontalIcon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>

              {/* Course Code & Title with High-Contrast Typography & Breathing Space */}
              <div className="mt-2.5 sm:mt-3.5 space-y-1">
                <h3
                  className="text-base sm:text-2xl font-black tracking-tight transition-colors duration-200 truncate text-[var(--custom-text,var(--code-color))]"
                  style={{
                    ["--code-color" as string]: pastel.codeTextColor,
                  }}
                >
                  {primaryTitle}
                </h3>
                <p className="text-[11px] sm:text-xs md:text-sm font-medium text-[var(--f-copy)] truncate">
                  {secondaryTitle}
                </p>
              </div>
            </div>

            {/* Bottom Row: Due Text & Unread Pill */}
            <div className="mt-3.5 sm:mt-5 flex flex-col sm:flex-row gap-1 sm:items-center sm:justify-between pt-2.5 sm:pt-3 text-[10px] sm:text-xs border-t border-black/10">
              <span className="font-medium text-[var(--f-copy)] text-[10px] sm:text-[11px] md:text-xs truncate">
                {resolvedStats.dueText}
              </span>

              {/* Unread Pill matching PDF spec */}
              <span
                className={cn(
                  "inline-flex items-center gap-1 sm:gap-1.5 rounded-full px-2 sm:px-2.5 py-0.5 text-[10px] sm:text-xs font-bold transition-colors shadow-2xs self-start sm:self-auto shrink-0",
                  pastel.pillBg,
                  pastel.pillText
                )}
              >
                <span
                  className={cn("h-1.5 w-1.5 rounded-full shrink-0", pastel.dotClass)}
                />
                <span>{resolvedStats.updatesText}</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
