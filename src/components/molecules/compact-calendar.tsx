"use client";

import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  addMonths,
  subMonths,
} from "date-fns";
import {
  SoftChevronLeftIcon,
  SoftChevronRightIcon,
} from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "./soft-dropdown";
import { cn } from "@/lib/utils";
import type { AcademicItem } from "@/features/academic-items/types";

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

export interface CompactCalendarProps {
  currentMonth: Date;
  onMonthChange: (date: Date) => void;
  selectedDate: Date;
  onSelectDate: (date: Date) => void;
  todayDate?: Date;
  items?: AcademicItem[];
  className?: string;
}

export function CompactCalendar({
  currentMonth,
  onMonthChange,
  selectedDate,
  onSelectDate,
  todayDate = new Date(2026, 9, 24),
  items = [],
  className,
}: CompactCalendarProps) {
  // Compute all calendar days for the active month grid (Monday start matching reference)
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const calendarStart = startOfWeek(monthStart, { weekStartsOn: 1 });
  const calendarEnd = endOfWeek(monthEnd, { weekStartsOn: 1 });
  const calendarDays = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  const handlePrevMonth = () => onMonthChange(subMonths(currentMonth, 1));
  const handleNextMonth = () => onMonthChange(addMonths(currentMonth, 1));

  return (
    <div className={cn("w-full select-none", className)}>
      {/* Month & Year Navigation Header with Blue Chevrons */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 sm:gap-2.5">
          <SoftDropdown
            label="Month"
            value={currentMonth.getMonth().toString()}
            options={monthOptions}
            onChange={(val) => {
              onMonthChange(new Date(currentMonth.getFullYear(), parseInt(val), 1));
            }}
            variant="ghost"
            menuClassName="min-w-[110px]"
          />
          <SoftDropdown
            label="Year"
            value={currentMonth.getFullYear().toString()}
            options={yearOptions}
            onChange={(val) => {
              onMonthChange(new Date(parseInt(val), currentMonth.getMonth(), 1));
            }}
            variant="ghost"
            menuClassName="min-w-[95px]"
          />
        </div>

        {/* Chevron Navigation Controls */}
        <div className="flex items-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={handlePrevMonth}
            aria-label="Previous month"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2563EB] hover:text-[#1E40AF] hover:bg-blue-50/70 transition-all cursor-pointer"
          >
            <SoftChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2563EB] hover:text-[#1E40AF] hover:bg-blue-50/70 transition-all cursor-pointer"
          >
            <SoftChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Day of Week Headers (Mon - Sun matching reference) */}
      <div className="grid grid-cols-7 text-center text-[10px] sm:text-[11px] font-semibold text-slate-400 tracking-wider mt-5 mb-2.5">
        {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((initial) => (
          <div key={initial} className="py-1">
            {initial}
          </div>
        ))}
      </div>

      {/* Day Cells Grid with Generous Row Spacing & Soft Squircle Highlights */}
      <div className="grid grid-cols-7 gap-y-2.5 sm:gap-y-3.5 gap-x-1 sm:gap-x-1.5 w-full">
        {calendarDays.map((day) => {
          const isSelected = isSameDay(day, selectedDate);
          const isToday = isSameDay(day, todayDate);
          const isCurrentMonth = isSameMonth(day, currentMonth);
          const dayItems = items.filter(
            (item) => item.dueAt && isSameDay(item.dueAt, day)
          );
          const hasDeadlines = dayItems.length > 0;

          // Days outside current month are blank/empty slots
          if (!isCurrentMonth) {
            return (
              <div
                key={day.toISOString()}
                className="w-9 h-9 sm:w-10 sm:h-10 mx-auto"
                aria-hidden="true"
              />
            );
          }

          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => onSelectDate(day)}
              className={cn(
                "group relative flex w-9 h-9 sm:w-10 sm:h-10 mx-auto flex-col items-center justify-center rounded-xl sm:rounded-2xl text-[13px] sm:text-[14px] transition-all duration-150 cursor-pointer select-none",
                isSelected
                  ? "bg-[#F0F4FF] text-[#2563EB] font-semibold shadow-2xs"
                  : isToday
                  ? "text-[#2563EB] font-bold hover:bg-slate-100/70"
                  : "text-slate-700 font-normal sm:font-medium hover:bg-slate-100/70 hover:text-slate-900"
              )}
              title={`${format(day, "EEEE, MMMM d, yyyy")}${
                hasDeadlines ? ` (${dayItems.length} deadline${dayItems.length > 1 ? "s" : ""})` : ""
              }`}
            >
              <span className="leading-none">{format(day, "d")}</span>
              {hasDeadlines && (
                <span
                  className={cn(
                    "absolute bottom-1 h-1 w-1 rounded-full transition-colors",
                    isSelected ? "bg-[#2563EB]" : "bg-[#2563EB]/80 group-hover:bg-[#2563EB]"
                  )}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
