"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AcademicItem } from "@/features/academic-items/types";

interface ThisWeekSectionProps {
  items: AcademicItem[];
  className?: string;
}

interface CalendarDay {
  dayName: string;
  dayNumber: number;
  dateKey: string;
  isToday: boolean;
  hasDeadline: boolean;
  dotColor?: string;
  itemId?: string;
  itemTitle?: string;
  courseCode?: string;
  dueTime?: string;
  cardBg?: string;
  cardBorder?: string;
  cardHeaderColor?: string;
}

/**
 * Circular Progress Donut with top accent indicator dot
 * Exact match to Reference Image 1 & Image 3 Box 4.
 */
function CircularProgressDonut({ done, total }: { done: number; total: number }) {
  const size = 96;
  const strokeWidth = 9;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const percent = total > 0 ? done / total : 0;
  const strokeDashoffset = circumference - percent * circumference;

  return (
    <div className="relative flex items-center justify-center shrink-0 w-24 h-24">
      <svg className="w-full h-full -rotate-90" viewBox={`0 0 ${size} ${size}`}>
        {/* Background Track */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className="stroke-border transition-colors duration-300"
          strokeWidth={strokeWidth}
          fill="none"
        />

        {/* Animated Progress Stroke */}
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          className={cn(
            "transition-all duration-300 ease-out",
            done > 0 ? "stroke-emerald-500" : "stroke-primary"
          )}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </svg>

      {/* Top Accent Dot at 12 o'clock (as shown in Reference Image 1) */}
      <span
        className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-surface shadow-xs z-10 transition-colors duration-300"
        aria-hidden="true"
      />

      {/* Centered Ratio Text */}
      <span className="absolute font-black text-textPrimary text-2xl font-mono tracking-tight transition-colors duration-300">
        {done}/{total}
      </span>
    </div>
  );
}

export function ThisWeekSection({ items, className }: ThisWeekSectionProps) {
  // Target canonical tasks
  const targetIds = ["demo-net-101", "demo-im-201", "demo-dsa-301"];
  const weekTasks = targetIds
    .map((id) => items.find((i) => i.id === id))
    .filter((i): i is AcademicItem => Boolean(i));

  const totalTasks = weekTasks.length || 3;
  const doneTasks = weekTasks.filter((t) => t.personalProgress === "done").length;
  const dueTasks = totalTasks - doneTasks;

  // 7 Days corresponding to the reference calendar (SAT 24 through FRI 30)
  const calendarDays: CalendarDay[] = [
    {
      dayName: "SAT",
      dayNumber: 24,
      dateKey: "2026-10-24",
      isToday: true,
      hasDeadline: false,
    },
    {
      dayName: "SUN",
      dayNumber: 25,
      dateKey: "2026-10-25",
      isToday: false,
      hasDeadline: false,
    },
    {
      dayName: "MON",
      dayNumber: 26,
      dateKey: "2026-10-26",
      isToday: false,
      hasDeadline: true,
      dotColor: "bg-[#265DAD] dark:bg-[#9EB0F7]",
      itemId: "demo-net-101",
      itemTitle: "Static Routing Activity",
      courseCode: "NET101",
      dueTime: "11:59 PM",
      cardBg: "bg-[#EEF4FE] dark:bg-[#1C233B] transition-colors duration-300",
      cardBorder: "border-[#D5E3FC] dark:border-[#2B3556] transition-colors duration-300",
      cardHeaderColor: "text-blue-700 dark:text-[#9EB0F7] transition-colors duration-300",
    },
    {
      dayName: "TUE",
      dayNumber: 27,
      dateKey: "2026-10-27",
      isToday: false,
      hasDeadline: false,
    },
    {
      dayName: "WED",
      dayNumber: 28,
      dateKey: "2026-10-28",
      isToday: false,
      hasDeadline: true,
      dotColor: "bg-[#059669] dark:bg-[#84D2B6]",
      itemId: "demo-im-201",
      itemTitle: "SQL Database Exercise",
      courseCode: "IM201",
      dueTime: "11:59 PM",
      cardBg: "bg-[#EDF9F3] dark:bg-[#182822] transition-colors duration-300",
      cardBorder: "border-[#CCEEDB] dark:border-[#244237] transition-colors duration-300",
      cardHeaderColor: "text-emerald-700 dark:text-[#84D2B6] transition-colors duration-300",
    },
    {
      dayName: "THU",
      dayNumber: 29,
      dateKey: "2026-10-29",
      isToday: false,
      hasDeadline: false,
    },
    {
      dayName: "FRI",
      dayNumber: 30,
      dateKey: "2026-10-30",
      isToday: false,
      hasDeadline: true,
      dotColor: "bg-[#7C3AED] dark:bg-[#C79BDD]",
      itemId: "demo-dsa-301",
      itemTitle: "Stacks and Queues Assessment",
      courseCode: "DSA301",
      dueTime: "11:59 PM",
      cardBg: "bg-[#F6EEFA] dark:bg-[#251D2E] transition-colors duration-300",
      cardBorder: "border-[#E9D6F3] dark:border-[#3C2A4D] transition-colors duration-300",
      cardHeaderColor: "text-purple-700 dark:text-[#C79BDD] transition-colors duration-300",
    },
  ];

  return (
    <section className={cn("space-y-4", className)}>
      {/* Section Header: Title + OCT 24 – 30 · 3 DEADLINES + Open Calendar Link */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-2.5">
          <h2 className="text-xl font-bold tracking-tight text-textPrimary transition-colors duration-300">
            This Week
          </h2>
          <span className="text-xs font-mono font-semibold text-textTertiary uppercase tracking-wider transition-colors duration-300">
            OCT 24 – 30 · 3 DEADLINES
          </span>
        </div>

        <Link
          href="/work"
          className="text-xs font-semibold text-link hover:underline inline-flex items-center gap-1 shrink-0 group transition-colors duration-300"
        >
          <span>Open calendar</span>
          <ArrowUpRight className="h-3.5 w-3.5 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </Link>
      </div>

      {/* Main Grid: 7-Day Calendar (Left) + Weekly Momentum (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Column: 7-Day Calendar Card with Continuous Vertical Dividers (Exact match to Reference Image 1) */}
        <div className="lg:col-span-8 2xl:col-span-9 relative rounded-3xl bg-surface border border-border shadow-sm overflow-hidden flex flex-col justify-between transition-colors duration-300">
          {/* Continuous Unbroken Horizontal Track Line intersecting all 7 columns */}
          <div className="absolute inset-x-0 top-[60px] sm:top-[68px] h-[1.5px] bg-border pointer-events-none z-0 transition-colors duration-300" />

          {/* 7 Vertical Columns with uninterrupted divide-x borders from top to bottom */}
          <div className="relative z-10 grid grid-cols-7 divide-x divide-border flex-1 items-stretch transition-colors duration-300">
            {calendarDays.map((day) => (
              <div
                key={day.dateKey}
                className={cn(
                  "flex flex-col justify-between min-h-[220px] transition-colors duration-300",
                  day.isToday ? "bg-hero/10" : "bg-surface"
                )}
              >
                {/* 1. Day Header */}
                <div className="p-3 sm:p-4 flex items-baseline justify-between gap-1 transition-colors duration-300">
                  <span
                    className={cn(
                      "text-xs font-bold font-mono tracking-wider transition-colors duration-300",
                      day.isToday ? "text-primary" : "text-textTertiary"
                    )}
                  >
                    {day.dayName}
                  </span>
                  <span
                    className={cn(
                      "text-lg sm:text-2xl font-black leading-none transition-colors duration-300",
                      day.isToday ? "text-primary" : "text-textPrimary"
                    )}
                  >
                    {day.dayNumber}
                  </span>
                </div>

                {/* 2. Timeline Dot Area (centered on the horizontal track at top-[60px/68px]) */}
                <div className="h-7 sm:h-8 flex items-center justify-center relative">
                  {day.isToday ? (
                    <span className="w-3.5 h-3.5 rounded-full bg-primary ring-4 ring-surface shadow-xs transition-colors duration-300" />
                  ) : day.hasDeadline ? (
                    <span
                      className={cn(
                        "w-3.5 h-3.5 rounded-full ring-4 ring-surface shadow-xs transition-colors duration-300",
                        day.dotColor || "bg-primary"
                      )}
                    />
                  ) : (
                    <span className="w-2.5 h-2.5 rounded-full bg-border ring-4 ring-surface transition-colors duration-300" />
                  )}
                </div>

                {/* 3. Day Content / Sub-Cards (Exact layout matching Reference Image 1) */}
                <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-start">
                  {day.isToday ? (
                    <div className="pt-2 px-1 text-left">
                      <span className="text-xs font-semibold text-primary transition-colors duration-300">
                        Today · free
                      </span>
                    </div>
                  ) : day.hasDeadline && day.itemId ? (
                    <Link
                      href={`/work/${day.itemId}`}
                      className={cn(
                        "block p-2.5 rounded-xl border shadow-2xs hover:shadow-xs transition-all duration-300 text-left group/card",
                        day.cardBg,
                        day.cardBorder
                      )}
                    >
                      <p
                        className={cn(
                          "text-[10px] font-mono font-bold leading-tight truncate",
                          day.cardHeaderColor
                        )}
                      >
                        {day.courseCode} ·
                      </p>
                      <p
                        className={cn(
                          "text-[10px] font-mono leading-tight truncate mt-0.5",
                          day.cardHeaderColor
                        )}
                      >
                        {day.dueTime}
                      </p>
                      <p className="text-xs font-bold text-textPrimary leading-snug mt-1.5 group-hover/card:text-primary transition-colors duration-300 line-clamp-2">
                        {day.itemTitle}
                      </p>
                    </Link>
                  ) : (
                    <div className="pt-2 px-1 text-left">
                      <span className="text-xs font-normal text-textTertiary transition-colors duration-300">
                        Free
                      </span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Weekly Momentum Card (Exact match to Reference Image 1 & Image 3 Box 4) */}
        <div className="lg:col-span-4 2xl:col-span-3 rounded-3xl bg-surface border border-border shadow-sm p-6 flex flex-col justify-between transition-colors duration-300">
          {/* Card Header */}
          <span className="text-[11px] font-mono font-bold text-textTertiary uppercase tracking-widest block transition-colors duration-300">
            WEEKLY MOMENTUM
          </span>

          {/* Middle: Circular Progress Donut + Text */}
          <div className="my-auto py-5 flex items-center gap-5">
            {/* Donut Chart SVG */}
            <CircularProgressDonut done={doneTasks} total={totalTasks} />

            {/* Status Information */}
            <div className="min-w-0">
              <h4 className="text-lg sm:text-xl font-black text-textPrimary leading-tight tracking-tight transition-colors duration-300">
                {dueTasks} left before Fri
              </h4>
              <p className="text-xs sm:text-sm text-textTertiary font-normal mt-1 leading-normal transition-colors duration-300">
                Personal checklist only
              </p>
            </div>
          </div>

          {/* Bottom: 4 Segment Progress Bars (Addressed Callout 4 from Image 3 & Reference Image 1) */}
          <div className="pt-4 grid grid-cols-4 gap-2 transition-colors duration-300">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={cn(
                  "h-1.5 rounded-full transition-colors duration-300",
                  idx < doneTasks ? "bg-emerald-500" : "bg-border"
                )}
                aria-hidden="true"
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
