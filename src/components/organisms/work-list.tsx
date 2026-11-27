"use client";

import { sourceLabel, workSubmissionStatus } from "@/features/academic-items/provider-label";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import {
  SoftCheckCircleIcon,
  SoftCircleIcon,
  SoftAlertCircleIcon,
  SoftPlusIcon,
  CourseCode,
  SourceBrandBadge,
} from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "@/components/molecules/soft-dropdown";
import { UniversalPagination } from "@/components/ui/UniversalPagination";
import { cn } from "@/lib/utils";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import type { AcademicItem, ItemSource, PersonalProgress } from "@/features/academic-items/types";
import { formatDistanceToNow } from "date-fns";
import { academicDate } from "@/features/academic-items/schedule";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";

function renderSubmissionStatus(item: AcademicItem) {
  const { label, tone } = workSubmissionStatus(item);
  const indicator = tone === "submitted" || tone === "assigned";
  return (
    <span className={cn("min-h-5 inline-flex items-center text-[10px]", tone === "muted" ? "text-textSecondary" :
      "gap-1.5 rounded-full px-2.5 py-0.5",
      tone === "submitted" && "bg-success-bg font-bold text-success",
      tone === "assigned" && "bg-button-secondary font-semibold text-textSecondary",
      tone === "personal" && "bg-button-secondary font-medium text-textSecondary")}>
      {indicator && <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full",
        tone === "submitted" ? "bg-success" : "bg-track-off")} />}
      {label}
    </span>
  );
}

