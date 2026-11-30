"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { useAcademicStore } from "@/stores/academic-store";
import { ProviderBadge } from "@/components/atoms/provider-badge";
import {
  SoftCheckIcon,
  SoftArrowRightIcon,
  SoftShieldCheckIcon,
  SoftMailIcon,
} from "@/components/atoms";
import { cn } from "@/lib/utils";
import { KyuMascot } from "@/components/mascot/kyu-mascot";

import type { Provider } from "@/features/academic-items/types";
import { announcementAccess } from "@/features/updates/announcements";
import { AnnouncementAccessNotice } from "@/components/molecules/announcement-access-notice";

interface CourseUpdatesFeedProps {
  courseId: string;
  courseCode: string;
  courseName: string;
  provider?: Provider;
  className?: string;
}

export function CourseUpdatesFeed({
  courseId,
  courseCode,
  courseName,
  provider = "google_classroom",
  className,
}: CourseUpdatesFeedProps) {
  const { events, setEventsRead, items, courses } = useAcademicStore();
  const [filterMode, setFilterMode] = useState<"all" | "unread">("all");

  const access = announcementAccess(courses.find((c) => c.id === courseId));
  const courseEvents = events.filter(
    (e) => e.courseId === courseId
  );

  const unreadCount = courseEvents.filter((e) => !e.isRead).length;

  const displayedEvents =
    filterMode === "unread"
      ? courseEvents.filter((e) => !e.isRead)
      : courseEvents;

  const handleMarkAllRead = () => {
    setEventsRead(courseEvents.map((e) => e.id), true);
  };

  const handleToggleRead = (id: string, currentRead: boolean) => {
    setEventsRead([id], !currentRead);
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Header & Filter Controls */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-bold text-textSecondary tracking-wider">
            COURSE ANNOUNCEMENTS · {displayedEvents.length}{" "}
            {displayedEvents.length === 1 ? "POST" : "POSTS"}
          </span>
          {unreadCount > 0 && (
            <span className="rounded-full bg-primary/15 text-primary px-2 py-0.5 text-[10px] font-bold">
              {unreadCount} unread
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {/* Filter Pills */}
          <div className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                filterMode === "all"
                  ? "bg-surface text-textPrimary shadow-sm font-bold"
                  : "text-textSecondary hover:text-textPrimary"
              )}
            >
              All ({courseEvents.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("unread")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                filterMode === "unread"
                  ? "bg-surface text-textPrimary shadow-sm font-bold"
                  : "text-textSecondary hover:text-textPrimary"
              )}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span
                  className={cn(
                    "flex h-4 min-w-4 px-1.5 items-center justify-center rounded-full text-[10px] font-bold",
                    filterMode === "unread"
                      ? "bg-today-band text-link"
                      : "bg-pressed/80 text-textSecondary"
                  )}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          {/* Mark all read button */}
          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-surface px-3 py-1.5 font-semibold text-textSecondary hover:bg-canvas disabled:opacity-50 disabled:pointer-events-none transition-colors shadow-2xs cursor-pointer text-xs"
          >
            <SoftCheckIcon className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Mark all read</span>
          </button>
        </div>
      </div>

      <AnnouncementAccessNotice access={access} />

      {/* Feed List */}
      {displayedEvents.length > 0 ? (
        <div className="space-y-3.5">
          {displayedEvents.map((evt) => {
            const relatedItem = evt.relatedItemId
              ? items.find((i) => i.id === evt.relatedItemId)
              : null;

            return (
              <div
                key={evt.id}
                className={cn(
                  "rounded-2xl border bg-surface p-5 space-y-3 text-xs shadow-2xs transition-colors",
                  !evt.isRead
                    ? "border-primary/40 bg-surface ring-1 ring-primary/10"
                    : "border-border/70"
                )}
              >
                {/* Header row: Author, Date, Provider, Unread badge, Read toggle */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-button-secondary border border-border/60 px-3 py-0.5 text-[11px] font-bold text-textPrimary">
                      {evt.author || "Course Instructor"}
                    </span>
                    <ProviderBadge provider={evt.source || provider} />
                    <span className="text-[11px] text-faint">
                      {format(new Date(evt.timestamp), "MMM d, yyyy · h:mm a")}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {!evt.isRead && (
                      <span className="flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-[10px] font-bold">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                        Unread
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleToggleRead(evt.id, evt.isRead)}
                      className="inline-flex items-center gap-1 text-[11px] text-textSecondary hover:text-textPrimary font-medium rounded-lg border border-border px-2.5 py-1 hover:bg-canvas transition-colors cursor-pointer"
                      title={evt.isRead ? "Mark as unread" : "Mark as read"}
                    >
                      <SoftMailIcon className="h-3 w-3" />
                      <span>{evt.isRead ? "Mark unread" : "Mark read"}</span>
                    </button>
                  </div>
                </div>

                {/* Announcement Title */}
                <h3 className="font-bold text-textPrimary text-sm sm:text-base leading-snug">
                  {evt.title}
                </h3>

                {/* Content Body */}
                <p className="text-[12px] leading-relaxed text-muted whitespace-pre-line">
                  {evt.content}
                </p>

                {/* Related Assignment Link */}
                {relatedItem && (
                  <div className="pt-2 border-t border-border/60">
                    <Link
                      href={`/work/${relatedItem.id}`}
                      className="inline-flex items-center gap-1.5 text-xs font-bold text-link hover:underline group"
                    >
                      <span>Related to: {relatedItem.title}</span>
                      <SoftArrowRightIcon className="h-3 w-3 group-hover:translate-x-0.5 transition-transform" />
                    </Link>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : courseEvents.length === 0 && access !== "available" ? null : (
        <div className="rounded-2xl border border-border/70 bg-surface p-10 text-center space-y-2 shadow-2xs">
          <KyuMascot pose="bell" size={48} className="mx-auto" />
          <p className="text-xs font-semibold text-textPrimary">
            {filterMode === "unread"
              ? "No unread announcements"
              : `No announcements for ${courseName || courseCode}`}
          </p>
          <p className="text-[11px] text-muted max-w-sm mx-auto">
            {filterMode === "unread"
              ? "All synchronized broadcasts for this course have been marked as read."
              : "New announcements from your instructor will appear here."}
          </p>
        </div>
      )}

      {/* Synchronized Notice Banner */}
      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3.5 text-xs text-muted shadow-2xs">
        <SoftShieldCheckIcon className="mt-0.5 h-4 w-4 shrink-0 text-link" />
        <p className="text-[11px] leading-relaxed">
          Submitted or returned events appear only after the LMS confirms synchronization. Local personal tasks do not trigger broadcast notifications.
        </p>
      </div>
    </div>
  );
}
