"use client";

import { useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { useAcademicStore } from "@/stores/academic-store";
import { ProviderBadge } from "@/components/atoms/provider-badge";
import { format } from "date-fns";
import {
  SoftBellIcon,
  SoftCheckIcon,
  SoftExternalLinkIcon,
  SoftBookIcon,
  SoftArrowRightIcon,
  SoftFileTextIcon,
  SoftShieldCheckIcon,
  SoftMailIcon,
  CourseCode,
} from "@/components/atoms";
import { cn } from "@/lib/utils";

export default function UpdatesPage() {
  const { events, markEventRead, items } = useAcademicStore();
  const [filterMode, setFilterMode] = useState<"all" | "unread">("all");
  const [selectedEventId, setSelectedEventId] = useState<string>(
    events[0]?.id || ""
  );

  const unreadCount = events.filter((e) => !e.isRead).length;

  const displayedEvents =
    filterMode === "unread" ? events.filter((e) => !e.isRead) : events;

  // Selected event (fallback to first displayed if selected one is hidden by filter)
  const currentEvent =
    events.find((e) => e.id === selectedEventId) || displayedEvents[0] || null;

  const handleSelectEvent = (id: string) => {
    setSelectedEventId(id);
    markEventRead(id);
  };

  const handleMarkAllRead = () => {
    events.forEach((e) => markEventRead(e.id));
  };

  const toggleCurrentRead = () => {
    if (!currentEvent) return;
    useAcademicStore.setState({
      events: events.map((e) =>
        e.id === currentEvent.id ? { ...e, isRead: !e.isRead } : e
      ),
    });
  };

  const relatedItem = currentEvent?.relatedItemId
    ? items.find((i) => i.id === currentEvent.relatedItemId)
    : null;

  return (
    <PageContainer className="space-y-4">
      {/* Header Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-4">
        <div>
          <div className="flex items-center gap-2">
            <SoftBellIcon className="h-5 w-5 text-[#265dad]" />
            <h1 className="text-xl font-bold tracking-tight text-gray-900 md:text-2xl">
              Updates & Announcements
            </h1>
          </div>
          <p className="mt-1 text-xs text-muted">
            Official broadcasts, revised requirements, and LMS synchronization events.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          {/* Segmented Filter: All vs Unread */}
          <div className="inline-flex items-center rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setFilterMode("all")}
              className={cn(
                "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer",
                filterMode === "all"
                  ? "bg-white text-gray-900 shadow-sm font-bold"
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              All ({events.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode("unread")}
              className={cn(
                "rounded-full px-3.5 py-1 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5",
                filterMode === "unread"
                  ? "bg-white text-gray-900 shadow-sm font-bold"
                  : "text-gray-500 hover:text-gray-900"
              )}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span
                  className={cn(
                    "flex h-4 min-w-4 px-1.5 items-center justify-center rounded-full text-[10px] font-bold",
                    filterMode === "unread"
                      ? "bg-blue-100 text-blue-900"
                      : "bg-slate-200/80 text-slate-700"
                  )}
                >
                  {unreadCount}
                </span>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:pointer-events-none transition-colors shadow-2xs cursor-pointer"
          >
            <SoftCheckIcon className="h-3.5 w-3.5" />
            <span>Mark all read</span>
          </button>
        </div>
      </div>

      {/* Synchronized Events Notice Banner */}
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 shadow-2xs">
        <SoftShieldCheckIcon className="h-4 w-4 text-[#265dad] shrink-0" />
        <span>
          Submitted or returned events appear only after the LMS confirms synchronization. Local personal tasks do not trigger broadcast notifications.
        </span>
      </div>

      {/* Two-Column Split Pane */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 min-h-[580px]">
        {/* Left Column: Announcements Feed List */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200/70 bg-white divide-y divide-slate-100 overflow-hidden flex flex-col shadow-2xs">
          <div className="p-3.5 bg-[#F9FAFB] border-b border-slate-200/70 text-xs font-semibold tracking-wider text-slate-500 flex items-center justify-between">
            <span>Synchronized Broadcasts</span>
            <span className="text-[11px] font-normal text-faint">
              {displayedEvents.length} items
            </span>
          </div>

          <div className="flex-1 overflow-y-auto max-h-[640px] divide-y divide-slate-100">
            {displayedEvents.length > 0 ? (
              displayedEvents.map((evt) => {
                const isSelected = currentEvent?.id === evt.id;
                return (
                  <button
                    key={evt.id}
                    type="button"
                    onClick={() => handleSelectEvent(evt.id)}
                    className={cn(
                      "w-full text-left p-4 transition-colors relative flex flex-col gap-1.5 focus:outline-hidden cursor-pointer",
                      isSelected
                        ? "bg-blue-50/60 border-l-4 border-l-[#265dad]"
                        : "hover:bg-slate-50/60",
                      !evt.isRead && !isSelected && "bg-blue-50/20"
                    )}
                  >
                    {/* Header row: Course badge, Source, Relative Time */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <CourseCode
                          code={evt.courseCode}
                          courseId={evt.courseId}
                          className="text-[11px] px-1.5 py-0.5"
                        />
                        <ProviderBadge provider={evt.source} />
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-[11px] text-faint">
                          {format(evt.timestamp, "MMM d, h:mm a")}
                        </span>
                        {!evt.isRead && (
                          <span
                            className="h-2 w-2 rounded-full bg-[#265dad] shrink-0"
                            title="Unread"
                          />
                        )}
                      </div>
                    </div>

                    {/* Announcement Title */}
                    <div className="font-semibold text-xs text-gray-900 leading-snug line-clamp-1">
                      {evt.title}
                    </div>

                    {/* Snippet */}
                    <p className="text-[11px] text-muted line-clamp-2 leading-relaxed">
                      {evt.content || "Click to view full announcement details."}
                    </p>
                  </button>
                );
              })
            ) : (
              <div className="py-16 text-center text-xs text-muted p-4">
                No announcements matching this filter.
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Reading Pane Detail View */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/70 bg-white p-6 shadow-2xs flex flex-col justify-between">
          {currentEvent ? (
            <div className="space-y-6">
              {/* Header block */}
              <div className="border-b border-slate-200/70 pb-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <CourseCode
                      code={currentEvent.courseCode}
                      courseId={currentEvent.courseId}
                      className="text-xs px-2 py-0.5 font-bold"
                    />
                    <span className="text-muted">·</span>
                    <span className="font-medium text-gray-900">
                      {currentEvent.courseName}
                    </span>
                    <span className="text-muted">·</span>
                    <ProviderBadge provider={currentEvent.source} />
                  </div>

                  {/* Read toggle */}
                  <button
                    type="button"
                    onClick={toggleCurrentRead}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-700 hover:text-gray-900 font-medium rounded-xl border border-slate-200 px-3 py-1 hover:bg-slate-50 transition-colors shadow-2xs cursor-pointer"
                  >
                    <SoftMailIcon className="h-3.5 w-3.5 text-slate-500" />
                    <span>{currentEvent.isRead ? "Mark as unread" : "Mark as read"}</span>
                  </button>
                </div>

                <h2 className="text-lg font-bold text-gray-900 leading-tight">
                  {currentEvent.title}
                </h2>

                <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span>
                    Posted by:{" "}
                    <strong className="text-gray-900">
                      {currentEvent.author || "Course Instructor"}
                    </strong>
                  </span>
                  <span>·</span>
                  <span>
                    {format(currentEvent.timestamp, "EEEE, MMMM d, yyyy 'at' h:mm a")}
                  </span>
                </div>
              </div>

              {/* Announcement Content Prose */}
              <div className="prose prose-sm text-xs leading-relaxed text-gray-900 space-y-4">
                <p className="whitespace-pre-line text-gray-800 leading-relaxed text-xs">
                  {currentEvent.content ||
                    "No detailed announcement body was provided by the LMS provider."}
                </p>
              </div>

              {/* Related Coursework Card */}
              {relatedItem && (
                <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4 space-y-2 shadow-2xs">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <SoftFileTextIcon className="h-3.5 w-3.5 text-[#265dad]" />
                      Related Coursework
                    </span>
                    {relatedItem.dueAt && (
                      <span className="text-[11px] font-medium text-muted">
                        Due {format(new Date(relatedItem.dueAt), "MMM d, h:mm a")}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div>
                      <h4 className="text-xs font-bold text-gray-900">
                        {relatedItem.title}
                      </h4>
                      <p className="text-[11px] text-muted mt-0.5 line-clamp-1">
                        {relatedItem.description}
                      </p>
                    </div>

                    <Link
                      href={`/work/${relatedItem.id}`}
                      className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#265dad] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#1e4a8a] shadow-2xs"
                    >
                      <span>View Coursework</span>
                      <SoftArrowRightIcon className="h-3 w-3" />
                    </Link>
                  </div>
                </div>
              )}

              {/* Action CTAs: external links */}
              <div className="pt-4 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <a
                    href={
                      currentEvent.source === "google_classroom"
                        ? "https://classroom.google.com"
                        : "https://teams.microsoft.com"
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-slate-50 transition-colors shadow-2xs"
                  >
                    <span>
                      Open in{" "}
                      {currentEvent.source === "google_classroom"
                        ? "Google Classroom"
                        : "Microsoft Teams"}
                    </span>
                    <SoftExternalLinkIcon className="h-3.5 w-3.5 text-slate-500" />
                  </a>

                  {currentEvent.courseId && (
                    <Link
                      href={`/courses/${currentEvent.courseId}`}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:text-gray-900 hover:bg-slate-50 transition-colors shadow-2xs"
                    >
                      <SoftBookIcon className="h-3.5 w-3.5" />
                      <span>Go to course page</span>
                    </Link>
                  )}
                </div>

                <span className="text-[11px] text-faint">
                  Direct sync via QCU institutional hub
                </span>
              </div>
            </div>
          ) : (
            <div className="flex h-full flex-col items-center justify-center py-20 text-center text-xs text-muted">
              <SoftBellIcon className="h-8 w-8 text-slate-300 mb-2" />
              <p className="font-semibold text-gray-900">No update selected</p>
              <p className="mt-1 text-faint">
                Select an announcement on the left to read its full contents.
              </p>
            </div>
          )}
        </div>
      </div>
    </PageContainer>
  );
}
