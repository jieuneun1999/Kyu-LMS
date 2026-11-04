"use client";

import { useMemo } from "react";
import {
  formatDistanceToNow,
  isToday,
  isTomorrow,
  isYesterday,
  isPast,
  differenceInHours,
  format,
} from "date-fns";

export function useRelativeDate(date: Date | undefined, referenceDate?: Date) {
  return useMemo(() => {
    if (!date) return { label: "No date", isUrgent: false, isOverdue: false };

    const now = referenceDate ?? new Date();
    const overdue = isPast(date) && !isToday(date);
    const hoursUntil = differenceInHours(date, now);
    const urgent = hoursUntil >= 0 && hoursUntil <= 24;

    let label: string;
    if (isToday(date)) {
      label = `Due today, ${format(date, "h:mm a")}`;
    } else if (isTomorrow(date)) {
      label = "Due tomorrow";
    } else if (isYesterday(date)) {
      label = "Due yesterday";
    } else if (overdue) {
      label = `Overdue · ${format(date, "MMM d")}`;
    } else {
      label = format(date, "MMM d, yyyy");
    }

    return { label, isUrgent: urgent, isOverdue: overdue };
  }, [date, referenceDate]);
}

export function useTimeSince(date: Date | undefined) {
  return useMemo(() => {
    if (!date) return "Never";
    return formatDistanceToNow(date, { addSuffix: true });
  }, [date]);
}
