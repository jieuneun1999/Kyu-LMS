"use client";
import { calendarDay, manilaDay } from "@/features/academic-items/schedule";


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
            className="flex h-7 w-7 items-center justify-center rounded-lg text-link hover:text-primary-hover hover:bg-today-band/70 transition-all cursor-pointer"
          >
            <SoftChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleNextMonth}
            aria-label="Next month"
            className="flex h-7 w-7 items-center justify-center rounded-lg text-link hover:text-primary-hover hover:bg-today-band/70 transition-all cursor-pointer"
          >
            <SoftChevronRightIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Day of Week Headers (MON - SUN, perfectly center-aligned above date columns) */}
      <div className="grid grid-cols-7 gap-2 sm:gap-2.5 text-center text-[10px] sm:text-[11px] font-semibold text-textTertiary tracking-wider mt-5 mb-2">
        {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((initial) => (
          <div key={initial} className="py-1 text-center">
            {initial}
          </div>
        ))}
      </div>

      {/* Seamless Day Cells Grid with Uniform Soft Spacing & Solid-Fill Active/Hover States */}
      <div className="grid grid-cols-7 gap-2 sm:gap-2.5 w-full place-items-center">
        {calendarDays.map((day) => {
          const isSelected = isSameDay(day, selectedDate);
          const isToday = isSameDay(day, todayDate);
          const isCurrentMonth = isSameMonth(day, currentMonth);
          const dayItems = items.filter(
            (item) => item.dueAt && manilaDay(item.dueAt) === calendarDay(day)
          );
          const hasDeadlines = dayItems.length > 0;

          // Days outside current month are blank/empty slots
          if (!isCurrentMonth) {
            return (
              <div
                key={day.toISOString()}
                className="h-8 w-8 sm:h-9 sm:w-9"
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
                "group relative flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full text-xs sm:text-sm transition-all duration-150 cursor-pointer select-none",
                isSelected
                  ? "bg-primary text-primary-text font-bold shadow-md shadow-spot/20 active:scale-95"
                  : isToday
                  ? "bg-today-band/80 text-link font-bold hover:bg-button-secondary rounded-full"
                  : "text-textSecondary font-medium hover:bg-button-secondary hover:text-textPrimary rounded-full"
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
                    isSelected ? "bg-surface" : "bg-primary"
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
