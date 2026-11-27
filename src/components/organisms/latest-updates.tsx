"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import {
  CourseCode,
  SoftAlertTriangleIcon,
  SoftArrowRightIcon,
  SoftBellIcon,
  SoftBookIcon,
  SoftFileTextIcon,
} from "@/components/atoms";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { sourceLabel } from "@/features/academic-items/provider-label";
import { academicDate } from "@/features/academic-items/schedule";
import type { ItemSource } from "@/features/academic-items/types";
import { cn } from "@/lib/utils";
import { useAcademicStore } from "@/stores/academic-store";
import { useWorkspaceSync } from "@/stores/workspace-sync-store";

type UpdateKind = "announcement" | "assignment" | "material";

interface WorkspaceUpdate {
  key: string;
  id: string;
  kind: UpdateKind;
  title: string;
  subtitle?: string;
  courseId?: string;
  courseCode: string;
  courseName: string;
  source: ItemSource;
  timestamp: Date | null;
  href: string;
  isRead?: boolean;
}

interface LatestUpdatesProps {
  className?: string;
}

const DEFAULT_VISIBLE_UPDATES = 4;

const KIND_META: Record<
  UpdateKind,
  {
    label: string;
    Icon: typeof SoftBellIcon;
    badgeClass: string;
    iconClass: string;
  }
> = {
  announcement: {
    label: "Announcement",
    Icon: SoftBellIcon,
    badgeClass: "bg-primary/10 text-link border-primary/20",
    iconClass: "bg-primary/10 text-link",
  },
  assignment: {
    label: "Assignment",
    Icon: SoftFileTextIcon,
    badgeClass: "bg-canvas text-textSecondary border-border",
    iconClass: "bg-canvas text-textPrimary",
  },
  material: {
    label: "Material",
    Icon: SoftBookIcon,
    badgeClass: "bg-canvas text-textSecondary border-border",
    iconClass: "bg-canvas text-textSecondary",
  },
};

function toValidDate(value: Date | undefined): Date | null {
  if (!value || !(value instanceof Date)) return null;
  const ms = value.getTime();
  return Number.isFinite(ms) ? value : null;
}

function parseValidIso(value: string | null): Date | null {
  if (!value) return null;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? new Date(ms) : null;
}

function formatUpdateTimestamp(timestamp: Date | null): {
  relative: string;
  exact: string | null;
} {
  if (!timestamp) {
    return { relative: "Timestamp unavailable", exact: null };
  }
  return {
    relative: formatDistanceToNow(timestamp, { addSuffix: true }).replace("about ", ""),
    exact: academicDate(timestamp, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }),
  };
}

