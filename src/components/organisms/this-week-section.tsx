"use client";

import Link from "next/link";
import { useStudentNow } from "@/components/auth/student-provider";
import { academicDate, manilaDay, manilaWeek } from "@/features/academic-items/schedule";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import type { AcademicItem } from "@/features/academic-items/types";
import { isWorkItemDone } from "@/features/academic-items/work-status";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";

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
  itemId?: string;
  itemTitle?: string;
  courseCode?: string;
  dueTime?: string;
  items: AcademicItem[];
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
          className="stroke-track-off transition-colors duration-300"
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
            done > 0 ? "stroke-done" : "stroke-primary"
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
        className="absolute top-0 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-done ring-2 ring-surface shadow-xs z-10 transition-colors duration-300"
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
  const now=useStudentNow();
  const week=manilaWeek(now);
  const weekTasks=items.filter(item=>item.dueAt && week.includes(manilaDay(item.dueAt)));
  const totalTasks=weekTasks.length;
  const doneTasks=weekTasks.filter(isWorkItemDone).length;
  const dueTasks=totalTasks-doneTasks;
  const courseColors=useThemeStore(s=>s.courseColors);
  const customCourseColors=useThemeStore(s=>s.customCourseColors);
  const workspaceTheme=useThemeStore(s=>s.workspaceTheme);
  const workspaceFrame=useThemeStore(s=>s.workspaceFrame);
  const isDark=useResolvedDarkMode();
  const calendarDays:CalendarDay[]=week.map(dateKey=> {
    const date=new Date(dateKey+"T12:00:00+08:00");
    const dayItems=weekTasks.filter(item=>item.dueAt && manilaDay(item.dueAt)===dateKey);
    return {dayName:academicDate(date,{weekday:"short"}).toUpperCase(),dayNumber:Number(dateKey.slice(-2)),dateKey,isToday:dateKey===manilaDay(now),hasDeadline:dayItems.length>0,courseCode:dayItems[0]?.courseId,items:dayItems};
  });

  return (
    <section className={cn("space-y-4", className)}>
      {/* Section Header: Title + OCT 24 – 30 · 3 DEADLINES + Open Calendar Link */}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
          <h2 className="text-xl font-bold tracking-tight text-textPrimary transition-colors duration-300">
            This Week
          </h2>
          <span className="text-xs font-mono font-semibold text-textTertiary uppercase tracking-wider transition-colors duration-300">
            {academicDate(new Date(week[0]+"T12:00:00+08:00"),{month:"short",day:"numeric"})} – {academicDate(new Date(week[6]+"T12:00:00+08:00"),{month:"short",day:"numeric"})} · {weekTasks.length} {weekTasks.length === 1 ? "DEADLINE" : "DEADLINES"}
          </span>
        </div>

        <Link
          href="/work"
          onClick={()=>useAcademicStore.getState().setViewMode("calendar")}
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
          <div className="overflow-x-auto no-scrollbar snap-x snap-mandatory scroll-pl-2">
            {/* 7 Vertical Columns with uninterrupted divide-x borders from top to bottom (scrollable on mobile) */}
            <div className="relative z-10 grid grid-cols-7 divide-x divide-border flex-1 items-stretch min-w-[540px] sm:min-w-0 transition-colors duration-300">
            {calendarDays.map((day) => (
              <div
                key={day.dateKey}
                className={cn(
                  "snap-start flex flex-col justify-between min-h-[220px] transition-colors duration-300",
                  day.isToday ? "bg-today-band" : "bg-surface"
                )}
              >
                {/* 1. Day Header */}
                <div className="p-3 sm:p-4 flex items-baseline justify-between gap-1 transition-colors duration-300">
                  <span
                    className={cn(
                      "text-xs font-bold font-mono tracking-wider transition-colors duration-300",
                      day.isToday ? "text-link" : "text-textTertiary"
                    )}
                  >
                    {day.dayName}
                  </span>
                  <span
                    className={cn(
                      "text-lg sm:text-2xl font-black leading-none transition-colors duration-300",
                      day.isToday ? "text-link" : "text-textPrimary"
                    )}
                  >
                    {day.dayNumber}
                  </span>
                </div>

                {/* 2. Timeline Dot Area (centered on the horizontal track at top-[60px/68px]) */}
                <div className="h-7 sm:h-8 flex items-center justify-center relative">
                  {/* Each column draws its segment of the continuous track behind its dot */}
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-[1.5px] bg-border transition-colors duration-300"
                  />
                  {day.isToday ? (
                    <span className="relative w-3.5 h-3.5 rounded-full bg-spot ring-4 ring-today-band shadow-xs transition-colors duration-300" />
                  ) : day.hasDeadline ? (
                    <span
                      style={{
                        backgroundColor: resolveCourseVisuals({
                          course: day.items[0]
                            ? {
                                id: day.items[0].courseId,
                                code: day.items[0].courseCode,
                                name: day.items[0].courseName,
                              }
                            : undefined,
                          courseColors,
                          customCourseColors,
                          workspaceTheme,
                          workspaceFrame,
                          isDark,
                        }).dotHex,
                      }}
                      className="relative w-3.5 h-3.5 rounded-full ring-4 ring-surface shadow-xs transition-colors duration-300"
                    />
                  ) : (
                    <span className="relative w-2.5 h-2.5 rounded-full bg-border ring-4 ring-surface transition-colors duration-300" />
                  )}
                </div>

                {/* 3. Day Content / Sub-Cards (Exact layout matching Reference Image 1) */}
                <div className="p-2 sm:p-2.5 flex-1 flex flex-col justify-start">
                  {day.isToday && !day.hasDeadline ? (
                    <div className="pt-2 px-1 text-left">
                      <span className="text-xs font-semibold text-link transition-colors duration-300">
                        Today · free
                      </span>
                    </div>
                  ) : day.hasDeadline ? (
                    <div className="space-y-2">{day.items.map(task=>{
                      const visuals=resolveCourseVisuals({
                        course:{id:task.courseId,code:task.courseCode,name:task.courseName},
                        courseColors,
                        customCourseColors,
                        workspaceTheme,
                        workspaceFrame,
                        isDark,
                      });
                      return (
                    <Link
                      key={task.id}
                      href={`/work/${task.id}`}
                      className="block p-2.5 rounded-xl border shadow-2xs hover:shadow-xs hover:scale-[1.02] text-left group/card transition-all duration-300"
                      style={{
                        backgroundColor: visuals.cardBgHex,
                        borderColor: visuals.borderHex,
                        ["--chip-ink" as string]: visuals.textHex,
                        ["--chip-title" as string]: visuals.titleHex,
                      }}
                    >
                      <p
                        className={cn(
                          "text-[10px] font-mono font-bold leading-tight truncate",
                          "text-[var(--chip-ink)] transition-colors duration-300"
                        )}
                      >
                        {task.courseCode} ·
                      </p>
                      <p
                        className={cn(
                          "text-[10px] font-mono leading-tight truncate mt-0.5",
                          "text-[var(--chip-ink)] transition-colors duration-300"
                        )}
                      >
                        {task.dueAt ? academicDate(task.dueAt,{hour:"numeric",minute:"2-digit"}) : ""}
                      </p>
                      <p className="text-xs font-bold text-[var(--chip-title)] leading-snug mt-1.5 group-hover/card:text-[var(--chip-ink)] transition-colors duration-300 line-clamp-2">
                        {task.title}
                      </p>
                    </Link>
                      );
                    })}</div>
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
      </div>

        {/* Right Column: Weekly Momentum Card (Exact match to Reference Image 1 & Image 3 Box 4) */}
        <div className="relative lg:col-span-4 2xl:col-span-3 rounded-3xl bg-surface border border-border shadow-sm p-6 flex flex-col justify-between transition-colors duration-300">
          <KyuMascot pose={dueTasks === 0 ? "done" : "clipboard"} size={52} className="kyu-peek absolute right-4 top-3" />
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
                {dueTasks} left this week
              </h4>
              <p className="text-xs sm:text-sm text-textTertiary font-normal mt-1 leading-normal transition-colors duration-300">
                Synced work &amp; personal tasks
              </p>
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}
