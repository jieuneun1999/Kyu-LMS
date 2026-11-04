import {
  isAfter,
  isBefore,
  addDays,
  addHours,
  startOfDay,
  formatISO,
} from "date-fns";

import type { AcademicItem } from "./types";

export function getUpcomingItems(
  items: AcademicItem[],
  referenceDate: Date = new Date(),
): AcademicItem[] {
  return items
    .filter((item) => item.dueAt && isAfter(item.dueAt, referenceDate))
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
}

export function getItemsForWeek(
  items: AcademicItem[],
  referenceDate: Date = new Date(),
): Map<string, AcademicItem[]> {
  const windowStart = startOfDay(referenceDate);
  const windowEnd = addDays(windowStart, 7);

  const result = new Map<string, AcademicItem[]>();

  for (const item of items) {
    if (!item.dueAt) continue;
    if (isBefore(item.dueAt, windowStart) || !isBefore(item.dueAt, windowEnd))
      continue;

    const dayKey = formatISO(startOfDay(item.dueAt), {
      representation: "date",
    });
    const existing = result.get(dayKey) ?? [];
    existing.push(item);
    result.set(dayKey, existing);
  }

  return result;
}

export function isOverdue(
  item: AcademicItem,
  referenceDate: Date = new Date(),
): boolean {
  if (!item.dueAt) return false;
  return isBefore(item.dueAt, referenceDate);
}

export function isDueSoon(
  item: AcademicItem,
  referenceDate: Date = new Date(),
  hoursThreshold: number = 24,
): boolean {
  if (!item.dueAt) return false;
  const threshold = addHours(referenceDate, hoursThreshold);
  return isAfter(item.dueAt, referenceDate) && isBefore(item.dueAt, threshold);
}