export function LatestUpdates({ className }: LatestUpdatesProps) {
  const [showAll, setShowAll] = useState(false);

  const {
    events,
    items,
    materials,
    courses,
    taskStatus,
    taskError,
    markEventRead,
  } = useAcademicStore();
  const { phase, lastSyncedAt, message: syncMessage } = useWorkspaceSync();

  const updates = useMemo<WorkspaceUpdate[]>(() => {
    const courseById = new Map(courses.map((course) => [course.id, course]));
    const deduped = new Map<string, WorkspaceUpdate>();

    const upsert = (entry: WorkspaceUpdate) => {
      const existing = deduped.get(entry.key);
      if (!existing) {
        deduped.set(entry.key, entry);
        return;
      }
      const existingMs = existing.timestamp?.getTime() ?? -1;
      const incomingMs = entry.timestamp?.getTime() ?? -1;
      if (incomingMs > existingMs) {
        deduped.set(entry.key, entry);
      }
    };

    for (const event of events) {
      if (event.isDemo) continue;
      const course = event.courseId ? courseById.get(event.courseId) : undefined;
      upsert({
        key: `announcement:${event.id}`,
        id: event.id,
        kind: "announcement",
        title: event.title,
        subtitle: event.content?.trim() || event.author,
        courseId: event.courseId,
        courseCode: course?.code ?? event.courseCode,
        courseName: course?.name ?? event.courseName,
        source: event.source,
        timestamp: toValidDate(event.timestamp),
        href: event.relatedItemId
          ? `/work/${event.relatedItemId}`
          : event.courseId
          ? `/courses/${event.courseId}?tab=updates`
          : "/courses",
        isRead: event.isRead,
      });
    }

    for (const item of currentWorkItems(items, courses)) {
      if (item.isDemo) continue;
      const course = courseById.get(item.courseId);
      upsert({
        key: `assignment:${item.id}`,
        id: item.id,
        kind: "assignment",
        title: item.title,
        subtitle: item.description?.trim() || undefined,
        courseId: item.courseId,
        courseCode: course?.code ?? item.courseCode,
        courseName: course?.name ?? item.courseName,
        source: item.source,
        timestamp: toValidDate(item.updatedAt) ?? toValidDate(item.createdAt),
        href: `/work/${item.id}`,
      });
    }

    for (const material of currentWorkItems(materials, courses)) {
      if (material.isDemo) continue;
      const course = courseById.get(material.courseId);
      upsert({
        key: `material:${material.id}`,
        id: material.id,
        kind: "material",
        title: material.title,
        subtitle: material.material?.fileName ?? (material.description?.trim() || undefined),
        courseId: material.courseId,
        courseCode: course?.code ?? material.courseCode,
        courseName: course?.name ?? material.courseName,
        source: material.source,
        timestamp: toValidDate(material.updatedAt) ?? toValidDate(material.createdAt),
        href: material.material?.assignmentId
          ? `/work/${material.material.assignmentId}`
          : material.courseId
          ? `/courses/${material.courseId}?tab=updates`
          : "/courses",
      });
    }

    return Array.from(deduped.values()).sort((a, b) => {
      const aTime = a.timestamp?.getTime();
      const bTime = b.timestamp?.getTime();
      if (aTime !== undefined && bTime !== undefined) return bTime - aTime;
      if (aTime !== undefined) return -1;
      if (bTime !== undefined) return 1;
      return a.title.localeCompare(b.title);
    });
  }, [courses, events, items, materials]);

  const syncedDate = parseValidIso(lastSyncedAt);
  const isLoading =
    (taskStatus === "loading" || (taskStatus === "idle" && phase === "checking")) &&
    updates.length === 0;
  const hasAttention = Boolean(taskError) || phase === "attention";
  const attentionText =
    taskError ||
    syncMessage ||
    "One or more course connections need attention. Showing available updates.";

  const hasMore = updates.length > DEFAULT_VISIBLE_UPDATES;
  const visibleUpdates = showAll
    ? updates
    : updates.slice(0, DEFAULT_VISIBLE_UPDATES);

  return (
    <section className={cn("space-y-3", className)}>
      {/* Section Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-textPrimary transition-colors duration-300">
              Latest Updates
            </h2>
            {syncedDate && (
              <span className="text-[11px] font-mono font-medium text-textTertiary">
                Synced {formatDistanceToNow(syncedDate, { addSuffix: true }).replace("about ", "")}
              </span>
            )}
          </div>
          <p className="text-xs text-textSecondary font-medium transition-colors duration-300">
            Recent announcements, coursework, and materials across your workspace.
          </p>
        </div>

        <Link
          href="/courses"
          className="inline-flex min-h-[36px] md:min-h-0 items-center gap-1 text-xs font-semibold text-link hover:underline shrink-0 group transition-colors duration-300 self-start sm:self-auto"
        >
          <span>View courses</span>
          <SoftArrowRightIcon className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>

      {/* Main Card Surface */}
      <div className="rounded-3xl bg-surface border border-border shadow-sm overflow-hidden transition-colors duration-300">
        {hasAttention && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/80 px-4 py-2.5 text-xs text-textSecondary"
          >
            <div className="flex items-center gap-2 min-w-0">
              <SoftAlertTriangleIcon className="h-4 w-4 shrink-0 text-amber-500" />
              <span className="truncate font-medium text-textPrimary">{attentionText}</span>
            </div>
            <Link
              href="/settings"
              className="font-semibold text-link hover:underline shrink-0"
            >
              Check sync settings
            </Link>
          </div>
        )}

        {isLoading ? (
          <div className="divide-y divide-border/70 p-4 sm:px-5" aria-busy="true" aria-label="Loading updates">
            {Array.from({ length: DEFAULT_VISIBLE_UPDATES }).map((_, index) => (
              <div key={index} className="flex items-center gap-3.5 py-3 first:pt-1 last:pb-1">
                <div className="kyu-skeleton h-9 w-9 rounded-xl shrink-0" />
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="kyu-skeleton h-4 w-16 rounded-md" />
                    <div className="kyu-skeleton h-4 w-24 rounded-md" />
                  </div>
                  <div className="kyu-skeleton h-4 w-3/4 rounded-md" />
                </div>
                <div className="kyu-skeleton h-4 w-20 rounded-md shrink-0 hidden sm:block" />
              </div>
            ))}
          </div>
        ) : updates.length === 0 ? (
          <div className="p-5 sm:p-6">
            <KyuEmptyState pose="bell" title="No recent updates yet.">
              Course announcements, new coursework, and materials will appear here once synced.
            </KyuEmptyState>
          </div>
        ) : (
          <>
            <ul className="divide-y divide-border/70">
              {visibleUpdates.map((entry) => {
                const { label, Icon, badgeClass, iconClass } = KIND_META[entry.kind];
                const { relative, exact } = formatUpdateTimestamp(entry.timestamp);
                const isUnreadAnnouncement = entry.kind === "announcement" && !entry.isRead;

                return (
                  <li key={entry.key}>
                    <Link
                      href={entry.href}
                      onClick={() => {
                        if (isUnreadAnnouncement) {
                          markEventRead(entry.id);
                        }
                      }}
                      className="group flex items-start justify-between gap-3 sm:gap-4 px-4 py-3.5 sm:px-5 hover:bg-canvas/70 transition-colors duration-200"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div
                          className={cn(
                            "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/60 transition-colors",
                            iconClass
                          )}
                          aria-hidden="true"
                        >
                          <Icon className="h-4 w-4" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <CourseCode code={entry.courseCode} courseId={entry.courseId} />
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10px] font-semibold",
                                badgeClass
                              )}
                            >
                              {label}
                            </span>
                            <span className="inline-flex items-center rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-textSecondary border border-border/60">
                              {sourceLabel(entry.source)}
                            </span>
                            {isUnreadAnnouncement && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-bold text-link"
                                aria-label="Unread announcement"
                              >
                                <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                                New
                              </span>
                            )}
                          </div>

                          <h3 className="text-sm font-bold text-textPrimary leading-snug line-clamp-2 break-words group-hover:text-link transition-colors">
                            {entry.title}
                          </h3>

                          {entry.subtitle && (
                            <p className="mt-0.5 text-xs text-textSecondary truncate">
                              {entry.subtitle}
                            </p>
                          )}

                          <p className="mt-1 text-[11px] font-medium text-textTertiary sm:hidden">
                            {exact ? `${relative} · ${exact}` : relative}
                          </p>
                        </div>
                      </div>

                      <div className="hidden sm:flex items-center gap-2 shrink-0 pt-0.5 text-right">
                        <div>
                          <p className="text-xs font-semibold text-textSecondary whitespace-nowrap">
                            {relative}
                          </p>
                          {exact && (
                            <p className="text-[11px] font-mono text-textTertiary whitespace-nowrap">
                              {exact}
                            </p>
                          )}
                        </div>
                        <SoftArrowRightIcon className="h-3.5 w-3.5 text-textTertiary group-hover:text-link group-hover:translate-x-0.5 transition-all" />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>

            {hasMore && (
              <div className="border-t border-border/70 bg-canvas/40 px-4 py-2.5 flex items-center justify-between gap-3">
                <span className="text-xs text-textTertiary font-medium">
                  Showing {visibleUpdates.length} of {updates.length} updates
                </span>
                <button
                  type="button"
                  onClick={() => setShowAll((prev) => !prev)}
                  className="inline-flex min-h-[32px] items-center rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-textPrimary hover:bg-canvas transition-colors cursor-pointer"
                >
                  {showAll
                    ? "Show less"
                    : `Show more (${updates.length - DEFAULT_VISIBLE_UPDATES})`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
