"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { useThemeStore } from "@/stores/theme-store";
import { getPastelScheme } from "@/lib/course-pastels";
import { SoftDotsHorizontalIcon } from "@/components/atoms";
import type { Course } from "@/features/courses/types";

interface CourseCardProps {
  course: Course;
  stats?: {
    dueText: string;
    updatesText: string;
  };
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
export function CourseCard({ course, stats, className }: CourseCardProps) {
  const courseColors = useThemeStore((s) => s.courseColors);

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
  const sourceLabel = isTeams ? "Microsoft Teams · Demo source" : "Google Classroom · Demo source";

  const resolvedStats = stats || (() => {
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
  })();

  const primaryTitle = isNet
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

  const secondaryTitle = isNet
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
      className={cn(
        "group relative block transition-all duration-300 ease-out hover:-translate-y-1.5 focus-visible:outline-hidden select-none",
        className
      )}
    >
      <div className="relative overflow-visible">
        {/* ─── LAYER 1: FOLDER TAB (flush left, seamlessly connected to body) ─── */}
        <div
          className="w-32 sm:w-36 h-[34px] sm:h-[38px] rounded-t-xl transition-colors"
          style={{ backgroundColor: pastel.folderBackBg }}
        />

        {/* ─── FOLDER BODY (flush w-full, solid darker pastel wash, +2px elevated vertical height with pt-[6px] headroom) ─── */}
        <div
          className="relative w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none transition-colors -mt-[6px] pt-[6px] shadow-xl shadow-slate-200/60 dark:shadow-black/40"
          style={{ backgroundColor: pastel.folderBackBg }}
        >
          {/* ─── LAYER 2: GAP-FREE DOCUMENT STACK (HIGH VISIBILITY & DEEP POCKET OVERLAP) ─── */}
          <div className="relative h-16 sm:h-18 w-full px-5">
            {/* Back Paper Layer: Depth Sheet (straight rotate-0, inset right to clear corner curve) */}
            <div
              className="absolute top-[13px] left-7 right-5 sm:left-8 sm:right-6 h-28 rounded-t-xl bg-paper-back shadow-2xs pointer-events-none rotate-0"
            />

            {/* Front Paper Layer: Slanted Active Sheet with physical document header padding (pt-6) */}
            <div
              className="absolute top-[10px] left-4.5 right-6 sm:left-5 sm:right-7 h-28 rounded-t-xl bg-paper shadow-sm shadow-black/5 px-4 pt-6 pointer-events-none transform rotate-[-1.5deg] origin-bottom-left transition-transform duration-300 ease-out group-hover:rotate-[-2deg]"
            >
              {/* 2-Line Document Content Stack (Thematic Header Line + 1 Neutral Gray Body Line) */}
              <div className="flex flex-col gap-2">
                {/* Line 1 (Top): Thematic pastel line (80% width) */}
                <div
                  className="h-1.5 w-[80%] rounded-full"
                  style={{ backgroundColor: pastel.docLinePrimary }}
                />
                {/* Line 2 (Bottom): Neutral gray line (50% width) */}
                <div className="h-1.5 w-[50%] rounded-full bg-paper-line" />
              </div>
            </div>
          </div>

          {/* ─── LAYER 3: SOLID FRONT POCKET (floating 3D effect with deeply diffused drop shadow) ─── */}
          <div
            className="relative z-20 w-full rounded-2xl -mt-4 p-5 sm:p-6 flex flex-col justify-between min-h-[160px] sm:min-h-[168px] shadow-[0_12px_24px_-8px_rgba(0,0,0,0.08),0_4px_12px_-4px_rgba(0,0,0,0.04)] transition-all duration-300 group-hover:shadow-[0_16px_32px_-8px_rgba(0,0,0,0.12)]"
            style={{
              backgroundColor: pastel.folderPocketBg,
              ["--f-title" as string]: pastel.titleHex,
              ["--f-copy" as string]: pastel.copyHex,
            }}
          >
            <div>
              {/* Top Row: Source Label & Menu */}
              <div className="flex items-center justify-between text-xs">
                <span className="text-[11px] sm:text-xs font-semibold text-[var(--f-copy)] tracking-tight">
                  {sourceLabel}
                </span>
                <div className="text-[var(--f-copy)]/70 group-hover:text-[var(--f-copy)] transition-colors">
                  <SoftDotsHorizontalIcon className="h-4 w-4" />
                </div>
              </div>

              {/* Course Code & Title with High-Contrast Typography */}
              <div className="mt-3.5 space-y-0.5">
                <h3
                  className="text-2xl font-black tracking-tight transition-colors duration-200"
                  style={{ color: pastel.codeTextColor }}
                >
                  {primaryTitle}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-[var(--f-copy)] line-clamp-1">
                  {secondaryTitle}
                </p>
              </div>
            </div>

            {/* Bottom Row: Due Text & Unread Pill */}
            <div className="mt-5 flex items-center justify-between pt-3 text-xs border-t border-black/10">
              <span className="font-medium text-[var(--f-copy)] text-[11px] sm:text-xs">
                {resolvedStats.dueText}
              </span>

              {/* Unread Pill matching PDF spec */}
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold transition-colors shadow-2xs",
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
