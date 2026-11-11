"use client";

import { sourceLabel } from "@/features/academic-items/provider-label";
import { SIMULATED_LABEL, observationLabel } from "@/features/simulated-lms/contract";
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
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import type { AcademicItem, ItemSource, PersonalProgress } from "@/features/academic-items/types";
import { formatDistanceToNow } from "date-fns";
import { academicDate } from "@/features/academic-items/schedule";
import { getPastelScheme } from "@/lib/course-pastels";

function renderOfficialStatus(item: AcademicItem) {
  if (item.source === "personal") {
    return (
      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-button-secondary px-2.5 py-0.5 text-[10px] font-medium text-textSecondary shrink-0">
        Personal
      </span>
    );
  }

  if (item.source === "simulated_lms") {
    const confirmed = !!item.simulated?.confirmedAt && !item.stale;
    return <span className={confirmed ? "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-bg px-2.5 py-0.5 text-[10px] font-bold text-success shrink-0" : "text-[10px] text-textSecondary"}>
      {item.stale ? "Saved · may be stale" : observationLabel(item.simulated ?? null)}</span>;
  }

  if (!item.isDemo && (item.stale || !item.officialStatus || item.officialStatus === "unknown")) {
    return <span className="text-[10px] text-textSecondary">{item.stale ? "Saved · may be stale" : "Open in Classroom"}</span>;
  }

  // 1. IM201: State 05 (Verified submission / Turned in) -> Solid green pill
  if (item.isDemo ? item.id === "demo-im-201" || item.courseCode === "IM201" : item.officialStatus === "submitted") {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-success-bg px-2.5 py-0.5 text-[10px] font-bold text-success shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-success" />
        Turned in
      </span>
    );
  }

  if (!item.isDemo && item.officialStatus === "returned") {
    return <span className="text-[10px] text-textSecondary">Returned</span>;
  }

  // 2. DSA301: State 06 (Attached, not turned in) -> Solid amber pill (Needs attention)
  if (item.isDemo && (item.id === "demo-dsa-301" || item.courseCode === "DSA301")) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-warning-bg px-2.5 py-0.5 text-[10px] font-bold text-warning shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-warning" />
        Needs attention
      </span>
    );
  }

  // 3. PM101: State 07 (Couldn't confirm) -> Solid clay/orange pill (Not confirmed)
  if (item.isDemo && (item.id === "demo-pm-101" || item.courseCode === "PM101")) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-warning-bg px-2.5 py-0.5 text-[10px] font-bold text-warning shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-warning" />
        Not confirmed
      </span>
    );
  }

  // 4. OOP201: State 08 (Not eligible / Submit in Classroom) -> Solid graphite/slate pill
  if (item.isDemo && (item.id === "demo-oop-201" || item.courseCode === "OOP201")) {
    return (
      <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-pressed px-2.5 py-0.5 text-[10px] font-bold text-textPrimary shrink-0">
        <span className="h-1.5 w-1.5 rounded-full bg-textSecondary" />
        Submit in Classroom
      </span>
    );
  }

  // 5. NET101 (and default): Normal/Default state -> Soft gray/blue pill (Not submitted)
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-button-secondary px-2.5 py-0.5 text-[10px] font-semibold text-textSecondary shrink-0">
      <span className="h-1.5 w-1.5 rounded-full bg-track-off" />
      Not submitted
    </span>
  );
}

