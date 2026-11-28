"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from "date-fns";
import { PageContainer } from "@/components/layouts/page-container";
import { SoftDropdown, type DropdownOption } from "@/components/molecules/soft-dropdown";
import { TeacherAssignmentForm } from "@/components/organisms/teacher-assignment-card";
import { UniversalPagination } from "@/components/ui/UniversalPagination";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import {
  CalendarLeaf,
  SoftArrowRightIcon,
  SoftCalendarIcon,
  SoftChevronLeftIcon,
  SoftChevronRightIcon,
  SoftFolderIcon,
  SoftPlusIcon,
  SourceBrandBadge,
} from "@/components/atoms";
import { useStudentNow } from "@/components/auth/student-provider";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { academicDate, calendarDay, manilaCalendarDate, manilaDay } from "@/features/academic-items/schedule";
import { sourceLabel } from "@/features/academic-items/provider-label";
import { workspaceApi } from "@/features/personal-tasks/client";
import type { LectureListData } from "@/features/lectures/domain";
import type { ItemSource } from "@/features/academic-items/types";
import {
  managedClassrooms,
  manilaDayDiff,
  paginateSlice,
  teacherActivities,
} from "@/features/teaching/workspace-data";
import { cn } from "@/lib/utils";

interface CalendarEntry {
  id: string;
  kind: "deadline" | "lecture";
  title: string;
  date: Date;
  courseId: string;
  courseCode: string;
  courseName: string;
  source: ItemSource;
  href: string;
}

const monthOptions: DropdownOption[] = [
  { value: "0", label: "Jan" },
  { value: "1", label: "Feb" },
  { value: "2", label: "Mar" },
  { value: "3", label: "Apr" },
  { value: "4", label: "May" },
  { value: "5", label: "Jun" },
  { value: "6", label: "Jul" },
  { value: "7", label: "Aug" },
  { value: "8", label: "Sep" },
  { value: "9", label: "Oct" },
  { value: "10", label: "Nov" },
  { value: "11", label: "Dec" },
];

const yearOptions: DropdownOption[] = [
  { value: "2024", label: "2024" },
  { value: "2025", label: "2025" },
  { value: "2026", label: "2026" },
  { value: "2027", label: "2027" },
];

