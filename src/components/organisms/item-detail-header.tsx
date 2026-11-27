"use client";

import type { ReactNode } from "react";
import { CourseCode } from "@/components/atoms/course-code";
import { ProviderBadge } from "@/components/atoms/provider-badge";
import { DueDate } from "@/components/atoms/due-date";
import { SyncFreshness } from "@/components/atoms/sync-freshness";
import { useAcademicStore } from "@/stores/academic-store";
import type { AcademicItem, PersonalProgress } from "@/features/academic-items/types";
import { workSubmissionStatus } from "@/features/academic-items/provider-label";
import {
  formatDateSubmitted,
  getWorkItemSubmittedAt,
  isPersonalTask,
} from "@/features/academic-items/work-status";
import { cn } from "@/lib/utils";

interface ItemDetailHeaderProps {
  item: AcademicItem;
  actions?: ReactNode;
  className?: string;
}

export function ItemDetailHeader({ item, actions, className }: ItemDetailHeaderProps) {
  const status = workSubmissionStatus(item);
  const submittedDate = formatDateSubmitted(getWorkItemSubmittedAt(item));

  return (
    <div className={className}>
      {/* Main Title Block */}
      <div className="space-y-2 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <CourseCode code={item.courseCode} courseId={item.courseId} />
          <span className="text-textTertiary">·</span>
          <span className="text-muted">{item.courseName}</span>
          <span className="text-textTertiary">·</span>
          <ProviderBadge provider={item.source} />
          <span className="text-textTertiary">·</span>
          {isPersonalTask(item) ? <span className="text-muted">Saved personal task</span> : <SyncFreshness lastSyncedAt={item.lastSyncedAt} />}
        </div>

        <div className="flex items-start justify-between gap-3">
          <h1 className="min-w-0 flex-1 text-xl font-bold break-words tracking-tight text-textPrimary md:text-2xl">
            {item.title}
          </h1>
          {actions && <div className="shrink-0">{actions}</div>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {item.dueAt && (
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>Deadline:</span>
              <DueDate date={item.dueAt} variant="absolute" className="font-semibold text-textPrimary" />
            </div>
          )}

          {isPersonalTask(item) ? (
            <ItemPersonalProgress item={item} />
          ) : (
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px]",
                  status.tone === "submitted" && "bg-success-bg font-bold text-success",
                  status.tone === "assigned" && "bg-button-secondary font-semibold text-textSecondary",
                  (status.tone === "muted" || status.tone === "personal") &&
                    "bg-button-secondary font-medium text-textSecondary"
                )}
              >
                {(status.tone === "submitted" || status.tone === "assigned") && (
                  <span
                    className={cn(
                      "h-1.5 w-1.5 shrink-0 rounded-full",
                      status.tone === "submitted" ? "bg-success" : "bg-track-off"
                    )}
                  />
                )}
                {status.label}
              </span>
              <span className="text-muted">
                Date Submitted:{" "}
                <span className="font-semibold text-textPrimary">{submittedDate ?? "—"}</span>
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function ItemPersonalProgress({ item }: { item: AcademicItem }) {
  const pending = useAcademicStore(s => s.pendingIds.includes(item.id));
  const updatePersonalProgress = useAcademicStore((s) => s.updatePersonalProgress);

  const handleStatusChange = (newStatus: PersonalProgress) => {
    void updatePersonalProgress(item.id, newStatus);
  };

  return (
  <div className="flex items-center gap-2 text-xs">
    <span className="text-muted font-medium">Personal Progress:</span>
    <div className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60">
      {(["todo", "done"] as const).map((st) => (
        <button
          key={st}
          type="button"
          disabled={pending}
          aria-pressed={item.personalProgress === st}
          onClick={() => handleStatusChange(st)}
          className={cn(
            "rounded-full px-3 py-1 text-[11px] font-semibold transition-all cursor-pointer",
            item.personalProgress === st
              ? "bg-surface text-textPrimary shadow-sm font-bold"
              : "text-textSecondary hover:text-textPrimary"
          )}
        >
          {st === "todo" ? "To do" : "Done"}
        </button>
      ))}
    </div>
  </div>
  );
}