export function WorkList() {
  const router = useRouter();
  const { items, courses, filters, setFilter, updatePersonalProgress, pendingIds } = useAcademicStore();
  const { setTaskSheetOpen } = useUIStore();
  const courseColors = useThemeStore((s) => s.courseColors);

  const [activeFilterPill, setActiveFilterPill] = useState<string>("all");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const itemsPerPage = 4;

  const scopedItems = items.filter((item) =>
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
      value: "microsoft_teams",
      label: "Microsoft Teams",
      badge: <SourceBrandBadge source="microsoft_teams" size="xs" className="w-4 h-4 p-0.5 rounded-sm" />,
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
      const colorKey = courseColors[c.id] || "campus-blue";
      const pastel = getPastelScheme(colorKey);
      return {
        value: c.id,
        label: c.code,
        badge: (
          <span
            style={{ backgroundColor: pastel.dotHex }}
            className="h-2 w-2 rounded-full shrink-0"
          />
        ),
      };
    }),
  ];

  return (
    <div className="space-y-6">
      {/* Filter Row: Soft Pill Controls + Standardized Dropdowns */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
        {/* Phase 2: Full-width Flex Container with Segmented Filter on Left and Mobile-only + Add task on Right */}
        <div className="flex justify-between items-center w-full md:w-auto">
          <div className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60 gap-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveFilterPill("all");
                setCurrentPage(1);
              }}
              className={cn(
                "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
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
                "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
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
                "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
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
            className="flex md:hidden items-center justify-center bg-[var(--primary)] text-white px-4 py-1.5 rounded-full text-sm font-medium shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="Add task"
          >
            + Add task
          </button>
        </div>

        {/* Standardized Drop-Down Triggers with Smooth Micro-interactions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <SoftDropdown
            label="Filter by source"
            prefix="Source:"
            value={filters.source}
            options={sourceOptions}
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
            onChange={(val) => {
              setFilter("courseId", val);
              setCurrentPage(1);
            }}
          />
        </div>
      </div>

      {/* Main Table Container: Responsive Table-to-Card Architecture */}
      <div className="rounded-xl md:rounded-2xl border border-border md:border-border/70 bg-surface overflow-hidden shadow-xs md:shadow-2xs">
        <table className="block w-full md:table border-collapse">
          {/* Phase 1: Table Header (hidden on mobile, table-header-group on desktop) */}
          <thead className="hidden md:table-header-group border-b border-border/70 bg-canvas text-[11px] font-bold text-textSecondary tracking-wider">
            <tr>
              <th className="text-left px-5 py-3 font-bold w-[38%]">Item · Due this week</th>
              <th className="text-left px-4 py-3 font-bold w-[22%]">Source</th>
              <th className="text-left px-4 py-3 font-bold w-[16%]">Due</th>
              <th className="text-left px-4 py-3 font-bold w-[12%] min-w-[70px]">Personal</th>
              <th className="text-right px-5 py-3 font-bold w-[12%]">Official</th>
            </tr>
          </thead>

          {/* Phase 2: Table Body (block on mobile, table-row-group on desktop) */}
          <tbody className="block md:table-row-group md:divide-y md:divide-border/70">
            {paginatedItems.length === 0 ? (
              <tr className="block md:table-row">
                <td colSpan={5} className="block md:table-cell py-12 text-center text-xs text-muted">
                  No tasks match the selected filter.
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => router.push(`/work/${item.id}`)}
                  className="block md:table-row bg-surface border-b border-border/60 last:border-none md:border-b-0 p-4 md:px-0 md:py-0 hover:bg-canvas/70 transition-colors cursor-pointer group"
                >
                  {/* Phase 3 - Top Row: Assignment Title & Course Pill */}
                  <td className="block md:table-cell py-0 md:py-3.5 md:px-5 align-middle">
                    <div className="flex justify-between items-start gap-3">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleCycleStatus(e, item.id, item.personalProgress);
                          }}
                          className="shrink-0 mt-0.5 p-0.5 text-textTertiary hover:text-textSecondary focus:outline-hidden cursor-pointer"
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
                            className="font-bold text-textPrimary group-hover:text-link transition-colors text-xs sm:text-sm leading-snug truncate block"
                          >
                            {item.title}
                          </Link>
                          {/* Desktop Course Subtitle */}
                          <div className="mt-0.5 hidden md:flex items-center gap-1.5 text-[11px] text-muted min-w-0">
                            <CourseCode code={item.courseCode} courseId={item.courseId} />
                            <span className="truncate font-medium">{item.courseName}</span>
                          </div>
                        </div>
                      </div>

                      {/* Mobile Top Row Right: Course Pill */}
                      <div className="md:hidden shrink-0">
                        <CourseCode code={item.courseCode} courseId={item.courseId} />
                      </div>
                    </div>
                  </td>

                  {/* Phase 3 - Middle Row: Stack Source & Due date on Mobile */}
                  <td className="block md:table-cell py-0 mt-2 md:mt-0 md:py-3.5 md:px-4 align-middle">
                    <div className="flex justify-between items-center text-xs md:text-sm text-textSecondary">
                      <div className="flex items-center gap-2 min-w-0">
                        <SourceBrandBadge
                          source={item.source}
                          size="sm"
                          className="w-5 h-5 sm:w-6 sm:h-6 p-1 rounded-md shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-textPrimary text-xs">
                            {item.source === "personal" ? "Personal Task" : sourceLabel(item.source)}
                          </p>
                          <p className="text-[10px] text-faint truncate hidden md:block">
                            {item.isDemo ? "Sample source" : item.source === "personal" ? "Saved in Kyu" : item.stale ? "Saved · stale" : item.source === "simulated_lms" ? "Synced · simulation" : "Synced from Google"}
                          </p>
                        </div>
                      </div>

                      {/* Mobile Due Date (Inline with Source on mobile) */}
                      <div className="md:hidden text-right shrink-0">
                        <p className="font-semibold text-textPrimary text-xs">
                          {item.dueAt ? academicDate(item.dueAt, {weekday:"short",month:"short",day:"numeric"}) : "No date"}
                        </p>
                        <p className="text-[10px] text-faint">
                          {item.dueAt ? formatDistanceToNow(item.dueAt, { addSuffix: true }).replace("about ", "") : ""}
                        </p>
                      </div>
                    </div>
                  </td>

                  {/* Desktop Due Column */}
                  <td className="hidden md:table-cell py-3.5 px-4 align-middle">
                    <p className="font-semibold text-textPrimary truncate text-xs">
                      {item.dueAt ? academicDate(item.dueAt, {weekday:"short",month:"short",day:"numeric"}) : "No date"}
                    </p>
                    <p className="text-[10px] text-faint truncate">
                      {item.dueAt ? formatDistanceToNow(item.dueAt, { addSuffix: true }).replace("about ", "") : ""}
                    </p>
                  </td>

                  {/* Desktop Personal Column */}
                  <td className="hidden md:table-cell py-3.5 px-4 align-middle min-w-[70px]">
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

                  {/* Desktop Official Column */}
                  <td className="hidden md:table-cell py-3.5 px-5 align-middle text-right">
                    {renderOfficialStatus(item)}
                  </td>

                  {/* Phase 3 - Bottom Row (Status Pills): Clean Side-by-Side on Mobile */}
                  <td className="block md:hidden mt-3 pt-3 border-t border-border/50 md:border-none md:mt-0 md:pt-0">
                    <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-medium text-textTertiary">Personal:</span>
                        {item.personalProgress === "done" ? (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-success-bg px-2.5 py-0.5 text-[10px] font-bold text-success shrink-0">
                            Done
                          </span>
                        ) : (
                          <span className="inline-flex items-center whitespace-nowrap rounded-full bg-button-secondary px-2.5 py-0.5 text-[10px] font-semibold text-textSecondary shrink-0">
                            To do
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[10px] font-medium text-textTertiary">Official:</span>
                        {renderOfficialStatus(item)}
                      </div>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Unified Universal Pagination */}
        <div className="px-4 py-2 border-t border-border/70 bg-surface/50">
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
                Add reminders that don&apos;t come from an LMS. They stay in QCU Hub.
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
        <div className="flex items-start gap-3.5 rounded-2xl bg-warning-bg p-5 text-xs shadow-2xs">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning-bg text-warning mt-0.5">
            <SoftAlertCircleIcon className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h4 className="font-bold text-warning text-sm tracking-tight">
              Personal ≠ Official
            </h4>
            <p className="text-xs text-warning leading-relaxed font-normal">
              Marking Done here never submits. Official status comes only from Google Classroom or Microsoft Teams.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
