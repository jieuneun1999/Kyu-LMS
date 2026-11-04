"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SoftArrowRightIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import type { AcademicItem } from "@/features/academic-items/types";
import { getPastelScheme } from "@/lib/course-pastels";

interface ThisWeekSectionProps {
  items: AcademicItem[];
  className?: string;
}

interface CalendarDay {
  dayName: string;
  dayNumber: number;
  dateKey: string;
  isToday: boolean;
  items: AcademicItem[];
}

export function ThisWeekSection({ items, className }: ThisWeekSectionProps) {
  const router = useRouter();
  const setViewMode = useAcademicStore((s) => s.setViewMode);
  const courseColors = useThemeStore((s) => s.courseColors);

  // The 7 days in the reference dataset: Saturday Oct 24 to Friday Oct 30, 2026
  const weekDays: CalendarDay[] = [
    {
      dayName: "Sat",
      dayNumber: 24,
      dateKey: "2026-10-24",
      isToday: true,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-24")),
    },
    {
      dayName: "Sun",
      dayNumber: 25,
      dateKey: "2026-10-25",
      isToday: false,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-25")),
    },
    {
      dayName: "Mon",
      dayNumber: 26,
      dateKey: "2026-10-26",
      isToday: false,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-26")),
    },
    {
      dayName: "Tue",
      dayNumber: 27,
      dateKey: "2026-10-27",
      isToday: false,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-27")),
    },
    {
      dayName: "Wed",
      dayNumber: 28,
      dateKey: "2026-10-28",
      isToday: false,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-28")),
    },
    {
      dayName: "Thu",
      dayNumber: 29,
      dateKey: "2026-10-29",
      isToday: false,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-29")),
    },
    {
      dayName: "Fri",
      dayNumber: 30,
      dateKey: "2026-10-30",
      isToday: false,
      items: items.filter((i) => i.dueAt && i.dueAt.toISOString().startsWith("2026-10-30")),
    },
  ];

  // Weekly progress calculation
  const thisWeekItems = weekDays.flatMap((d) => d.items);
  const totalCount = thisWeekItems.length || 3;
  const doneCount = thisWeekItems.filter((i) => i.personalProgress === "done").length;
  const progressRatio = totalCount > 0 ? doneCount / totalCount : 0;
  const progressPercent = Math.round(progressRatio * 100);

  // SVG Circular progress dimensions & smooth stroke animation
  const radius = 42;
  const circumference = 2 * Math.PI * radius; // ~263.89
  const targetOffset = circumference - progressRatio * circumference;

  const [strokeOffset, setStrokeOffset] = useState(circumference);

  useEffect(() => {
    // Animate stroke draw-in on load
    const timer = setTimeout(() => {
      setStrokeOffset(targetOffset);
    }, 120);
    return () => clearTimeout(timer);
  }, [targetOffset]);

  const handleOpenCalendar = () => {
    setViewMode("calendar");
    router.push("/work");
  };

  return (
    <section className={className}>
      {/* Section Header */}
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">
            This Week
          </h2>
          <p className="text-xs text-muted font-medium">Oct 24 – 30 · {totalCount} deadlines</p>
        </div>

        <button
          type="button"
          onClick={handleOpenCalendar}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#265dad] hover:underline shrink-0 cursor-pointer"
        >
          <span>Open calendar</span>
          <SoftArrowRightIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Master Container Card: Unified Split Layout */}
      <div className="w-full rounded-2xl bg-white p-5 sm:p-6 border border-gray-100 shadow-sm">
        <div className="flex flex-col xl:flex-row items-stretch gap-6 w-full min-h-[190px] sm:min-h-[210px]">
          {/* Left: 7-Day Calendar Grid (Taking ~70-75% width on desktop & filling full height) */}
          <div className="flex-1 min-w-0 w-full xl:w-3/4 flex flex-col justify-stretch self-stretch min-h-[190px] sm:min-h-[210px]">
            <div className="overflow-x-auto pb-1 -mb-1 flex-1 flex flex-col justify-stretch min-h-[190px] sm:min-h-[210px]">
              <div className="grid grid-cols-7 grid-rows-1 gap-3 min-w-[580px] sm:min-w-[620px] xl:min-w-0 w-full flex-1 min-h-[190px] sm:min-h-[210px] items-stretch transition-all duration-300 ease-in-out">
                {weekDays.map((day) => {
                  return (
                    <div
                      key={day.dateKey}
                      onClick={handleOpenCalendar}
                      className={cn(
                        "group relative flex flex-col justify-between h-full min-h-[190px] sm:min-h-[210px] w-full min-w-0 cursor-pointer rounded-xl sm:rounded-2xl p-3.5 sm:p-4 transition-all duration-200",
                        day.isToday
                          ? "bg-[#265dad] text-white shadow-md shadow-[#265dad]/20"
                          : "bg-gray-50/50 border border-gray-100 hover:bg-gray-100/70 hover:border-gray-200/80 text-gray-900 shadow-2xs hover:shadow-xs"
                      )}
                    >
                      {/* Day Header: Refined Day Name & High-Contrast Tabular Number */}
                      <div className="flex items-baseline justify-between shrink-0">
                        <span
                          className={cn(
                            "text-[11px] font-normal leading-none",
                            day.isToday ? "text-white/80" : "text-gray-500"
                          )}
                        >
                          {day.dayName}
                        </span>
                        <span
                          className={cn(
                            "text-sm sm:text-base font-black tabular-nums tracking-tight leading-none",
                            day.isToday ? "text-white" : "text-gray-900"
                          )}
                        >
                          {day.dayNumber}
                        </span>
                      </div>

                      {/* Bottom Area: Dynamic Multi-Task Stack Anchored to Bottom */}
                      <div className="mt-auto flex flex-col justify-end w-full space-y-2 pt-2">
                        {day.items.length > 0 ? (
                          day.items.map((item) => {
                            const isIM =
                              item.courseCode === "IM201" ||
                              item.courseName.toLowerCase().includes("information");
                            const code = isIM ? "Info Mgmt" : item.courseCode === "DSA301" ? "DSA" : item.courseCode;
                            const colorKey = courseColors[item.courseId] || "campus-blue";
                            const pastel = getPastelScheme(colorKey);

                            return (
                              <Link
                                key={item.id}
                                href={`/work/${item.id}`}
                                onClick={(e) => e.stopPropagation()}
                                style={{
                                  backgroundColor: pastel.cardBgHex,
                                  borderColor: `${pastel.borderHex}CC`,
                                }}
                                className="block w-full rounded-lg border p-2 text-left transition-transform hover:scale-[1.02] shadow-2xs"
                                title={item.title}
                              >
                                <div
                                  style={{ color: pastel.textHex }}
                                  className="text-[9px] font-bold uppercase tracking-wider leading-tight"
                                >
                                  {code}
                                </div>
                                <div className="mt-1 text-[10px] font-normal leading-snug text-gray-700 line-clamp-2">
                                  {item.title}
                                </div>
                              </Link>
                            );
                          })
                        ) : day.isToday ? (
                          <div className="py-1 text-center text-[10px] font-medium text-white/85">
                            Today · 0 due
                          </div>
                        ) : (
                          <div className="py-1 text-center text-[10px] font-normal text-gray-400">
                            No deadlines
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Strict Vertical Divider Line (Desktop) / Horizontal Divider Line (Mobile) */}
          <div className="hidden xl:block w-px bg-gray-100 self-stretch my-0.5 shrink-0 min-h-[190px] sm:min-h-[210px]" />
          <div className="block xl:hidden h-px w-full bg-gray-100 shrink-0" />

          {/* Right: Bespoke Circular Progress Bar Widget (~25-30% width on desktop) */}
          <div className="w-full xl:w-1/4 shrink-0 flex flex-col items-center justify-center text-center self-stretch h-full min-h-[190px] sm:min-h-[210px] py-1">
            <div className="flex items-center justify-between w-full max-w-[200px] mb-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Weekly Momentum
              </span>
              <span className="text-[10px] font-bold text-[#265dad] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200/60">
                {progressPercent}%
              </span>
            </div>

            {/* Bespoke SVG Animated Circular Progress Ring */}
            <div className="relative flex items-center justify-center my-1.5">
              <svg
                viewBox="0 0 110 110"
                className="h-26 w-26 sm:h-28 sm:w-28 -rotate-90 transform"
                aria-label={`Weekly progress: ${doneCount} of ${totalCount} completed`}
                role="progressbar"
                aria-valuenow={progressPercent}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                {/* Soft Track Circle (#EFF6FF) */}
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#EFF6FF"
                  strokeWidth="8.5"
                />
                {/* Smooth Active Stroke (#265dad) Animated on Load */}
                <circle
                  cx="55"
                  cy="55"
                  r={radius}
                  fill="none"
                  stroke="#265dad"
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeOffset}
                  style={{
                    transition: "stroke-dashoffset 1s cubic-bezier(0.16, 1, 0.3, 1)",
                  }}
                />
              </svg>

              {/* Fractional Text Centered Inside Ring */}
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pointer-events-none">
                <span className="text-base sm:text-lg font-black tracking-tight text-gray-900 leading-none">
                  {doneCount} / {totalCount}
                </span>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider mt-1">
                  Done
                </span>
              </div>
            </div>

            <div className="mt-1 text-center max-w-[200px]">
              <p className="text-xs font-semibold text-slate-700">
                {doneCount === 0
                  ? `${totalCount} deadlines scheduled`
                  : doneCount >= totalCount
                  ? "All deadlines complete! 🎉"
                  : `${totalCount - doneCount} deadline${totalCount - doneCount === 1 ? "" : "s"} remaining`}
              </p>
              <p className="text-[10px] text-faint mt-0.5">
                Academic week Oct 24 – 30
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
