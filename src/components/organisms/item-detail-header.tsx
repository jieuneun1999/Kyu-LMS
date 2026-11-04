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
  const updatePersonalProgress = useAcademicStore((s) => s.updatePersonalProgress);

  const handleStatusChange = (newStatus: PersonalProgress) => {
    updatePersonalProgress(item.id, newStatus);
  };

  return (
    <div className={className}>
      {/* Back button navigation */}
      <Link
        href="/work"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 transition-colors hover:text-gray-900"
      >
        <SoftChevronLeftIcon className="h-3.5 w-3.5" />
        <span>Back to My Work</span>
      </Link>

      {/* Main Title Block */}
      <div className="mt-3 space-y-2 border-b border-slate-200/70 pb-4">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <CourseCode code={item.courseCode} courseId={item.courseId} />
          <span className="text-slate-300">·</span>
          <span className="text-muted">{item.courseName}</span>
          <span className="text-slate-300">·</span>
          <ProviderBadge provider={item.source} />
          <span className="text-slate-300">·</span>
          <SyncFreshness lastSyncedAt={item.lastSyncedAt} isDemo={item.isDemo} />
        </div>

        <h1 className="text-xl font-bold tracking-tight text-gray-900 md:text-2xl">
          {item.title}
        </h1>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {item.dueAt && (
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>Deadline:</span>
              <DueDate date={item.dueAt} variant="absolute" className="font-semibold text-gray-900" />
            </div>
          )}

          {/* Personal status toggle */}
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted font-medium">Personal Progress:</span>
            <div className="inline-flex items-center rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60">
              {(["todo", "in_progress", "done"] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => handleStatusChange(st)}
                  className={cn(
                    "rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition-all cursor-pointer",
                    item.personalProgress === st
                      ? "bg-white text-gray-900 shadow-sm font-bold"
                      : "text-gray-500 hover:text-gray-900"
                  )}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
