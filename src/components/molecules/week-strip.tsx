"use client";

import { cn } from "@/lib/utils";
import { format, addDays, isSameDay } from "date-fns";
import type { AcademicItem } from "@/features/academic-items/types";

interface WeekStripProps {
  items: AcademicItem[];
  referenceDate: Date;
  onDayClick?: (date: Date) => void;
  className?: string;
}

export function WeekStrip({
  items,
  referenceDate,
  onDayClick,
  className,
}: WeekStripProps) {
  const days = Array.from({ length: 7 }, (_, i) => addDays(referenceDate, i));

  return (
    <div className={cn("grid grid-cols-7 gap-1.5 rounded-lg border border-hairline bg-surface p-2", className)}>
      {days.map((day) => {
        const dayItems = items.filter(
          (item) => item.dueAt && isSameDay(item.dueAt, day)
        );
        const count = dayItems.length;
        const isToday = isSameDay(day, new Date());

        return (
          <button
            key={day.toISOString()}
            type="button"
            onClick={() => onDayClick?.(day)}
            className={cn(
              "flex flex-col items-center rounded-md px-1.5 py-2 text-center transition-colors hover:bg-canvas focus-visible:outline-hidden focus-visible:ring-1 focus-visible:ring-campus-blue",
              isToday && "bg-blue-subtle/70"
            )}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-faint">
              {format(day, "EEE")}
            </span>
            <span
              className={cn(
                "mt-0.5 text-sm tabular-nums",
                isToday ? "font-bold text-campus-blue" : "font-medium text-ink"
              )}
            >
              {format(day, "d")}
            </span>
            {/* Deadline density dots */}
            <div className="mt-1 flex h-2 items-center justify-center gap-0.5">
              {count > 0 &&
                Array.from({ length: Math.min(count, 3) }, (_, i) => (
                  <div
                    key={i}
                    className="h-1 w-1 rounded-full bg-campus-blue"
                  />
                ))}
            </div>
            <span className="text-[10px] text-faint tabular-nums">
              {count > 0 ? `${count} due` : "—"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
