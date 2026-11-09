"use client";

import Link from "next/link";
import { SoftCalendarIcon, SoftCheckCircleIcon, SoftFolderIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { getPastelScheme } from "@/lib/course-pastels";
import type { AcademicItem, PersonalProgress } from "@/features/academic-items/types";
import { format, formatDistanceToNow, isPast } from "date-fns";

interface NextUpCardProps {
  item: AcademicItem;
  className?: string;
}

export function NextUpCard({ item, className }: NextUpCardProps) {
  const updatePersonalProgress = useAcademicStore((s) => s.updatePersonalProgress);
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);

  const colorKey = courseColors[item.courseId] || "campus-blue";
  const pastel = getPastelScheme(colorKey);
  const storeCustom =
    customCourseColors[item.courseId] ||
    customCourseColors[item.courseCode] ||
    (item.courseCode?.includes("IM") ? customCourseColors["course-im201"] : undefined);

  const handleCycleStatus = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextStatus: Record<PersonalProgress, PersonalProgress> = {
      todo: "done",
      done: "todo",
    };
    updatePersonalProgress(item.id, nextStatus[item.personalProgress]);
  };

  const getRelativeText = (date?: Date) => {
    if (!date) return "";
    // Reference date: Saturday, Oct 24, 2026
    const refDate = new Date("2026-10-24T00:00:00+08:00").getTime();
    const diffDays = Math.round((date.getTime() - refDate) / (1000 * 60 * 60 * 24));
    if (diffDays > 0) return `in ${diffDays} days`;
    if (diffDays === 0) return "due today";
    const isOverdue = isPast(date);
    if (isOverdue) return "overdue";
    return formatDistanceToNow(date, { addSuffix: true }).replace("about ", "");
  };

  return (
    <div className={cn("group relative block transition-all duration-200 hover:-translate-y-0.5", className)}>
      {/* Clean Standard Rounded Rectangle Card Body: bg-surface with soft shadow-sm */}
      <div
        className="flex min-h-[185px] flex-col justify-between rounded-2xl border border-border bg-surface p-5 shadow-sm transition-all hover:shadow-md"
      >
        <div>
          {/* Top Row: Circular Checkbox/State (Left) & Status Badge Pill (Right) */}
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleCycleStatus}
              className="flex items-center justify-center p-0.5 cursor-pointer text-textTertiary hover:text-textPrimary transition-colors"
              title="Click to toggle personal status: To do <-> Done"
            >
              {item.personalProgress === "done" ? (
                <div className="flex h-5 w-5 items-center justify-center rounded-full bg-done text-surface shadow-2xs">
                  <SoftCheckCircleIcon className="h-4.5 w-4.5" />
                </div>
              ) : (
                <div className="h-5 w-5 rounded-full border-2 border-border hover:border-textTertiary transition-colors" />
              )}
            </button>

            {/* Interactive Status Badge Pill Aligned Top Right */}
            <button
              type="button"
              onClick={handleCycleStatus}
              className={cn(
                "inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                item.personalProgress === "done"
                  ? "bg-done-bg text-done-text border border-done-border"
                  : "text-textTertiary hover:text-textPrimary"
              )}
              title="Click to toggle personal status: To do <-> Done"
            >
              {item.personalProgress === "done" ? <span>Done</span> : <span>To do</span>}
            </button>
          </div>

          {/* Task Title & Source Description */}
          <div className="mt-3.5">
            <Link href={`/work/${item.id}`} className="block group/link">
              <h3 className="text-base font-bold tracking-tight text-textPrimary transition-colors group-hover/link:text-link leading-snug">
                {item.title}
              </h3>
              <div className="mt-2 flex items-center gap-2">
                <span
                  style={{
                    ["--custom-front" as string]: storeCustom?.layer1,
                    ["--custom-back" as string]: storeCustom?.layer2,
                    ["--custom-text" as string]: storeCustom?.layer3,
                    ["--default-bg" as string]: pastel.cardBgHex,
                    ["--default-border" as string]: pastel.borderHex,
                    ["--default-text" as string]: pastel.textHex,
                  }}
                  className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono font-bold transition-colors bg-[var(--custom-front,var(--default-bg))] border-[var(--custom-back,var(--default-border))] text-[var(--custom-text,var(--default-text))]"
                >
                  <SoftFolderIcon className="h-3 w-3" />
                  {item.courseCode}
                </span>
                <span className="text-xs font-semibold text-textSecondary truncate">
                  {item.courseName}
                </span>
              </div>
              <p className="mt-1 text-[11px] text-textTertiary font-medium">
                {item.source === "google_classroom"
                  ? "Google Classroom"
                  : "Microsoft Teams"}{" "}
                · Demo source
              </p>
            </Link>
          </div>
        </div>

        {/* Card Footer: Due Date with Calendar Icon + Relative time */}
        <div className="mt-5 flex items-center justify-between border-t border-border pt-3 text-xs">
          <div className="flex items-center gap-1.5 text-textSecondary font-medium">
            <SoftCalendarIcon className="h-3.5 w-3.5 text-textTertiary" />
            <span>{item.dueAt ? `Due ${format(item.dueAt, "EEE, MMM d")}` : "No due date"}</span>
          </div>
          <span className="text-textTertiary text-xs font-normal">
            {item.dueAt ? getRelativeText(item.dueAt) : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
