"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { CourseCode } from "@/components/atoms/course-code";
import type { ActivityEvent } from "@/features/updates/types";
import { formatDistanceToNow } from "date-fns";

interface UpdateRowProps {
  event: ActivityEvent;
  className?: string;
}

export function UpdateRow({ event, className }: UpdateRowProps) {
  return (
    <Link
      href={
        event.relatedItemId
          ? `/work/${event.relatedItemId}`
          : event.courseId
          ? `/courses/${event.courseId}?tab=updates`
          : "/courses"
      }
      className={cn(
        "group flex items-start gap-3 rounded-lg border border-transparent px-3 py-2.5 transition-colors hover:border-hairline hover:bg-canvas",
        className
      )}
    >
      {/* Unread dot */}
      <div className="mt-1.5 shrink-0">
        {!event.isRead ? (
          <div className="h-1.5 w-1.5 rounded-full bg-campus-blue" />
        ) : (
          <div className="h-1.5 w-1.5" />
        )}
      </div>

      {/* Content */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-1.5 text-sm">
          <CourseCode code={event.courseCode} courseId={event.courseId} />
          <span className="text-hairline">—</span>
          <span className="truncate text-ink transition-colors group-hover:text-campus-blue">
            {event.title}
          </span>
        </div>
      </div>

      {/* Timestamp */}
      <span className="shrink-0 text-xs text-faint">
        {formatDistanceToNow(event.timestamp, { addSuffix: true })}
      </span>
    </Link>
  );
}
