"use client";

import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { useState } from "react";
import { useStudentNow } from "@/components/auth/student-provider";
import { academicDate, calendarDay, manilaDay, manilaCalendarDate } from "@/features/academic-items/schedule";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function WorkCalendar() {
  const { items } = useAcademicStore();
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const now=useStudentNow();
  const today=manilaCalendarDate(now);
  const [month,setMonth]=useState(()=>new Date(today.getFullYear(),today.getMonth(),1,12));
  const days=Array.from({length:new Date(month.getFullYear(),month.getMonth()+1,0).getDate()},(_,i)=>new Date(month.getFullYear(),month.getMonth(),i+1,12));
  const monthPrefix=calendarDay(month).slice(0,7);
  const deadlines=items.filter(item=>item.dueAt && manilaDay(item.dueAt).startsWith(monthPrefix)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="text-sm font-bold tracking-tight text-textPrimary">
            {month.toLocaleDateString("en-PH",{month:"long",year:"numeric"})} Academic Deadlines
          </h3>
          <p className="text-xs text-muted">
            Month View · Asia/Manila (UTC+8)
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-textSecondary">
            <span className="h-2 w-2 rounded-full bg-primary" />
            Today ({academicDate(now,{month:"short",day:"numeric"})})
          </span>
          <span className="text-textTertiary">·</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-textSecondary">
            <span className="h-2 w-2 rounded-full bg-course-1-bg" />
            {deadlines} Deadlines
          </span>
        </div>
      </div>

      <div className="flex items-center gap-3 text-xs">
        <button type="button" aria-label="Previous month" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()-1,1,12))} className="rounded-lg border border-border bg-surface px-3 py-2">Previous</button>
        <button type="button" onClick={()=>setMonth(new Date(today.getFullYear(),today.getMonth(),1,12))} className="rounded-lg border border-border bg-surface px-3 py-2">This month</button>
        <button type="button" aria-label="Next month" onClick={()=>setMonth(new Date(month.getFullYear(),month.getMonth()+1,1,12))} className="rounded-lg border border-border bg-surface px-3 py-2">Next</button>
      </div>
      {/* Unifying Soft Background Container: Full Width with Horizontal Scroll Container */}
      <div className="w-full">
        <div className="rounded-2xl bg-segment p-2.5 sm:p-3 border border-border/70 shadow-2xs">
          {/* Scrollable Container for Mobile/Tablet Responsiveness */}
          <div className="overflow-x-auto pb-2">
            <div className="min-w-[700px] w-full">
              {/* Day Name Headers */}
              <div className="grid grid-cols-7 gap-2 pb-1.5">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((dayName) => (
                  <div
                    key={dayName}
                    className="text-center text-[11px] font-semibold text-textSecondary py-0.5"
                  >
                    {dayName}
                  </div>
                ))}
              </div>

              {/* Month Grid with Responsive Min-Height (No Rigid Aspect-Square) */}
              <div className="grid grid-cols-7 gap-2">
                {/* Empty cells before October 1, 2026 (Thursday = 4 empty cells) */}
                {Array.from({ length: month.getDay() }).map((_, i) => (
                  <div
                    key={`empty-${i}`}
                    className="w-full min-h-[100px] lg:min-h-[120px] xl:min-h-[140px] rounded-xl sm:rounded-2xl border border-dashed border-border/60 bg-surface/40"
                  />
                ))}

                {days.map((date) => {
                  const dayItems = items.filter(
                    (item) => item.dueAt && manilaDay(item.dueAt) === calendarDay(date)
                  );
                  const isToday = calendarDay(date) === manilaDay(now);
                  const hasDeadlines = dayItems.length > 0;

                  return (
                    <div
                      key={date.toISOString()}
                      className={cn(
                        "group relative flex w-full min-h-[100px] lg:min-h-[120px] xl:min-h-[140px] min-w-0 flex-col justify-between rounded-xl sm:rounded-2xl p-2 sm:p-2.5 transition-all overflow-hidden",
                        isToday
                          ? "bg-primary text-primary-text shadow-md shadow-spot/25"
                          : "border border-border/70 bg-surface hover:border-divider-dash text-textPrimary shadow-2xs hover:shadow-xs"
                      )}
                    >
                  {/* Day Header */}
                  <div className="flex items-start justify-between shrink-0">
                    <span
                      className={cn(
                        "text-xs sm:text-sm font-black tabular-nums tracking-tight leading-none",
                        isToday ? "text-primary-text" : "text-textPrimary"
                      )}
                    >
                      {date.getDate()}
                    </span>
                    {hasDeadlines && (
                      <span
                        className={cn(
                          "h-1.5 w-1.5 rounded-full",
                          isToday ? "bg-primary-text" : "bg-primary"
                        )}
                      />
                    )}
                  </div>

                  {/* Bottom Area: Task blocks anchor to bottom and expand upwards */}
                  <div className="mt-auto flex flex-col justify-end w-full overflow-hidden space-y-1">
                    {dayItems.map((item) => {
                      const isIM =
                        item.courseCode === "IM201" ||
                        item.courseName.toLowerCase().includes("information");
                      const code = isIM
                        ? "Info Mgmt"
                        : item.courseCode === "DSA301" || item.courseCode === "DSA"
                        ? "DSA"
                        : item.courseCode === "PM101"
                        ? "Proj Mgmt"
                        : item.courseCode === "OOP201"
                        ? "OOP"
                        : item.courseCode;
                      const visuals = resolveCourseVisuals({
                        course: {
                          id: item.courseId,
                          code: item.courseCode,
                          name: item.courseName,
                        },
                        courseColors,
                        customCourseColors,
                        workspaceTheme,
                        workspaceFrame,
                        isDark,
                      });

                      return (
                        <Link
                          key={item.id}
                          href={`/work/${item.id}`}
                          style={{
                            backgroundColor: visuals.cardBgHex,
                            borderColor: visuals.borderHex,
                          }}
                          className="block w-full rounded-lg border px-1.5 py-0.5 sm:py-1 text-left transition-transform hover:scale-[1.02] shadow-2xs"
                          title={item.title}
                        >
                          <div
                            style={{ color: visuals.textHex }}
                            className="text-[8px] sm:text-[9px] font-black uppercase tracking-wider truncate leading-tight"
                          >
                            {code}
                          </div>
                          <div style={{ color: visuals.titleHex }} className="truncate text-[10px] font-bold leading-tight overflow-hidden">
                            {item.title}
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
  );
}
