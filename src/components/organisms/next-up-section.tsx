"use client";

import Link from "next/link";
import { Check, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { getPastelScheme } from "@/lib/course-pastels";
import type { AcademicItem, PersonalProgress } from "@/features/academic-items/types";

interface NextUpSectionProps {
  items: AcademicItem[];
  className?: string;
}

export function NextUpSection({ items, className }: NextUpSectionProps) {
  const updatePersonalProgress = useAcademicStore((s) => s.updatePersonalProgress);
  const courseColors = useThemeStore((s) => s.courseColors);

  // Target the three canonical coursework tasks from reference
  const taskIds = ["demo-net-101", "demo-im-201", "demo-dsa-301"];
  const displayItems = taskIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is AcademicItem => Boolean(i));

  const handleToggle = (itemId: string, current: PersonalProgress) => {
    const next: PersonalProgress = current === "done" ? "todo" : "done";
    updatePersonalProgress(itemId, next);
  };

  return (
    <section className={cn("space-y-4", className)}>
      {/* Section Header */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-baseline sm:justify-between">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="text-xl font-bold tracking-tight text-textPrimary transition-colors duration-300">
            Next Up
          </h2>
          <span className="text-[11px] font-bold text-textTertiary tracking-wider uppercase transition-colors duration-300">
            MARK DONE = YOUR CHECKLIST · DOESN&apos;T SUBMIT
          </span>
        </div>

        <Link
          href="/work"
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0 group transition-colors duration-300"
        >
          <span>View all work</span>
          <ArrowRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Horizontal Grid of 3 Task Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {displayItems.map((item) => {
          const colorKey = courseColors[item.courseId] || "campus-blue";
          const pastel = getPastelScheme(colorKey);
          const isDone = item.personalProgress === "done";

          const dueDayLabel =
            item.id === "demo-net-101"
              ? "MON 26"
              : item.id === "demo-im-201"
              ? "WED 28"
              : "FRI 30";

          const platformSubtitle =
            item.source === "google_classroom"
              ? `${item.courseName} · Google Classroom · Demo`
              : item.source === "microsoft_teams"
              ? `${item.courseName} · Microsoft Teams · Demo`
              : `${item.courseName} · Simulated LMS · Demo`;

          return (
            <div
              key={item.id}
              className="group relative rounded-2xl bg-surface p-5 transition-colors duration-300 shadow-sm border border-border flex flex-col justify-between"
            >
              {/* Top Row: Course Tag + Due Date */}
              <div className="flex items-center justify-between gap-2 text-xs">
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold tracking-tight transition-colors duration-300",
                    pastel.pillBg,
                    pastel.pillText
                  )}
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full transition-colors duration-300", pastel.dotClass)} />
                  <span>{item.courseCode}</span>
                </span>

                <span className="font-mono text-xs font-bold text-textSecondary uppercase transition-colors duration-300">
                  {dueDayLabel}
                </span>
              </div>

              {/* Middle Content Stack: Title -> LMS Source */}
              <div className="my-4 space-y-1.5 min-w-0">
                <Link
                  href={`/work/${item.id}`}
                  className={cn(
                    "block text-base font-bold tracking-tight text-textPrimary hover:text-primary transition-colors duration-300 leading-snug truncate",
                    isDone && "line-through text-textTertiary"
                  )}
                >
                  {item.title}
                </Link>
                <p className="text-xs text-textSecondary font-normal line-clamp-2 transition-colors duration-300">
                  {platformSubtitle}
                </p>
              </div>

              {/* Bottom: "Mark done" Button Placed Below the Assignment Title & Source */}
              <button
                type="button"
                onClick={() => handleToggle(item.id, item.personalProgress)}
                className={cn(
                  "w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all duration-300 active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 mt-auto",
                  isDone
                    ? "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-200/80 dark:hover:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800"
                    : "bg-canvas hover:bg-ground text-textPrimary border border-border shadow-2xs"
                )}
                title="Toggle personal checklist state"
              >
                {isDone ? (
                  <>
                    <div className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white">
                      <Check className="h-2.5 w-2.5 stroke-[3]" />
                    </div>
                    <span>Done</span>
                  </>
                ) : (
                  <>
                    <span className="h-4 w-4 rounded-full border-2 border-slate-400 group-hover:border-slate-600" />
                    <span>Mark done</span>
                  </>
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
