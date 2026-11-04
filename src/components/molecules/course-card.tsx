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
 * CourseCard: Layered physical folder card reproducing the stable visual baseline
 * from the QCU Academic Hub visual specification.
 *
 * Structure:
 * - Back Layer: Soft-tinted pastel background with protruding folder tab at top-left.
 * - Middle Layer: Overlapping document sheets with content placeholder lines peeking up.
 * - Front Layer: Crisp foreground card housing source label, titles, due dates, and unread pill.
 */
export function CourseCard({ course, stats, className }: CourseCardProps) {
  const courseColors = useThemeStore((s) => s.courseColors);

  const isNet = course.code === "NET101";
  const isIM = course.code === "IM201" || course.name.toLowerCase().includes("information management");
  const isDSA = course.code === "DSA301" || course.code === "DSA";

  // Derive designated palette
  const defaultColorKey = isNet ? "campus-blue" : isIM ? "teal" : isDSA ? "violet" : "campus-blue";
  const colorKey = courseColors[course.id] || defaultColorKey;
  const pastel = getPastelScheme(colorKey);

  const isTeams = course.provider === "microsoft_teams";
  const sourceLabel = isTeams
    ? "Microsoft Teams · Demo source"
    : "Google Classroom · Demo source";

  const resolvedStats = stats || (() => {
    switch (course.code) {
      case "NET101":
        return {
          dueText: "1 open · Due Mon, Oct 26",
          updatesText: "1 new",
        };
      case "IM201":
        return {
          dueText: "1 open · Due Wed, Oct 28",
          updatesText: "1 new",
        };
      case "DSA301":
      case "DSA":
        return {
          dueText: "1 open · Due Fri, Oct 30",
          updatesText: "1 new",
        };
      default:
        return {
          dueText: `${course.upcomingCount || 1} open requirement`,
          updatesText: "1 new",
        };
    }
  })();

  const primaryTitle = isNet
    ? "NET101"
    : isIM
    ? "Information Management"
    : isDSA
    ? "DSA"
    : course.code;

  const secondaryTitle = isNet
    ? "Networking Fundamentals"
    : isIM
    ? "Databases"
    : isDSA
    ? "Data Structures and Algorithms"
    : course.name;

  return (
    <Link
      href={`/courses/${course.id}`}
      className={cn(
        "group relative block pt-6 transition-all duration-300 ease-out hover:-translate-y-1 hover:shadow-lg focus-visible:outline-hidden select-none",
        className
      )}
    >
      {/* =========================================================
          LAYER 1: BACK LAYER (Folder Tab & Body)
      ========================================================= */}
      {/* Protruding Folder Tab (Top-Left Edge) */}
      <div
        className="absolute top-0 left-0 h-8 w-32 sm:w-36 rounded-t-2xl border-t border-x transition-colors duration-300 z-0"
        style={{
          backgroundColor: pastel.folderBackBg,
          borderColor: pastel.folderBackBorder,
        }}
      />

      {/* Main Folder Back Body */}
      <div
        className="relative w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none border p-3 sm:p-3.5 pt-6 sm:pt-7 transition-colors duration-300 overflow-hidden"
        style={{
          backgroundColor: pastel.folderBackBg,
          borderColor: pastel.folderBackBorder,
        }}
      >
        {/* =========================================================
            LAYER 2: MIDDLE LAYER (Document Stack / Paper Sheets)
        ========================================================= */}
        {/* Back Underlying Document Sheet (Subtle Offset) */}
        <div className="absolute top-2 left-6 right-6 h-12 rounded-t-xl bg-white/70 border-t border-x border-slate-200/50 shadow-2xs rotate-[-0.75deg] pointer-events-none z-10" />

        {/* Front Underlying Document Sheet (Lifts on hover) */}
        <div className="absolute top-3 left-4 right-4 sm:left-5 sm:right-5 h-14 rounded-t-xl bg-white border-t border-x border-slate-200/80 shadow-xs z-10 px-4 py-2 flex flex-col gap-1.5 transition-transform duration-300 ease-out group-hover:-translate-y-1.5 pointer-events-none">
          {/* Subtle placeholder lines matching baseline reference */}
          <div
            className="h-1.5 w-16 sm:w-20 rounded-full transition-colors duration-300"
            style={{ backgroundColor: pastel.docLinePrimary }}
          />
          <div
            className="h-1.5 w-24 sm:w-28 rounded-full transition-colors duration-300"
            style={{ backgroundColor: pastel.docLineSecondary }}
          />
        </div>

        {/* =========================================================
            LAYER 3: FRONT LAYER (Main Content Pocket)
        ========================================================= */}
        <div className="relative z-20 w-full rounded-2xl bg-white/95 backdrop-blur-xs border border-white/60 shadow-sm p-4 sm:p-5 flex flex-col justify-between min-h-[160px] sm:min-h-[168px] transition-all duration-300 group-hover:border-white/90">
          <div>
            {/* Top Row: Source Label & More Options */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-[11px] sm:text-xs font-semibold text-slate-500 tracking-tight">
                {sourceLabel}
              </span>
              <div className="text-slate-400 group-hover:text-slate-600 transition-colors">
                <SoftDotsHorizontalIcon className="h-4 w-4" />
              </div>
            </div>

            {/* Course Code & Title */}
            <div className="mt-3.5 space-y-0.5">
              <h3 className="text-xl sm:text-2xl font-black tracking-tight text-gray-900 transition-colors duration-200 group-hover:text-[#265dad]">
                {primaryTitle}
              </h3>
              <p className="text-xs sm:text-sm font-medium text-slate-600 line-clamp-1">
                {secondaryTitle}
              </p>
            </div>
          </div>

          {/* Footer Metadata: Due Date on Left, Unread Pill on Right */}
          <div className="mt-4 flex items-center justify-between border-t border-slate-100/90 pt-3 text-xs">
            <span className="font-medium text-slate-500 text-[11px] sm:text-xs">
              {resolvedStats.dueText}
            </span>

            {/* Unread Pill matching baseline */}
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold border transition-colors shadow-2xs",
                pastel.pillBg,
                pastel.pillBorder,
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
    </Link>
  );
}
