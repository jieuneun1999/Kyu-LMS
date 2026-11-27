"use client";

import Link from "next/link";
import { useStudentNow } from "@/components/auth/student-provider";
import { academicDate, manilaDay, manilaWeek } from "@/features/academic-items/schedule";
import { cn } from "@/lib/utils";
import { KyuEmptyState, KyuMascot } from "@/components/mascot/kyu-mascot";
import type { AcademicItem } from "@/features/academic-items/types";
import { isWorkItemDone } from "@/features/academic-items/work-status";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";

/**
 * Custom Calendar Date Icon Component (Consuming Blueberry Sorbet tokens)
 * Header uses the theme calendar-badge head, body the badge body (canvas deadlines card),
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
        "relative w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-badge-body border border-border shadow-md shadow-slate-200/70 dark:shadow-black/40 overflow-hidden flex flex-col shrink-0 select-none transition-colors duration-300",
        className
      )}
      aria-label={`Calendar: ${day} ${date}`}
    >
      {/* Top Header Banner */}
      <div className="bg-badge-head h-[34%] flex items-center justify-center transition-colors duration-300">
        <span className="text-[9px] sm:text-[10px] font-black tracking-wider text-badge-head-text font-mono uppercase leading-none">
          {day}
        </span>
      </div>

      {/* Surface Bottom Body with Bold Date in textPrimary */}
      <div className="flex-1 flex items-center justify-center bg-badge-body transition-colors duration-300">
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
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();
  const now=useStudentNow();
  const week=manilaWeek(now);
  const hour=Number(academicDate(now,{hour:"numeric",hourCycle:"h23"}));
  // Kyu keeps the student's hours: coffee in the morning, laptop in the afternoon, reading at night.
  const dayPose=hour<12 ? "coffee" : hour<18 ? "laptop" : hour<22 ? "reading" : "sleep";
  const weekTasks=items.filter(item=>item.dueAt && week.includes(manilaDay(item.dueAt)));
  const deadlineRows=[...weekTasks].sort((a,b)=>(a.dueAt?.getTime() ?? 0)-(b.dueAt?.getTime() ?? 0)).slice(0,3).map(item=>({
    id:item.id,title:item.title,meta:academicDate(item.dueAt ?? now,{weekday:"short",month:"short",day:"numeric",hour:"numeric",minute:"2-digit"})+" · "+item.courseCode,
    relative:isWorkItemDone(item) ? "Done" : (item.dueAt && item.dueAt<now ? "Overdue" : "To do"),
    courseId: item.courseId,
    courseCode: item.courseCode,
    courseName: item.courseName,
    relativeColor:"text-textTertiary font-medium"
  }));

  return (
    <div
      className={cn(
        "relative rounded-3xl bg-surface p-4 sm:p-6 shadow-2xl shadow-slate-200/80 dark:shadow-black/60 border-[6px] border-surface ring-1 ring-border flex flex-col justify-between h-full min-w-0 overflow-hidden transition-colors duration-300",
        className
      )}
    >
      {/* Top Header Row: Custom Date Calendar Icon + Deadlines Count + WK 43 */}
      <div className="relative z-10 flex items-center justify-between gap-3 min-w-0">
        <div className="inline-flex items-center gap-3 min-w-0">
          <CustomCalendarDateIcon day={academicDate(now,{weekday:"short"}).toUpperCase()} date={academicDate(now,{day:"numeric"})} />
          <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 min-w-0">
            <span className="text-2xl sm:text-3xl font-black text-textPrimary tracking-tight leading-none transition-colors duration-300">
              {weekTasks.length}
            </span>
            <span className="text-xs sm:text-sm font-semibold text-textSecondary transition-colors duration-300">
              {weekTasks.length === 1 ? "deadline" : "deadlines"} this week
            </span>
          </div>
        </div>
        {deadlineRows.length > 0 && <KyuMascot pose={dayPose} size={64} className="kyu-peek -my-3 shrink-0" />}
      </div>

      {/* 3 Deadline Rows with Colored Vertical Indicator Bars and Dashed Separators */}
      <div className="relative z-10 flex-1 flex flex-col justify-center divide-y divide-dashed divide-border py-1 transition-colors duration-300">
        {deadlineRows.length === 0 && <KyuEmptyState pose="coffee" className="py-3" title="No deadlines this week.">A quiet stretch. Kyu is having a coffee.</KyuEmptyState>}
        {deadlineRows.map((row) => {
          const visuals = resolveCourseVisuals({
            course: {
              id: row.courseId,
              code: row.courseCode,
              name: row.courseName,
            },
            courseColors,
            customCourseColors,
            workspaceTheme,
            workspaceFrame,
            isDark,
          });
          return (
          <Link
            key={row.id}
            href={`/work/${row.id}`}
            className="group/item flex min-h-[44px] min-w-0 items-center justify-between gap-3 py-2.5 sm:py-3 hover:bg-canvas/80 rounded-xl px-2 -mx-2 transition-colors duration-300"
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              {/* Colored Vertical Indicator Line */}
              <span
                style={{ backgroundColor: visuals.dotHex }}
                className="w-1 h-8 rounded-full shrink-0 transition-colors duration-300"
                aria-hidden="true"
              />
              <div className="min-w-0 flex-1">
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
          );
        })}
      </div>
    </div>
  );
}
