"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { ProviderBadge } from "@/components/atoms/provider-badge";
import { PersonalStatus } from "@/components/atoms/personal-status";
import { DueDate } from "@/components/atoms/due-date";
import { CourseCode } from "@/components/atoms/course-code";
import { OfficialStatus } from "@/components/atoms/official-status";
import type { AcademicItem } from "@/features/academic-items/types";

interface AcademicItemRowProps {
  item: AcademicItem;
  showOfficialStatus?: boolean;
  className?: string;
}

export function AcademicItemRow({
  item,
  showOfficialStatus = false,
  className,
}: AcademicItemRowProps) {
  return (
    <Link
      href={`/work/${item.id}`}
      className={cn(
        "group flex items-center gap-3.5 rounded-lg border border-transparent px-3 py-2.5 transition-colors hover:border-hairline hover:bg-canvas md:gap-4 md:py-3",
        className
      )}
    >
      {/* Title + Course + Source info */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate text-sm font-medium text-ink transition-colors group-hover:text-campus-blue">
            {item.title}
          </span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          <CourseCode code={item.courseCode} />
          <span className="text-hairline">·</span>
          <ProviderBadge provider={item.source} />
          {item.stale && !item.isDemo && <span className="text-warning">Saved · may be stale</span>}
          {item.isDemo && (
            <>
              <span className="text-hairline">·</span>
              <span className="text-faint">Demo source</span>
            </>
          )}
        </div>
      </div>

      {/* Due date */}
      {item.dueAt && (
        <DueDate date={item.dueAt} className="shrink-0" />
      )}

      {/* Official status if requested */}
      {showOfficialStatus && item.officialStatus && (
        <OfficialStatus
          status={item.officialStatus}
          verifiedAt={item.lastVerifiedAt}
          className="shrink-0"
        />
      )}

      {/* Personal status */}
      <PersonalStatus status={item.personalProgress} className="shrink-0" />
    </Link>
  );
}