export function TeacherCalendarView() {
  const now = useStudentNow();
  const { ownerId, courses, items } = useAcademicStore();
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const [courseFilter, setCourseFilter] = useState("all");
  const [postOpen, setPostOpen] = useState(false);
  const [upcomingPage, setUpcomingPage] = useState(1);
  const [lecturesByCourse, setLecturesByCourse] = useState<Record<string, LectureListData["lectures"]>>({});

  const classes = managedClassrooms(courses);
  const activities = teacherActivities(items, courses);
  const postableClasses = classes.filter(
    (c) => c.classroomRole === "teacher" && !c.stale && !c.isDemo
  );

  const classKey = classes.map((c) => c.id).join(",");

  useEffect(() => {
    if (!ownerId || !classKey) return;
    let active = true;
    const ids = classKey.split(",").filter(Boolean);
    void Promise.all(
      ids.map(async (cid) => {
        try {
          const res = (await workspaceApi(ownerId, `/api/lectures/${cid}`)) as LectureListData;
          return [cid, res.lectures.filter((l) => l.status !== "cancelled")] as const;
        } catch {
          return [cid, []] as const;
        }
      })
    ).then((pairs) => {
      if (!active) return;
      setLecturesByCourse(Object.fromEntries(pairs));
    });
    return () => {
      active = false;
    };
  }, [ownerId, classKey]);

  const referenceToday = manilaCalendarDate(now);
  const [currentMonth, setCurrentMonth] = useState<Date>(
    () => new Date(referenceToday.getFullYear(), referenceToday.getMonth(), 1, 12)
  );
  const [selectedDate, setSelectedDate] = useState<Date>(referenceToday);

  const allEntries: CalendarEntry[] = [];
  for (const act of activities) {
    if (!act.dueAt) continue;
    allEntries.push({
      id: `act-${act.id}`,
      kind: "deadline",
      title: act.title,
      date: act.dueAt,
      courseId: act.courseId,
      courseCode: act.courseCode,
      courseName: act.courseName,
      source: act.source,
      href: `/teacher/classes/${act.courseId}/activities/${act.id}`,
    });
  }
  for (const cls of classes) {
    for (const lec of lecturesByCourse[cls.id] ?? []) {
      allEntries.push({
        id: `lec-${lec.id}`,
        kind: "lecture",
        title: lec.title,
        date: new Date(lec.starts_at),
        courseId: cls.id,
        courseCode: cls.code,
        courseName: cls.name,
        source: cls.source,
        href: `/teacher/classes/${cls.id}/lectures/${lec.id}`,
      });
    }
  }

  const scopedEntries =
    courseFilter === "all"
      ? allEntries
      : allEntries.filter((entry) => entry.courseId === courseFilter);

  // Month grid computed Monday-Sunday (matching student /work CompactCalendar schema)
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const monthPrefix = calendarDay(currentMonth).slice(0, 7);
  const monthEntries = scopedEntries.filter((e) => manilaDay(e.date).startsWith(monthPrefix));
  const deadlineCount = monthEntries.filter((e) => e.kind === "deadline").length;
  const lectureCount = monthEntries.filter((e) => e.kind === "lecture").length;

  const selectedDayKey = calendarDay(selectedDate);
  const selectedDayEntries = scopedEntries
    .filter((entry) => manilaDay(entry.date) === selectedDayKey)
    .sort((a, b) => a.date.getTime() - b.date.getTime());

  const isSelectedToday = isSameDay(selectedDate, referenceToday);

  const upcomingTodoEntries = [...scopedEntries]
    .filter((entry) => entry.kind === "deadline" && manilaDay(entry.date) >= manilaDay(now))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.title.localeCompare(b.title));
  const pagedUpcomingTodos = paginateSlice(upcomingTodoEntries, upcomingPage, 8);

  const courseOptions: DropdownOption[] = [
    { value: "all", label: "All classrooms" },
    ...classes.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` })),
  ];

  const handleJumpToDate = (target: Date) => {
    const manila = manilaCalendarDate(target);
    setSelectedDate(manila);
    setCurrentMonth(new Date(manila.getFullYear(), manila.getMonth(), 1, 12));
  };

  return (
    <PageContainer className="space-y-6 pb-12">
      {/* Page Header */}
      <div className="flex flex-col gap-3 border-b border-hairline pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">Calendar</h1>
          <p className="text-xs text-muted font-medium">
            Track assignment deadlines and scheduled lectures across your managed classrooms.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {classes.length > 0 && (
            <SoftDropdown
              label="Classroom"
              prefix="Class:"
              value={courseFilter}
              options={courseOptions}
              onChange={setCourseFilter}
            />
          )}
          {postableClasses.length > 0 && (
            <button
              type="button"
              onClick={() => setPostOpen(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors cursor-pointer"
            >
              <SoftPlusIcon className="h-3.5 w-3.5" />
              <span>New assignment</span>
            </button>
          )}
        </div>
      </div>

      {classes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-8">
          <KyuEmptyState pose="calendar" title="No managed classrooms synced yet">
            <p>
              Connect Google Classroom as a teacher in{" "}
              <Link href="/settings?tab=account-connections" className="font-semibold text-link hover:underline">
                Settings
              </Link>{" "}
              to populate your teaching schedule.
            </p>
          </KyuEmptyState>
        </div>
      ) : (
        /* Inverted Teacher Proportions: Larger Calendar (7-8 cols) + Sleeker Schedule List (5-4 cols) */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: Larger Interactive Calendar following Student /work schema */}
          <section
            aria-label="Teaching calendar"
            className="lg:col-span-7 xl:col-span-8 rounded-2xl border border-border/70 bg-surface p-4 sm:p-6 md:p-7 shadow-2xs select-none"
          >
            {/* Header Row: Month/Year dropdowns + Today jump + Chevrons */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 sm:gap-3">
                <SoftDropdown
                  label="Month"
                  value={currentMonth.getMonth().toString()}
                  options={monthOptions}
                  onChange={(val) => {
                    setCurrentMonth(new Date(currentMonth.getFullYear(), parseInt(val, 10), 1, 12));
                  }}
                  variant="ghost"
                  menuClassName="min-w-[110px]"
                />
                <SoftDropdown
                  label="Year"
                  value={currentMonth.getFullYear().toString()}
                  options={yearOptions}
                  onChange={(val) => {
                    setCurrentMonth(new Date(parseInt(val, 10), currentMonth.getMonth(), 1, 12));
                  }}
                  variant="ghost"
                  menuClassName="min-w-[95px]"
                />
                <span className="hidden sm:inline-flex items-center rounded-full bg-canvas border border-border/70 px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">
                  {deadlineCount} {deadlineCount === 1 ? "deadline" : "deadlines"} · {lectureCount}{" "}
                  {lectureCount === 1 ? "lecture" : "lectures"}
                </span>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                {!isSelectedToday && (
                  <button
                    type="button"
                    onClick={() => handleJumpToDate(now)}
                    className="rounded-lg border border-border/80 bg-canvas px-2.5 py-1 text-[11px] font-semibold text-link hover:bg-hover transition-colors cursor-pointer"
                  >
                    Today
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                  aria-label="Previous month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-link hover:text-primary-hover hover:bg-today-band/70 transition-all cursor-pointer"
                >
                  <SoftChevronLeftIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  aria-label="Next month"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-link hover:text-primary-hover hover:bg-today-band/70 transition-all cursor-pointer"
                >
                  <SoftChevronRightIcon className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Day of Week Headers (MON - SUN) */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-3 border-b border-border/60 pb-2 text-center text-[10px] sm:text-xs font-semibold text-textTertiary tracking-wider mt-6 mb-3">
              {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((dayName) => (
                <div key={dayName} className="py-1 text-center">
                  {dayName}
                </div>
              ))}
            </div>

            {/* Larger Interactive Day Cells Grid */}
            <div className="grid grid-cols-7 gap-1.5 sm:gap-3 w-full place-items-center">
              {calendarDays.map((day) => {
                const isSelected = isSameDay(day, selectedDate);
                const isToday = isSameDay(day, referenceToday);
                const isCurrentMonth = isSameMonth(day, currentMonth);
                const dayKey = calendarDay(day);
                const dayEvents = scopedEntries.filter((entry) => manilaDay(entry.date) === dayKey);
                const hasEvents = dayEvents.length > 0;

                if (!isCurrentMonth) {
                  return (
                    <div
                      key={day.toISOString()}
                      className="h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14"
                      aria-hidden="true"
                    />
                  );
                }

                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() => setSelectedDate(day)}
                    className={cn(
                      "group relative flex h-10 w-10 sm:h-12 sm:w-12 md:h-14 md:w-14 flex-col items-center justify-center rounded-2xl text-xs sm:text-sm md:text-base transition-all duration-150 cursor-pointer select-none",
                      isSelected
                        ? "bg-primary text-primary-text font-bold shadow-md shadow-spot/25 active:scale-95"
                        : isToday
                        ? "border border-primary/30 bg-today-band/85 text-link font-bold hover:bg-button-secondary"
                        : hasEvents
                        ? "border border-border/70 bg-canvas/75 text-textPrimary font-semibold hover:bg-button-secondary"
                        : "text-textSecondary font-medium hover:bg-button-secondary hover:text-textPrimary"
                    )}
                    title={`${format(day, "EEEE, MMMM d, yyyy")}${
                      hasEvents ? ` (${dayEvents.length} scheduled)` : ""
                    }`}
                  >
                    <span className="leading-none tabular-nums">{format(day, "d")}</span>
                    {hasEvents && (
                      <span className="mt-1 flex items-center gap-0.5" aria-hidden="true">
                        {dayEvents.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className={cn(
                              "h-1.5 w-1.5 rounded-full transition-colors",
                              isSelected
                                ? "bg-surface"
                                : ev.kind === "lecture"
                                ? "bg-course-2-dot"
                                : "bg-primary"
                            )}
                          />
                        ))}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Subtle Calendar Footer Legend */}
            <div className="mt-6 pt-4 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-[11px] text-textSecondary">
              <div className="flex flex-wrap items-center gap-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-primary" />
                  <span>Assignment due</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full bg-course-2-dot" />
                  <span>Scheduled lecture</span>
                </span>
              </div>
              <span className="font-mono text-[10px] text-textTertiary">Asia/Manila (UTC+8)</span>
            </div>
          </section>

          {/* RIGHT: Sleeker Daily Schedule & Timeline Panel */}
          <aside
            aria-label="Daily schedule"
            className="lg:col-span-5 xl:col-span-4 rounded-2xl border border-border/70 bg-surface p-5 shadow-2xs space-y-6 lg:sticky lg:top-6"
          >
            {/* Selected Day Header */}
            <div className="space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <CalendarLeaf
                    topLabel={format(selectedDate, "EEE").toUpperCase()}
                    dayLabel={format(selectedDate, "d")}
                    size="sm"
                    tone={isSelectedToday || selectedDayEntries.length > 0 ? "accent" : "neutral"}
                  />
                  <div className="min-w-0">
                    <h2 className="text-xs font-bold uppercase tracking-wider text-textTertiary">
                      {isSelectedToday ? "Today's Schedule" : "Daily Timeline"}
                    </h2>
                    <p className="text-sm font-bold text-textPrimary mt-0.5 truncate">
                      {format(selectedDate, "EEE, MMM d")}
                    </p>
                  </div>
                </div>

                <span
                  className={cn(
                    "rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-tight",
                    selectedDayEntries.length > 0
                      ? "bg-today-band text-link"
                      : "bg-button-secondary text-textSecondary"
                  )}
                >
                  {selectedDayEntries.length}{" "}
                  {selectedDayEntries.length === 1 ? "event" : "events"}
                </span>
              </div>

              {/* Dynamic Selected-Day Timeline Cards matching /work WorkSidebarSchedule */}
              <div key={selectedDate.toISOString()} className="animate-timeline-enter">
                {selectedDayEntries.length > 0 ? (
                  <div className="space-y-3">
                    {selectedDayEntries.map((entry) => {
                      const visuals = resolveCourseVisuals({
                        course: {
                          id: entry.courseId,
                          code: entry.courseCode,
                          name: entry.courseName,
                        },
                        courseColors,
                        customCourseColors,
                        workspaceTheme,
                        workspaceFrame,
                        isDark,
                      });
                      const timeStr = academicDate(entry.date, { hour: "numeric", minute: "2-digit" });

                      return (
                        <div key={entry.id} className="relative flex items-start gap-2.5 group">
                          {/* Left Timestamp */}
                          <div className="flex flex-col items-end pt-1 shrink-0 w-13 text-right">
                            <span className="text-[11px] font-bold text-textSecondary tabular-nums leading-none">
                              {timeStr}
                            </span>
                            <span className="text-[9px] font-semibold text-faint uppercase mt-0.5">
                              {entry.kind === "lecture" ? "Meet" : "Due"}
                            </span>
                          </div>

                          {/* Vertical Timeline Track */}
                          <div className="flex flex-col items-center self-stretch shrink-0 pt-1.5">
                            <div
                              style={{ backgroundColor: visuals.dotHex }}
                              className="h-2 w-2 rounded-full border border-surface ring-1.5 ring-divider-dash/80 shrink-0"
                            />
                            <div className="w-px grow bg-pressed/70 mt-1" />
                          </div>

                          {/* Right Solid Pastel Card */}
                          <Link
                            href={entry.href}
                            className="flex-1 rounded-xl p-3 shadow-md shadow-slate-200/60 dark:shadow-black/40 hover:shadow-lg transition-all hover:scale-[1.01] block group/card min-w-0 border-none bg-[var(--f-bg)] hover:opacity-95"
                            style={{
                              ["--f-bg" as string]: visuals.cardBgHex,
                              ["--f-title" as string]: visuals.titleHex,
                              ["--f-copy" as string]: visuals.copyHex,
                              ["--f-ink" as string]: visuals.textHex,
                            }}
                          >
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                style={{
                                  backgroundColor: visuals.badgeBgHex,
                                  color: visuals.badgeTextHex,
                                  borderColor: visuals.badgeBorderHex,
                                }}
                                className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider"
                              >
                                <SoftFolderIcon className="h-3 w-3 shrink-0" />
                                <span>{entry.courseCode}</span>
                              </span>

                              <SourceBrandBadge
                                source={entry.source}
                                size="sm"
                                className="w-7 h-7 rounded-md bg-surface shadow-2xs p-1 shrink-0 border-none"
                              />
                            </div>

                            <h3 className="font-bold text-xs text-[var(--f-title)] group-hover/card:text-[var(--f-ink)] transition-colors line-clamp-2 leading-snug">
                              {entry.title}
                            </h3>

                            <div className="mt-2 flex items-center justify-between text-[10px] text-[var(--f-copy)]">
                              <span className="truncate">
                                {entry.kind === "lecture"
                                  ? "Scheduled lecture"
                                  : sourceLabel(entry.source, "Google Classroom")}
                              </span>
                              <span className="inline-flex items-center gap-0.5 font-bold text-[var(--f-ink)] group-hover/card:translate-x-0.5 transition-transform shrink-0">
                                <span>{entry.kind === "lecture" ? "Open" : "Review"}</span>
                                <SoftArrowRightIcon className="h-2.5 w-2.5" />
                              </span>
                            </div>
                          </Link>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center p-5 rounded-xl border border-dashed border-border/90 bg-canvas/50 space-y-2.5">
                    <div className="rounded-full bg-button-secondary p-2 text-textTertiary">
                      <SoftCalendarIcon className="h-4 w-4" />
                    </div>
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-textPrimary">No events for this day</p>
                      <p className="text-[11px] text-muted max-w-[210px] leading-relaxed">
                        Nothing scheduled for {format(selectedDate, "MMMM d, yyyy")}. Select a dotted date to inspect items.
                      </p>
                    </div>
                    {postableClasses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setPostOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-border/80 bg-surface px-2.5 py-1 text-[11px] font-semibold text-textSecondary hover:bg-canvas hover:text-textPrimary shadow-2xs transition-colors cursor-pointer"
                      >
                        <SoftPlusIcon className="h-3 w-3 text-textSecondary" />
                        <span>New assignment</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Paginated Upcoming To-dos Quick-Jump List (max 8 per page, priority order by earliest deadline) */}
            {pagedUpcomingTodos.totalItems > 0 && (
              <div className="pt-4 border-t border-dashed border-border space-y-2.5">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-textTertiary">
                  <span>Upcoming To-dos · {pagedUpcomingTodos.totalItems}</span>
                  <span>Earliest due first</span>
                </div>
                <div className="divide-y divide-border/60 rounded-xl border border-border/70 bg-canvas/35 overflow-hidden">
                  {pagedUpcomingTodos.items.map((entry, idx) => {
                    const visuals = resolveCourseVisuals({
                      course: {
                        id: entry.courseId,
                        code: entry.courseCode,
                        name: entry.courseName,
                      },
                      courseColors,
                      customCourseColors,
                      workspaceTheme,
                      workspaceFrame,
                      isDark,
                    });
                    const isSelectedEntry = calendarDay(entry.date) === selectedDayKey;
                    const rank = (pagedUpcomingTodos.page - 1) * pagedUpcomingTodos.pageSize + idx + 1;
                    const daysAway = manilaDayDiff(entry.date, now);
                    const urgencyLabel =
                      daysAway === 0
                        ? "Today"
                        : daysAway === 1
                        ? "Tomorrow"
                        : daysAway <= 3
                        ? `In ${daysAway}d`
                        : null;
                    return (
                      <button
                        key={`jump-${entry.id}`}
                        type="button"
                        onClick={() => handleJumpToDate(entry.date)}
                        className={cn(
                          "group w-full flex items-center justify-between gap-2.5 px-3 py-2.5 text-left transition-colors cursor-pointer",
                          isSelectedEntry
                            ? "bg-today-band/85"
                            : "bg-surface hover:bg-canvas/80"
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            aria-hidden="true"
                            style={{ backgroundColor: visuals.dotHex }}
                            className="h-6 w-1 rounded-full shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className={cn(
                                  "shrink-0 text-[10px] font-mono font-bold tabular-nums",
                                  rank === 1 ? "text-primary" : "text-textTertiary"
                                )}
                              >
                                #{rank}
                              </span>
                              <p
                                className={cn(
                                  "truncate text-xs leading-snug",
                                  isSelectedEntry
                                    ? "font-bold text-link"
                                    : "font-semibold text-textPrimary group-hover:text-link"
                                )}
                              >
                                {entry.title}
                              </p>
                            </div>
                            <div className="mt-0.5 flex items-center gap-1.5 min-w-0">
                              <span
                                style={{
                                  backgroundColor: visuals.badgeBgHex,
                                  color: visuals.badgeTextHex,
                                  borderColor: visuals.badgeBorderHex,
                                }}
                                className="inline-flex items-center rounded border px-1.5 py-px text-[9px] font-bold uppercase tracking-wider shrink-0"
                              >
                                {entry.courseCode}
                              </span>
                              {urgencyLabel && (
                                <span
                                  className={cn(
                                    "inline-flex items-center rounded px-1.5 py-px text-[9px] font-bold uppercase tracking-wide shrink-0",
                                    daysAway <= 1
                                      ? "bg-warning-bg text-warning border border-warning-border"
                                      : "bg-today-band text-link"
                                  )}
                                >
                                  {urgencyLabel}
                                </span>
                              )}
                              <span className="truncate text-[10px] text-textTertiary">
                                {academicDate(entry.date, { weekday: "short", hour: "numeric", minute: "2-digit" })}
                              </span>
                            </div>
                          </div>
                        </div>

                        <CalendarLeaf
                          topLabel={academicDate(entry.date, { month: "short" })}
                          dayLabel={academicDate(entry.date, { day: "numeric" })}
                          size="xs"
                          tone={isSelectedEntry ? "accent" : "neutral"}
                        />
                      </button>
                    );
                  })}
                </div>
                {pagedUpcomingTodos.totalPages > 1 && (
                  <UniversalPagination
                    variant="compact"
                    currentPage={pagedUpcomingTodos.page}
                    totalPages={pagedUpcomingTodos.totalPages}
                    totalItems={pagedUpcomingTodos.totalItems}
                    itemsPerPage={pagedUpcomingTodos.pageSize}
                    onPageChange={setUpcomingPage}
                    className="pt-1"
                  />
                )}
              </div>
            )}
          </aside>
        </div>
      )}

      {postOpen && postableClasses.length > 0 && (
        <TeacherAssignmentForm courses={postableClasses} onClose={() => setPostOpen(false)} />
      )}
    </PageContainer>
  );
}
