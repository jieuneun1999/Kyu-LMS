"use client";

import { sourceLabel, workSubmissionStatus } from "@/features/academic-items/provider-label";
import { currentWorkItems } from "@/features/academic-items/current-work";
import {
  formatDateSubmitted,
  getWorkItemSubmittedAt,
  isPersonalTask,
  isWorkItemDone,
} from "@/features/academic-items/work-status";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  SoftCheckCircleIcon,
  SoftCircleIcon,
  SoftAlertCircleIcon,
  SoftPlusIcon,
  CourseCode,
  SourceBrandBadge,
} from "@/components/atoms";
import { SoftDropdown, DropdownOption } from "@/components/molecules/soft-dropdown";
import {
  PersonalTaskDeleteDialog,
  PersonalTaskMenu,
  PersonalTaskSwipeRow,
} from "@/components/molecules/personal-task-row-actions";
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

type WorkTab = "todo" | "done";

export function WorkList() {
  const router = useRouter();
  const {
    items,
    courses,
    filters,
    setFilter,
    updatePersonalProgress,
    deleteTask,
    clearTaskError,
    pendingIds,
  } = useAcademicStore();
  const { setTaskSheetOpen, editTask } = useUIStore();
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();

  const [activeFilterPill, setActiveFilterPill] = useState<WorkTab>("todo");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [openSwipeId, setOpenSwipeId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const itemsPerPage = 4;
  const isDoneTab = activeFilterPill === "done";

  const scopedItems = currentWorkItems(items, courses).filter(
    (item) =>
      (filters.source === "all" || item.source === filters.source) &&
      (filters.courseId === "all" || item.courseId === filters.courseId)
  );
  const todoItems = scopedItems.filter((i) => !isWorkItemDone(i));
  const doneItems = scopedItems.filter((i) => isWorkItemDone(i));
  const todoCount = todoItems.length;
  const doneCount = doneItems.length;

  const filteredItems = isDoneTab ? doneItems : todoItems;

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const paginatedItems = filteredItems.slice(startIndex, startIndex + itemsPerPage);

  // Close open swipe row when tapping outside of it
  useEffect(() => {
    if (!openSwipeId) return;

    const handleOutsidePointerDown = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      const activeSwipeEl = target?.closest("[data-swipe-row-id]");
      if (activeSwipeEl?.getAttribute("data-swipe-row-id") !== openSwipeId) {
        setOpenSwipeId(null);
      }
    };

    document.addEventListener("pointerdown", handleOutsidePointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", handleOutsidePointerDown, true);
    };
  }, [openSwipeId]);

  const handleCycleStatus = (
    e: React.MouseEvent,
    item: AcademicItem,
    current: PersonalProgress
  ) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isPersonalTask(item)) return;
    const next: Record<PersonalProgress, PersonalProgress> = {
      todo: "done",
      done: "todo",
    };
    void updatePersonalProgress(item.id, next[current]);
  };

  const handleRequestDelete = (item: AcademicItem) => {
    if (!isPersonalTask(item)) return;
    setDeleteError(null);
    clearTaskError();
    setDeleteTarget(item);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    setDeleteError(null);
    const ok = await deleteTask(deleteTarget.id);
    setIsDeleting(false);
    if (ok) {
      setOpenSwipeId((prev) => (prev === deleteTarget.id ? null : prev));
      setDeleteTarget(null);
    } else {
      const latestError = useAcademicStore.getState().taskError;
      setDeleteError(
        latestError || "Could not delete this task. Please try again."
      );
    }
  };

  const handleCancelDelete = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
    clearTaskError();
  };

  const sourceOptions: DropdownOption[] = [
    { value: "all", label: "Any" },
    {
      value: "google_classroom",
      label: "Google Classroom",
      badge: (
        <SourceBrandBadge
          source="google_classroom"
          size="xs"
          className="w-4 h-4 p-0.5 rounded-sm"
        />
      ),
    },
    {
      value: "simulated_lms",
      label: SIMULATED_LABEL,
      badge: (
        <SourceBrandBadge
          source="simulated_lms"
          size="xs"
          className="w-4 h-4 p-0.5 rounded-sm"
        />
      ),
    },
    {
      value: "personal",
      label: "Personal tasks",
      badge: (
        <SourceBrandBadge
          source="personal"
          size="xs"
          className="w-4 h-4 p-0.5 rounded-sm"
        />
      ),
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
    <div className="isolate space-y-5 sm:space-y-6 pb-4 md:pb-0">
      {/* Filter Row: Segmented Tabs (To do / Done) + Standardized Dropdowns */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap justify-between items-center gap-2 w-full lg:w-auto min-w-0">
          <div className="inline-flex min-w-0 max-w-full items-center rounded-full bg-segment p-1 border border-border/60 gap-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveFilterPill("todo");
                setCurrentPage(1);
                setOpenSwipeId(null);
              }}
              className={cn(
                "min-h-[36px] lg:min-h-0 rounded-full px-3 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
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
                setOpenSwipeId(null);
              }}
              className={cn(
                "min-h-[36px] lg:min-h-0 rounded-full px-3 sm:px-3.5 py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer",
                activeFilterPill === "done"
                  ? "bg-surface text-textPrimary shadow-sm font-bold"
                  : "text-textSecondary hover:text-textPrimary"
              )}
            >
              Done {doneCount}
            </button>
          </div>

          {/* Mobile & Tablet Add task Action Button */}
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="inline-flex lg:hidden items-center justify-center gap-1.5 bg-[var(--primary)] text-primary-text px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-medium min-h-[44px] whitespace-nowrap shadow-sm active:scale-95 transition-transform cursor-pointer shrink-0"
            aria-label="Add task"
          >
            <SoftPlusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Add task</span>
          </button>
        </div>

        {/* Standardized Drop-Down Triggers */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-2.5 sm:flex-wrap min-w-0">
          <SoftDropdown
            label="Filter by source"
            prefix="Source:"
            value={filters.source}
            options={sourceOptions}
            containerClassName="w-full sm:w-auto max-w-full"
            className="w-full sm:w-auto min-h-[44px] lg:min-h-0 max-w-full"
            menuClassName="w-full sm:w-auto max-w-[calc(100vw-2rem)]"
            onChange={(val) => {
              setFilter("source", val as ItemSource | "all");
              setCurrentPage(1);
              setOpenSwipeId(null);
            }}
          />

          <SoftDropdown
            label="Filter by course"
            prefix="Course:"
            value={filters.courseId}
            options={courseOptions}
            containerClassName="w-full sm:w-auto max-w-full"
            className="w-full sm:w-auto min-h-[44px] lg:min-h-0 max-w-full"
            menuClassName="w-full sm:w-auto max-w-[calc(100vw-2rem)]"
            onChange={(val) => {
              setFilter("courseId", val);
              setCurrentPage(1);
              setOpenSwipeId(null);
            }}
          />
        </div>
      </div>

      {/* Main Table Container: Responsive Table-to-Card Architecture */}
      <div className="relative rounded-xl lg:rounded-2xl border border-border lg:border-border/70 bg-surface overflow-hidden shadow-xs lg:shadow-2xs">
        <table className="block w-full lg:table lg:table-auto border-collapse">
          {/* Desktop Table Header */}
          <thead className="hidden lg:table-header-group border-b border-border/70 bg-canvas text-[11px] font-bold text-textSecondary tracking-wider">
            <tr>
              <th
                className={cn(
                  "text-left px-4 py-3 font-bold",
                  isDoneTab ? "w-[42%]" : "w-[50%]"
                )}
              >
                Items
              </th>
              <th
                className={cn(
                  "text-left px-4 py-3 font-bold whitespace-nowrap",
                  isDoneTab ? "w-[22%]" : "w-[26%]"
                )}
              >
                Source
              </th>
              <th
                className={cn(
                  "text-left px-4 py-3 font-bold whitespace-nowrap",
                  isDoneTab ? "w-[18%]" : "w-[24%]"
                )}
              >
                Due Date
              </th>
              {isDoneTab && (
                <th className="text-right px-4 py-3 font-bold whitespace-nowrap w-[18%]">
                  Date Submitted
                </th>
              )}
            </tr>
          </thead>

          {/* Table Body (block on mobile/tablet, table-row-group on desktop) */}
          <tbody className="block lg:table-row-group lg:divide-y lg:divide-border/70">
            {paginatedItems.length === 0 ? (
              <tr className="block lg:table-row">
                <td
                  colSpan={activeFilterPill === "done" ? 4 : 3}
                  className="block lg:table-cell py-12"
                >
                  <KyuEmptyState
                    pose="clipboard"
                    className="justify-center"
                    title={
                      isDoneTab
                        ? "No completed work matches the selected filter."
                        : "No tasks match the selected filter."
                    }
                  >
                    Try another filter, or add a personal task.
                  </KyuEmptyState>
                </td>
              </tr>
            ) : (
              paginatedItems.map((item) => {
                const isPersonal = isPersonalTask(item);
                const statusMeta = workSubmissionStatus(item);
                const submittedAt = getWorkItemSubmittedAt(item);
                const formattedSubmitted = formatDateSubmitted(submittedAt);

                return (
                  <tr
                    key={item.id}
                    onClick={() => router.push(`/work/${item.id}`)}
                    className="block lg:table-row bg-surface border-b border-border/60 last:border-none lg:border-b-0 p-0 hover:bg-canvas/70 transition-colors cursor-pointer group"
                  >
                    {/* Mobile & Tablet Card (with Swipe-Left Edit/Delete for Personal Tasks Only) */}
                    <td className="block lg:hidden p-0">
                      <PersonalTaskSwipeRow
                        item={item}
                        isOpen={openSwipeId === item.id}
                        onOpenChange={(open) =>
                          setOpenSwipeId(open ? item.id : null)
                        }
                        onEdit={(id) => editTask(id)}
                        onRequestDelete={handleRequestDelete}
                        disabled={pendingIds.includes(item.id)}
                      >
                        <div className="px-3.5 py-3.5">
                          <div className="grid grid-cols-[24px_minmax(0,1fr)_auto] gap-x-2 gap-y-2 items-start">
                            {/* Row 1, Col 1: Personal completion button OR corresponding LMS badge */}
                            <div className="w-6 h-5 flex items-center justify-center">
                              {isPersonal ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCycleStatus(
                                      e,
                                      item,
                                      item.personalProgress
                                    );
                                  }}
                                  className="relative flex h-6 w-6 items-center justify-center text-textTertiary hover:text-textSecondary focus:outline-hidden cursor-pointer after:content-[''] after:absolute after:-inset-2.5"
                                  disabled={pendingIds.includes(item.id)}
                                  aria-label={
                                    item.personalProgress === "done"
                                      ? "Reopen " + item.title
                                      : "Mark done " + item.title
                                  }
                                  aria-pressed={item.personalProgress === "done"}
                                  title="Toggle Personal Status"
                                >
                                  {item.personalProgress === "done" ? (
                                    <SoftCheckCircleIcon className="h-[18px] w-[18px] text-success" />
                                  ) : (
                                    <SoftCircleIcon className="h-[18px] w-[18px] text-textTertiary" />
                                  )}
                                </button>
                              ) : (
                                <SourceBrandBadge
                                  source={item.source}
                                  size="sm"
                                  className="w-5 h-5 p-0.5 rounded-md shrink-0"
                                />
                              )}
                            </div>

                            {/* Row 1, Col 2: Task title (Personal Tasks show source icon inline beside title) */}
                            <div className="min-w-0">
                              {isPersonal ? (
                                <div className="flex items-start gap-2 min-w-0">
                                  <SourceBrandBadge
                                    source={item.source}
                                    size="sm"
                                    className="w-5 h-5 p-0.5 rounded-md shrink-0"
                                  />
                                  <Link
                                    href={`/work/${item.id}`}
                                    onClick={(e) => e.stopPropagation()}
                                    className="block min-w-0 flex-1 font-bold text-textPrimary group-hover:text-link transition-colors text-[13px] sm:text-sm leading-5 line-clamp-2 break-words"
                                  >
                                    {item.title}
                                  </Link>
                                </div>
                              ) : (
                                <Link
                                  href={`/work/${item.id}`}
                                  onClick={(e) => e.stopPropagation()}
                                  className="block font-bold text-textPrimary group-hover:text-link transition-colors text-[13px] sm:text-sm leading-5 line-clamp-2 break-words"
                                >
                                  {item.title}
                                </Link>
                              )}
                            </div>

                            {/* Row 1, Col 3: Course pill */}
                            <div className="justify-self-end self-start">
                              <CourseCode
                                code={item.courseCode}
                                courseId={item.courseId}
                                className="block max-w-[110px] truncate"
                              />
                            </div>

                            {/* Row 2, Col 2: Source label + concise LMS status hint */}
                            <div className="col-start-2 min-w-0 self-center">
                              <p className="text-xs font-medium text-textSecondary leading-snug truncate">
                                {isPersonal
                                  ? "Personal Task"
                                  : sourceLabel(item.source)}
                              </p>
                              <p
                                className={cn(
                                  "text-[10px] leading-tight truncate",
                                  !isPersonal && statusMeta.tone === "submitted"
                                    ? "text-success font-medium"
                                    : "text-faint"
                                )}
                              >
                                {isPersonal ? "Saved in Kyu" : statusMeta.label}
                              </p>
                            </div>

                            {/* Row 2, Col 3: Due Date */}
                            <div className="justify-self-end text-right self-center">
                              <p className="font-semibold text-textPrimary text-xs leading-tight whitespace-nowrap">
                                {item.dueAt
                                  ? academicDate(item.dueAt, {
                                      weekday: "short",
                                      month: "short",
                                      day: "numeric",
                                    })
                                  : "No date"}
                              </p>
                              {item.dueAt && (
                                <p className="text-[10px] text-faint leading-tight whitespace-nowrap">
                                  {formatDistanceToNow(item.dueAt, {
                                    addSuffix: true,
                                  }).replace("about ", "")}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Mobile Done Metadata Row: Date Submitted */}
                          {isDoneTab && (
                            <div className="mt-2.5 pt-2 border-t border-border/50 flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-textTertiary font-medium">
                                Submitted:
                              </span>
                              <span
                                aria-label={
                                  formattedSubmitted
                                    ? undefined
                                    : "Submission date unavailable"
                                }
                                className={cn(
                                  "font-semibold whitespace-nowrap",
                                  formattedSubmitted
                                    ? "text-textPrimary"
                                    : "text-textTertiary"
                                )}
                              >
                                {formattedSubmitted ?? "—"}
                              </span>
                            </div>
                          )}
                        </div>
                      </PersonalTaskSwipeRow>
                    </td>

                    {/* Desktop Items Column */}
                    <td className="hidden lg:table-cell py-3.5 px-4 align-middle">
                      <div className="flex items-start gap-2.5 w-0 min-w-full">
                        {isPersonal && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCycleStatus(e, item, item.personalProgress);
                            }}
                            className="shrink-0 m-0 p-0.5 mt-0.5 flex items-center justify-center text-textTertiary hover:text-textSecondary focus:outline-hidden cursor-pointer"
                            disabled={pendingIds.includes(item.id)}
                            aria-label={
                              item.personalProgress === "done"
                                ? "Reopen " + item.title
                                : "Mark done " + item.title
                            }
                            aria-pressed={item.personalProgress === "done"}
                            title="Toggle Personal Status"
                          >
                            {item.personalProgress === "done" ? (
                              <SoftCheckCircleIcon className="h-4.5 w-4.5 text-success" />
                            ) : (
                              <SoftCircleIcon className="h-4.5 w-4.5 text-textTertiary" />
                            )}
                          </button>
                        )}

                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/work/${item.id}`}
                            onClick={(e) => e.stopPropagation()}
                            className="font-bold text-textPrimary group-hover:text-link transition-colors text-xs sm:text-sm leading-snug truncate block"
                          >
                            {item.title}
                          </Link>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted min-w-0">
                            <CourseCode
                              code={item.courseCode}
                              courseId={item.courseId}
                            />
                            <span className="truncate font-medium">
                              {item.courseName}
                            </span>
                            {isPersonal && item.personalAttachments && item.personalAttachments.length > 0 && (
                              <span
                                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-semibold text-textSecondary border border-border/80"
                                title={`${item.personalAttachments.length} attachment${item.personalAttachments.length === 1 ? "" : "s"}`}
                              >
                                {item.personalAttachments.length} file{item.personalAttachments.length === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Desktop Source Column */}
                    <td className="hidden lg:table-cell py-3.5 px-4 align-middle">
                      <div className="flex items-center gap-2 text-sm text-textSecondary w-0 min-w-full">
                        <SourceBrandBadge
                          source={item.source}
                          size="sm"
                          className="w-6 h-6 p-1 rounded-md shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium text-textPrimary text-xs">
                            {isPersonal
                              ? "Personal Task"
                              : sourceLabel(item.source)}
                          </p>
                          <p
                            className={cn(
                              "text-[10px] truncate",
                              !isPersonal && statusMeta.tone === "submitted"
                                ? "text-success font-medium"
                                : "text-faint"
                            )}
                          >
                            {isPersonal ? "Saved in Kyu" : statusMeta.label}
                          </p>
                        </div>
                      </div>
                    </td>

                    {/* Desktop Due Date Column (with Far-Right Row Action beside Due Date for Personal Tasks) */}
                    <td className="hidden lg:table-cell py-3.5 px-4 align-middle">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-textPrimary truncate text-xs">
                            {item.dueAt
                              ? academicDate(item.dueAt, {
                                  weekday: "short",
                                  month: "short",
                                  day: "numeric",
                                })
                              : "No date"}
                          </p>
                          <p className="text-[10px] text-faint truncate">
                            {item.dueAt
                              ? formatDistanceToNow(item.dueAt, {
                                  addSuffix: true,
                                }).replace("about ", "")
                              : ""}
                          </p>
                        </div>
                        <div className="flex w-7 shrink-0 items-center justify-end">
                          {isPersonal && (
                            <PersonalTaskMenu
                              item={item}
                              onEdit={(id) => editTask(id)}
                              onRequestDelete={handleRequestDelete}
                              disabled={pendingIds.includes(item.id)}
                            />
                          )}
                        </div>
                      </div>
                    </td>

                    {/* Desktop Date Submitted Column (Done Tab Only) */}
                    {isDoneTab && (
                      <td className="hidden lg:table-cell py-3.5 px-4 align-middle text-right whitespace-nowrap">
                        <span
                          aria-label={
                            formattedSubmitted
                              ? undefined
                              : "Submission date unavailable"
                          }
                          className={cn(
                            "text-xs font-medium",
                            formattedSubmitted
                              ? "text-textPrimary"
                              : "text-textTertiary"
                          )}
                        >
                          {formattedSubmitted ?? "—"}
                        </span>
                      </td>
                    )}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* Unified Universal Pagination */}
        <div className="px-3 sm:px-4 py-2 border-t border-border/70 bg-surface/50">
          <UniversalPagination
            currentPage={safePage}
            totalPages={totalPages}
            onPageChange={(page) => {
              setCurrentPage(page);
              setOpenSwipeId(null);
            }}
            totalItems={filteredItems.length}
            itemsPerPage={itemsPerPage}
            className="mt-0 pt-0 border-t-0"
          />
        </div>
      </div>

      {/* Bottom Info Cards */}
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-2 pt-2">
        {/* Card 1: Add personal task helper (Hidden on mobile/tablet, visible on desktop) */}
        <div className="hidden lg:flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border/70 bg-surface p-5 text-xs shadow-2xs">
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
            aria-label="Add task"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover hover:shadow-sm active:scale-[0.98] transition-all cursor-pointer shrink-0 self-start sm:self-center"
          >
            <SoftPlusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Add task</span>
          </button>
        </div>

        {/* Card 2: Personal ≠ Official Notice */}
        <div className="flex items-start gap-3.5 rounded-2xl bg-warning-bg p-4 sm:p-5 text-xs shadow-2xs">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-warning-bg text-warning mt-0.5">
            <SoftAlertCircleIcon className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-1 min-w-0">
            <h4 className="font-bold text-warning text-sm tracking-tight">
              Personal ≠ Official
            </h4>
            <p className="text-xs text-warning leading-relaxed font-normal">
              Personal tasks use your checklist in Kyu. Synced Google Classroom and Simulated Microsoft Teams items move to Done only when confirmed submitted.
            </p>
          </div>
        </div>
      </div>

      {/* Explicit Delete Confirmation Modal */}
      <PersonalTaskDeleteDialog
        item={deleteTarget}
        isDeleting={isDeleting}
        error={deleteError}
        onCancel={handleCancelDelete}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
