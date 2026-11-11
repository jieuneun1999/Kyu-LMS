"use client";

import Link from "next/link";
import { SoftChevronLeftIcon } from "@/components/atoms";
import { CourseCode } from "@/components/atoms/course-code";
import { ProviderBadge } from "@/components/atoms/provider-badge";
import { DueDate } from "@/components/atoms/due-date";
import { SyncFreshness } from "@/components/atoms/sync-freshness";
import { useAcademicStore } from "@/stores/academic-store";
import type { AcademicItem, PersonalProgress } from "@/features/academic-items/types";
import { cn } from "@/lib/utils";

interface ItemDetailHeaderProps {
  item: AcademicItem;
  className?: string;
}

export function ItemDetailHeader({ item, className }: ItemDetailHeaderProps) {
  const pending = useAcademicStore(s => s.pendingIds.includes(item.id));
  const updatePersonalProgress = useAcademicStore((s) => s.updatePersonalProgress);

  const handleStatusChange = (newStatus: PersonalProgress) => {
    void updatePersonalProgress(item.id, newStatus);
  };

  return (
    <div className={className}>
      {/* Back button navigation */}
      <Link
        href="/work"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-textSecondary transition-colors hover:text-textPrimary"
      >
        <SoftChevronLeftIcon className="h-3.5 w-3.5" />
        <span>Back to My Work</span>
      </Link>

      {/* Main Title Block */}
      <div className="mt-3 space-y-2 border-b border-border/70 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <CourseCode code={item.courseCode} courseId={item.courseId} />
          <span className="text-textTertiary">·</span>
          <span className="text-muted">{item.courseName}</span>
          <span className="text-textTertiary">·</span>
          <ProviderBadge provider={item.source} />
          <span className="text-textTertiary">·</span>
          {item.source === "personal" ? <span className="text-muted">Saved personal task</span> : <SyncFreshness lastSyncedAt={item.lastSyncedAt} isDemo={item.isDemo} />}
        </div>

        <h1 className="text-xl font-bold break-words tracking-tight text-textPrimary md:text-2xl">
          {item.title}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {item.dueAt && (
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>Deadline:</span>
              <DueDate date={item.dueAt} variant="absolute" className="font-semibold text-textPrimary" />
            </div>
          )}

          {/* Personal status toggle */}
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
        </div>
      </div>
    </div>
  );
}
