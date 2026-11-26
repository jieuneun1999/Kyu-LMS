"use client";

import { sourceLabel } from "@/features/academic-items/provider-label";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { useState } from "react";
import { useStudentNow } from "@/components/auth/student-provider";
import { academicDate, calendarDay, manilaDay, manilaCalendarDate } from "@/features/academic-items/schedule";
import Link from "next/link";
import { format, isSameDay } from "date-fns";
import {
  SoftCalendarIcon,
  SoftPlusIcon,
  SoftArrowRightIcon,
  SoftFolderIcon,
  SourceBrandBadge,
} from "@/components/atoms";
import { CompactCalendar } from "@/components/molecules";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { useUIStore } from "@/stores/ui-store";

interface WorkSidebarScheduleProps {
  className?: string;
}

export function WorkSidebarSchedule({ className }: WorkSidebarScheduleProps) {
  const { items: savedItems, courses } = useAcademicStore();
  const items = currentWorkItems(savedItems, courses);
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();
  const { setTaskSheetOpen } = useUIStore();

  // Reference date: Saturday, October 24, 2026
  const referenceToday = manilaCalendarDate(useStudentNow());

  // Calendar state: Selected date & active displayed month
  const [currentMonth, setCurrentMonth] = useState<Date>(()=>new Date(referenceToday.getFullYear(),referenceToday.getMonth(),1,12));
  const [selectedDate, setSelectedDate] = useState<Date>(referenceToday);

  // Items due on the selected date
  const selectedDayItems = items
    .filter((item) => item.dueAt && manilaDay(item.dueAt) === calendarDay(selectedDate))
    .sort((a, b) => (a.dueAt?.getTime() || 0) - (b.dueAt?.getTime() || 0));

  const isSelectedToday = isSameDay(selectedDate, referenceToday);

  return (
    <div
      className={cn(
        "rounded-2xl border border-border/70 bg-surface p-5 shadow-2xs space-y-6 sticky top-6",
        className
      )}
    >
      {/* =========================================================
          TOP RIGHT: COMPACT CALENDAR (Month View)
      ========================================================= */}
      <CompactCalendar
        currentMonth={currentMonth}
        onMonthChange={setCurrentMonth}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        todayDate={referenceToday}
        items={items}
      />

      {/* =========================================================
          BOTTOM RIGHT: DAILY TIMELINE (Selected Day Tasks)
      ========================================================= */}
      <div className="space-y-3.5">
        {/* Timeline Header */}
        <div className="flex items-center justify-between">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-textTertiary">
              {isSelectedToday ? "Today's Schedule" : "Daily Timeline"}
            </h4>
            <p className="text-sm font-bold text-textPrimary mt-0.5">
              {format(selectedDate, "EEE, MMM d")}
            </p>
          </div>

          <span
            className={cn(
              "rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-tight",
              selectedDayItems.length > 0
                ? "bg-today-band text-link"
                : "bg-button-secondary text-textSecondary"
            )}
          >
            {selectedDayItems.length}{" "}
            {selectedDayItems.length === 1 ? "deadline" : "deadlines"}
          </span>
        </div>

        {/* Dynamic Timeline Content with Smooth Fade-and-Slide SVG Micro-Interaction */}
        <div key={selectedDate.toISOString()} className="animate-timeline-enter">
          {selectedDayItems.length > 0 ? (
            <div className="space-y-3">
              {selectedDayItems.map((item) => {
                const isIM =
                  item.courseCode === "IM201" ||
                  item.courseName.toLowerCase().includes("information") ||
                  item.courseName.toLowerCase().includes("info");
                const isDSA =
                  item.courseCode === "DSA301" ||
                  item.courseName.toLowerCase().includes("data structure") ||
                  item.courseName.toLowerCase().includes("dsa");
                const isPM =
                  item.courseCode === "PM101" ||
                  item.courseName.toLowerCase().includes("project management") ||
                  item.courseName.toLowerCase().includes("project");
                const isOOP =
                  item.courseCode === "OOP201" ||
                  item.courseName.toLowerCase().includes("object oriented") ||
                  item.courseName.toLowerCase().includes("oop");

                const code = isIM
                  ? "Info Mgmt"
                  : isDSA
                  ? "DSA"
                  : isPM
                  ? "Proj Mgmt"
                  : isOOP
                  ? "OOP"
                  : item.courseCode;

                // Course identity comes from unified color resolution (ADR-004 §4).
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

                const dueTimeStr = item.dueAt ? academicDate(item.dueAt,{hour:"numeric",minute:"2-digit"}) : "End of day";

                return (
                  <div key={item.id} className="relative flex items-start gap-2.5 group">
                    {/* Left: Time Stamp */}
                    <div className="flex flex-col items-end pt-1 shrink-0 w-13 text-right">
                      <span className="text-[11px] font-bold text-textSecondary tabular-nums leading-none">
                        {dueTimeStr}
                      </span>
                      <span className="text-[9px] font-semibold text-faint uppercase mt-0.5">
                        Due
                      </span>
                    </div>

                    {/* Timeline Vertical Track & Node */}
                    <div className="flex flex-col items-center self-stretch shrink-0 pt-1.5">
                      <div
                        style={{ backgroundColor: visuals.dotHex }}
                        className="h-2 w-2 rounded-full border border-surface ring-1.5 ring-divider-dash/80 shrink-0"
                      />
                      <div className="w-px grow bg-pressed/70 mt-1" />
                    </div>

                    {/* Right: Solid Pastel Task Card with Diffused Drop Shadow (No Outlines) */}
                    <Link
                      href={`/work/${item.id}`}
                      className="flex-1 rounded-xl p-3 shadow-md shadow-slate-200/60 dark:shadow-black/40 hover:shadow-lg transition-all hover:scale-[1.01] block group/card min-w-0 border-none bg-[var(--f-bg)] hover:opacity-95"
                      style={{
                        ["--f-bg" as string]: visuals.cardBgHex,
                        ["--f-title" as string]: visuals.titleHex,
                        ["--f-copy" as string]: visuals.copyHex,
                        ["--f-ink" as string]: visuals.textHex,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        {/* Course Pill with Custom Solid Pastel SVG Folder Icon */}
                        <span
                          style={{
                            backgroundColor: visuals.badgeBgHex,
                            color: visuals.badgeTextHex,
                            borderColor: visuals.badgeBorderHex,
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                        >
                          <SoftFolderIcon
                            className="h-3 w-3 shrink-0"
                          />
                          <span>{code}</span>
                        </span>

                        {/* Solid White Micro-Container Logo (No Gray Outline) */}
                        <SourceBrandBadge
                          source={item.source}
                          size="sm"
                          className="w-7 h-7 rounded-md bg-surface shadow-2xs p-1 shrink-0 border-none"
                        />
                      </div>

                      <h5 className="font-bold text-xs text-[var(--f-title)] group-hover/card:text-[var(--f-ink)] transition-colors line-clamp-2 leading-snug">
                        {item.title}
                      </h5>

                      <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--f-copy)]">
                        <span className="truncate">
                          {item.source === "personal" ? "Personal Task" : sourceLabel(item.source)}
                        </span>
                        <span className="inline-flex items-center gap-0.5 font-bold text-[var(--f-ink)] group-hover/card:translate-x-0.5 transition-transform shrink-0">
                          <span>View</span>
                          <SoftArrowRightIcon className="h-2.5 w-2.5" />
                        </span>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Empty State for Selected Date */
            <div className="flex flex-col items-center justify-center text-center p-5 rounded-xl border border-dashed border-border/90 bg-canvas/50 space-y-2.5">
              <div className="rounded-full bg-button-secondary p-2 text-textTertiary">
                <SoftCalendarIcon className="h-4 w-4" />
              </div>
              <div className="space-y-0.5">
                <p className="text-xs font-bold text-textPrimary">
                  No deadlines for this day
                </p>
                <p className="text-[11px] text-muted max-w-[200px] leading-relaxed">
                  Nothing scheduled for {format(selectedDate, "MMMM d, yyyy")}.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTaskSheetOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-surface px-2.5 py-1 text-[11px] font-semibold text-textSecondary hover:bg-canvas hover:text-textPrimary shadow-2xs transition-colors cursor-pointer"
              >
                <SoftPlusIcon className="h-3 w-3 text-textSecondary" />
                <span>Add personal task</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
