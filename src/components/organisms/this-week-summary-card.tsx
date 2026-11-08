"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import type { AcademicItem } from "@/features/academic-items/types";

/**
 * Custom Calendar Date Icon Component (Consuming Blueberry Sorbet tokens)
 * Features a hero-colored header with bold white "MON", surface-colored bottom with bold "26",
 * rounded corners, subtle border, and soft drop shadow.
 */
function CustomCalendarDateIcon({
  day = "MON",
  date = "26",
  className,
}: {
  day?: string;
  date?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-surface border border-border shadow-md shadow-slate-200/70 dark:shadow-black/40 overflow-hidden flex flex-col shrink-0 select-none transition-colors duration-300",
        className
      )}
      aria-label={`Calendar: ${day} ${date}`}
    >
      {/* Top Header Banner matching bg-hero (#415788) */}
      <div className="bg-hero h-[34%] flex items-center justify-center transition-colors duration-300">
        <span className="text-[9px] sm:text-[10px] font-black tracking-wider text-white font-mono uppercase leading-none">
          {day}
        </span>
      </div>

      {/* Surface Bottom Body with Bold Date in textPrimary */}
      <div className="flex-1 flex items-center justify-center bg-surface transition-colors duration-300">
        <span className="text-base sm:text-lg font-black text-textPrimary leading-none tracking-tight transition-colors duration-300">
          {date}
        </span>
      </div>
    </div>
  );
}

interface ThisWeekSummaryCardProps {
  items: AcademicItem[];
  className?: string;
}

export function ThisWeekSummaryCard({ items, className }: ThisWeekSummaryCardProps) {
  const targetIds = ["demo-net-101", "demo-im-201", "demo-dsa-301"];
  const weekTasks = targetIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is AcademicItem => Boolean(i));

  const deadlineRows = [
    {
      id: "demo-net-101",
      title: "Static Routing Activity",
      meta: "MON 26 · 11:59 PM · NET101",
      relative: "in 2 days",
      barColor: "bg-[#265DAD] dark:bg-[#8088F2]",
      relativeColor: "text-primary font-semibold",
    },
    {
      id: "demo-im-201",
      title: "SQL Database Exercise",
      meta: "WED 28 · 11:59 PM · IM201",
      relative: "in 4 days",
      barColor: "bg-[#059669] dark:bg-[#84D2B6]",
      relativeColor: "text-textTertiary font-medium",
    },
    {
      id: "demo-dsa-301",
      title: "Stacks and Queues Assessment",
      meta: "FRI 30 · 11:59 PM · DSA301",
      relative: "in 6 days",
      barColor: "bg-[#7C3AED] dark:bg-[#C79BDD]",
      relativeColor: "text-textTertiary font-medium",
    },
  ];

  return (
    <div
      className={cn(
        "relative rounded-3xl bg-surface p-6 sm:p-7 shadow-2xl shadow-slate-200/80 dark:shadow-black/60 border-[6px] border-surface ring-1 ring-border flex flex-col justify-between h-full overflow-hidden transition-colors duration-300",
        className
      )}
    >
      {/* Subtle Dotted Background Pattern matching the Reference */}
      <div
        className="absolute inset-0 pointer-events-none opacity-35 dark:opacity-15 transition-opacity duration-300"
        style={{
          backgroundImage:
            "radial-gradient(rgba(148, 163, 184, 0.4) 1.5px, transparent 1.5px)",
          backgroundSize: "16px 16px",
        }}
        aria-hidden="true"
      />

      {/* Top Header Row: Custom Date Calendar Icon + Deadlines Count + WK 43 */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <div className="inline-flex items-center gap-3">
          <CustomCalendarDateIcon day="MON" date="26" />
          <div className="flex items-baseline gap-1.5">
            <span className="text-3xl font-black text-textPrimary tracking-tight leading-none transition-colors duration-300">
              {weekTasks.length || 3}
            </span>
            <span className="text-xs sm:text-sm font-semibold text-textSecondary transition-colors duration-300">
              deadlines this week
            </span>
          </div>
        </div>

        <span className="text-xs font-bold text-textTertiary font-mono tracking-wider shrink-0 transition-colors duration-300">
          WK 43
        </span>
      </div>

      {/* 3 Deadline Rows with Colored Vertical Indicator Bars and Dashed Separators */}
      <div className="relative z-10 flex-1 flex flex-col justify-center divide-y divide-dashed divide-border py-1 transition-colors duration-300">
        {deadlineRows.map((row) => (
          <Link
            key={row.id}
            href={`/work/${row.id}`}
            className="group/item flex items-center justify-between gap-3 py-3 hover:bg-canvas/80 rounded-xl px-2 -mx-2 transition-colors duration-300"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {/* Colored Vertical Indicator Line */}
              <span
                className={cn(
                  "w-1 h-8 rounded-full shrink-0 transition-colors duration-300",
                  row.barColor
                )}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <h4 className="text-xs sm:text-sm font-bold text-textPrimary group-hover/item:text-primary transition-colors duration-300 truncate leading-tight">
                  {row.title}
                </h4>
                <p className="text-[11px] text-textSecondary font-mono truncate mt-0.5 transition-colors duration-300">
                  {row.meta}
                </p>
              </div>
            </div>

            <span
              className={cn(
                "text-xs font-mono shrink-0 transition-colors duration-300",
                row.relativeColor
              )}
            >
              {row.relative}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