export function WorkList() {
  const router = useRouter();
  const { items, courses, filters, setFilter, updatePersonalProgress, pendingIds } = useAcademicStore();
  const { setTaskSheetOpen } = useUIStore();
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const [activeFilterPill, setActiveFilterPill] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 4;

  const scopedItems = currentWorkItems(items, courses).filter((item) =>
    (filters.source === "all" || item.source === filters.source) &&
    (filters.courseId === "all" || item.courseId === filters.courseId));
  const totalCount = scopedItems.length;
  const todoCount = scopedItems.filter((i) => i.personalProgress === "todo").length;
  const doneCount = totalCount - todoCount;

  const filteredItems = scopedItems.filter((item) => {
    // Top filter pills
    if (activeFilterPill === "todo" && item.personalProgress !== "todo") return false;
    if (activeFilterPill === "done" && item.personalProgress !== "done") return false;

    return true;
  });

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + itemsPerPage);

  const handleCycleStatus = (e: React.MouseEvent, itemId: string, current: PersonalProgress) => {
    e.preventDefault();
    e.stopPropagation();
    const next: Record<PersonalProgress, PersonalProgress> = {
      todo: "done",
      done: "todo",
    };
    void updatePersonalProgress(itemId, next[current]);
  };

  const sourceOptions: DropdownOption[] = [
    { value: "all", label: "Any" },
    {
      value: "google_classroom",
      label: "Google Classroom",
      badge: <SourceBrandBadge source="google_classroom" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
    },
    {
      value: "simulated_lms",
      label: SIMULATED_LABEL,
      badge: <SourceBrandBadge source="simulated_lms" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
    },
    {
      value: "personal",
      label: "Personal tasks",
      badge: <SourceBrandBadge source="personal" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
    },
  ];

  const courseOptions: DropdownOption[] = [
    { value: "all", label: "Any" },
    ...courses.map((c) => {
      const visuals = resolveCourseVisuals({
        course: c,
        courseColors,
        customCourseColors,
        workspaceTheme,
        workspaceFrame,
        isDark,
      });
      return {
        value: c.id,
        label: c.code,
        badge: (
          <span
            style={{ backgroundColor: visuals.dotHex }}
            className="h-2 w-2 rounded-full shrink-0"
          />
        ),
      };
    }),
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Filter Row: Soft Pill Controls + Standardized Dropdowns */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Phase 2: Full-width Flex Container with Segmented Filter on Left and Mobile-only + Add task on Right */}
        <div className="flex flex-wrap justify-between items-center gap-2 w-full md:w-auto min-w-0">
          <div className="inline-flex min-w-0 max-w-full items-center rounded-full bg-segment p-1 border border-border/60 gap-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveFilterPill("all");
                setCurrentPage(1);
              }}
              className={cn(
                "min-h-[36px] md:min-h-0 rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                activeFilterPill === "all"
                  ? "bg-surface text-textPrimary shadow-sm font-bold"
                  : "text-textSecondary hover:text-textPrimary"
              )}
            >
              All {totalCount}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveFilterPill("todo");
                setCurrentPage(1);
              }}
              className={cn(
                "min-h-[36px] md:min-h-0 rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                activeFilterPill === "todo"
                  ? "bg-surface text-textPrimary shadow-sm font-bold"
                  : "text-textSecondary hover:text-textPrimary"
              )}
            >
              To do {todoCount}
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveFilterPill("done");
                setCurrentPage(1);
              }}
              className={cn(
                "min-h-[36px] md:min-h-0 rounded-full px-2.5 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                activeFilterPill === "done"
                  ? "bg-surface text-textPrimary shadow-sm font-bold"
                  : "text-textSecondary hover:text-textPrimary"
              )}
            >
              Done {doneCount}
            </button>
          </div>

          {/* Mobile-only "+ Add task" Action Button */}
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="flex md:hidden items-center justify-center bg-[var(--primary)] text-white px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium min-h-[44px] whitespace-nowrap shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="Add task"
          >
            + Add task
          </button>
        </div>

        {/* Standardized Drop-Down Triggers with Smooth Micro-interactions */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 sm:flex-wrap min-w-0">
          <SoftDropdown
            label="Filter by source"
            prefix="Source:"
            value={filters.source}
            options={sourceOptions}
            containerClassName="w-full sm:w-auto max-w-full"
            className="w-full sm:w-auto min-h-[44px] md:min-h-0 max-w-full"
            menuClassName="w-full sm:w-auto max-w-[calc(100vw-2rem)]"
            onChange={(val) => {
              setFilter("source", val as ItemSource | "all");
              setCurrentPage(1);
            }}
          />

          <SoftDropdown
            label="Filter by course"
            prefix="Course:"
            value={filters.courseId}
            options={courseOptions}
            containerClassName="w-full sm:w-auto max-w-full"
            className="w-full sm:w-auto min-h-[44px] md:min-h-0 max-w-full"
            menuClassName="w-full sm:w-auto max-w-[calc(100vw-2rem)]"
            onChange={(val) => {
              setFilter("courseId", val);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {/* Main Table Container: Responsive Table-to-Card Architecture */}
      <div className="rounded-xl md:rounded-2xl border border-border md:border-border/70 bg-surface overflow-hidden shadow-xs md:shadow-2xs">
        <table className="block w-full md:table md:table-fixed border-collapse">
          {/* Phase 1: Table Header (hidden on mobile, table-header-group on desktop) */}
          <thead className="hidden md:table-header-group border-b border-border/70 bg-canvas text-[11px] font-bold text-textSecondary tracking-wider">
            <tr>
              <th className="text-left px-4 py-3 font-bold w-[34%]">Item</th>
              <th className="text-left px-3 py-3 font-bold w-[22%]">Source</th>
              <th className="text-left px-3 py-3 font-bold w-[15%]">Due</th>
              <th className="text-left px-3 py-3 font-bold w-[11%]">Personal</th>
              <th className="text-right px-4 py-3 font-bold w-[18%] whitespace-nowrap">Submission status</th>
            </tr>
          </thead>

          {/* Phase 2: Table Body (block on mobile, table-row-group on desktop) */}
          <tbody className="block md:table-row-group md:divide-y md:divide-border/70">
            {paginatedItems.length === 0 ? (
              <tr className="block md:table-row">
                <td colSpan={5} className="block md:table-cell py-10">
                  <KyuEmptyState pose="clipboard" size={64} className="justify-center" title="No tasks match the selected filter.">Try another filter, or add a personal task.</KyuEmptyState>
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => router.push(`/work/${item.id}`)}
                  className="block md:table-row bg-surface border-b border-border/60 last:border-none md:border-b-0 p-0 md:px-0 md:py-0 hover:bg-canvas/70 transition-colors cursor-pointer group"
                >
                  {/* Mobile Unified 3-Column Grid Card */}
                  <td className="block md:hidden px-3.5 py-3.5">
                    <div className="grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-2 gap-y-2 items-start">
                      {/* Row 1, Col 1: Completion toggle aligned to line 1 of title */}
                      <div className="w-6 h-5 flex items-center justify-center">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCycleStatus(e, item.id, item.personalProgress);
                          }}
                          className="relative flex h-6 w-6 items-center justify-center text-textTertiary hover:text-textSecondary focus:outline-hidden cursor-pointer after:content-[''] after:absolute after:-inset-2.5"
                          disabled={pendingIds.includes(item.id)}
                          aria-label={item.personalProgress === "done" ? "Reopen " + item.title : "Mark done " + item.title}
                          aria-pressed={item.personalProgress === "done"}
                          title="Toggle Personal Status"
                        >
                          {item.personalProgress === "done" ? (
                            <SoftCheckCircleIcon className="h-[18px] w-[18px] text-success" />
                          ) : (
                            <SoftCircleIcon className="h-[18px] w-[18px] text-textTertiary" />
                          )}
                        </button>
                      </div>

                      {/* Row 1, Col 2: Task title */}
                      <div className="min-w-0">
                        <Link
                          href={`/work/${item.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="block font-bold text-textPrimary group-hover:text-link transition-colors text-[13px] sm:text-sm leading-5 line-clamp-2 break-words"
                        >
                          {item.title}
                        </Link>
                      </div>

                      {/* Row 1, Col 3: Course pill */}
                      <div className="justify-self-end self-start">
                        <CourseCode code={item.courseCode} courseId={item.courseId} className="block max-w-[110px] truncate" />
                      </div>

                      {/* Row 2, Col 1: Source icon centered beneath completion circle */}
                      <div className="w-6 flex items-center justify-center self-center">
                        <SourceBrandBadge
                          source={item.source}
                          size="sm"
                          className="w-5 h-5 p-0.5 rounded-md shrink-0"
                        />
                      </div>

                      {/* Row 2, Col 2: Source label aligned to title left edge */}
                      <div className="min-w-0 self-center">
                        <p className="text-xs font-medium text-textSecondary leading-snug break-words line-clamp-2">
                          {item.source === "personal" ? "Personal Task" : sourceLabel(item.source)}
                        </p>
                      </div>

                      {/* Row 2, Col 3: Right-aligned due date beneath course pill */}
                      <div className="justify-self-end text-right self-center">
                        <p className="font-semibold text-textPrimary text-xs leading-tight whitespace-nowrap">
                          {item.dueAt ? academicDate(item.dueAt, { weekday: "short", month: "short", day: "numeric" }) : "No date"}
                        </p>
                        {item.dueAt && (
                          <p className="text-[10px] text-faint leading-tight whitespace-nowrap">
                            {formatDistanceToNow(item.dueAt, { addSuffix: true }).replace("about ", "")}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Mobile Status Row */}
                    <div className="mt-2.5 pt-2.5 border-t border-border/50 flex items-center gap-x-3 gap-y-1.5 flex-wrap">
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-medium text-textTertiary">Personal:</span>
                        {item.personalProgress === "done" ? (
                          <span className="h-5 inline-flex items-center whitespace-nowrap rounded-full bg-success-bg px-2.5 text-[10px] font-bold text-success shrink-0">
                            Done
                          </span>
                        ) : (
                          <span className="h-5 inline-flex items-center whitespace-nowrap rounded-full bg-button-secondary px-2.5 text-[10px] font-semibold text-textSecondary shrink-0">
                            To do
                          </span>
                        )}
                      </div>

                      <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                        <span className="shrink-0 text-[10px] font-medium text-textTertiary">Submission status</span>
                        {renderSubmissionStatus(item)}
                      </div>
                    </div>
                  </td>

                  {/* Desktop Item Column */}
                  <td className="hidden md:table-cell py-3.5 md:px-4 align-middle">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleCycleStatus(e, item.id, item.personalProgress);
                        }}
                        className="shrink-0 m-0 p-0.5 mt-0.5 flex items-center justify-center text-textTertiary hover:text-textSecondary focus:outline-hidden cursor-pointer"
                        disabled={pendingIds.includes(item.id)}
                        aria-label={item.personalProgress === "done" ? "Reopen " + item.title : "Mark done " + item.title}
                        aria-pressed={item.personalProgress === "done"}
                        title="Toggle Personal Status"
                      >
                        {item.personalProgress === "done" ? (
                          <SoftCheckCircleIcon className="h-4.5 w-4.5 text-success" />
                        ) : (
                          <SoftCircleIcon className="h-4.5 w-4.5 text-textTertiary" />
                        )}
                      </button>

                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/work/${item.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-bold text-textPrimary group-hover:text-link transition-colors text-xs sm:text-sm leading-snug line-clamp-none truncate block"
                        >
                          {item.title}
                        </Link>
                        <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted min-w-0">
                          <CourseCode code={item.courseCode} courseId={item.courseId} />
                          <span className="truncate font-medium">{item.courseName}</span>
                        </div>
                      </div>
                    </div>
                  </td>

                  {/* Desktop Source Column */}
                  <td className="hidden md:table-cell py-3.5 md:px-3 align-middle">
                    <div className="flex items-center gap-2 text-sm text-textSecondary min-w-0">
                      <SourceBrandBadge
                        source={item.source}
                        size="sm"
                        className="w-6 h-6 p-1 rounded-md shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium text-textPrimary text-xs">
                          {item.source === "personal" ? "Personal Task" : sourceLabel(item.source)}
                        </p>
                        <p className="text-[10px] text-faint truncate">
                          {item.source === "personal" ? "Saved in Kyu" : item.stale ? "Saved · stale" : item.source === "simulated_lms" ? "Synced · simulation" : "Synced from Google"}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Desktop Due Column */}
                  <td className="hidden md:table-cell py-3.5 md:px-3 align-middle">
                    <p className="font-semibold text-textPrimary truncate text-xs">
                      {item.dueAt ? academicDate(item.dueAt, {weekday:"short",month:"short",day:"numeric"}) : "No date"}
                    </p>
                    <p className="text-[10px] text-faint truncate">
                      {item.dueAt ? formatDistanceToNow(item.dueAt, { addSuffix: true }).replace("about ", "") : ""}
                    </p>
                  </td>

                  {/* Desktop Personal Column */}
                  <td className="hidden md:table-cell py-3.5 md:px-3 align-middle">
                    {item.personalProgress === "done" ? (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-success-bg px-2.5 py-0.5 text-[10px] font-bold text-success shrink-0">
                        Done
                      </span>
                    ) : (
                      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-button-secondary px-2.5 py-0.5 text-[10px] font-semibold text-textSecondary shrink-0">
                        To do
                      </span>
                    )}
                  </td>

                  <td className="hidden md:table-cell py-3.5 md:px-4 align-middle text-right">
                    {renderSubmissionStatus(item)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Unified Universal Pagination */}
        <div className="px-3 sm:px-4 py-2 border-t border-border/70 bg-surface/50">
          <UniversalPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={setCurrentPage}
            totalItems={filteredItems.length}
            itemsPerPage={itemsPerPage}
            className="mt-0 pt-0 border-t-0"
          />
        </div>
      </div>

      {/* Bottom Info Cards with Enhanced Typographic Hierarchy & Spacing */}
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2 pt-2">
        {/* Card 1: Add personal task helper (Hidden on mobile, visible on desktop) */}
        <div className="hidden md:flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border/70 bg-surface p-5 text-xs shadow-2xs">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="mt-0.5 rounded-xl bg-button-secondary p-2.5 text-textSecondary shrink-0">
              <SoftPlusIcon className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h4 className="font-bold text-textPrimary text-sm tracking-tight">
                {items.some((i) => i.source === "personal")
                  ? `Personal tasks (${items.filter((i) => i.source === "personal").length})`
                  : "No personal tasks yet"}
              </h4>
              <p className="text-xs text-muted leading-relaxed mt-1 max-w-sm">
                Add reminders that don&apos;t come from an LMS. They stay in Kyu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover hover:shadow-sm active:scale-[0.98] transition-all cursor-pointer shrink-0 self-start sm:self-center"
          >
            <SoftPlusIcon className="h-3.5 w-3.5 text-primary-text" />
            <span>{items.some((i) => i.source === "personal") ? "+ Add another" : "Add task"}</span>
          </button>
        </div>

        {/* Card 2: Personal ≠ Official Notice (Solid Amber Wash, Borderless) */}
        <div className="flex items-start gap-3.5 rounded-2xl bg-warning-bg p-4 sm:p-5 text-xs shadow-2xs">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning-bg text-warning mt-0.5">
            <SoftAlertCircleIcon className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h4 className="font-bold text-warning text-sm tracking-tight">
              Personal ≠ Official
            </h4>
            <p className="text-xs text-warning leading-relaxed font-normal">
              To do and Done track your checklist. Submission status shows Classroom or simulated CourseBridge confirmation.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
