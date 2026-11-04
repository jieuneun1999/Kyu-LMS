"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { SoftArrowRightIcon, SoftDocumentIcon, SoftFolderTabSvg } from "@/components/atoms";
import { cn } from "@/lib/utils";
import type { ActivityEvent } from "@/features/updates/types";
import { useThemeStore } from "@/stores/theme-store";
import { getPastelScheme } from "@/lib/course-pastels";

interface LatestUpdatesProps {
  events: ActivityEvent[];
  className?: string;
}

export function LatestUpdates({ events, className }: LatestUpdatesProps) {
  const [filter, setFilter] = useState<"unread" | "all">("unread");
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const courseColors = useThemeStore((s) => s.courseColors);

  const toggleExpand = (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const unreadCount = events.filter((e) => !e.isRead).length;

  const displayedEvents =
    filter === "unread" ? events.filter((e) => !e.isRead) : events;

  return (
    <section className={className}>
      {/* Section Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-3">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-ink">
            Latest Updates
          </h2>
          <p className="text-xs text-muted font-medium">
            Recent announcements from your courses.
          </p>
        </div>

        {/* Filter Pills + Link to Updates Page */}
        <div className="flex items-center gap-3">
          <div className="inline-flex items-center rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60 text-xs">
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={cn(
                "flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                filter === "unread"
                  ? "bg-white text-gray-900 shadow-sm font-bold"
                  : "bg-transparent text-gray-500 hover:text-gray-800"
              )}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span
                  className={cn(
                    "flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                    filter === "unread"
                      ? "bg-[#EFF6FF] text-blue-900 border border-blue-200/60"
                      : "bg-slate-200/70 text-slate-700"
                  )}
                >
                  {unreadCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={cn(
                "rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer",
                filter === "all"
                  ? "bg-white text-gray-900 shadow-sm font-bold"
                  : "bg-transparent text-gray-500 hover:text-gray-800"
              )}
            >
              All
            </button>
          </div>

          <Link
            href="/updates"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#265dad] hover:underline shrink-0"
          >
            <span>View updates</span>
            <SoftArrowRightIcon className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* 3-Column Updates Folder-Type Cards Grid with Dynamic Pastel Wash Binding */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3 pt-1 w-full transition-all duration-300 ease-in-out">
        {displayedEvents.map((event) => {
          const isNet = event.courseCode === "NET101";
          const courseId =
            event.courseId ||
            (event.courseCode === "NET101"
              ? "course-net101"
              : event.courseCode === "IM201" || event.courseCode.toLowerCase().includes("info")
              ? "course-im201"
              : event.courseCode === "DSA301" || event.courseCode === "DSA"
              ? "course-dsa301"
              : "course-net101");

          const colorKey = courseColors[courseId] || "campus-blue";
          const pastel = getPastelScheme(colorKey);
          const tabLabel =
            event.courseCode === "IM201"
              ? "Info Mgmt"
              : event.courseCode === "DSA301"
              ? "DSA"
              : event.courseCode;
          const isExpanded = !!expandedIds[event.id];

          return (
            <div
              key={event.id}
              onClick={() => toggleExpand(event.id)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleExpand(event.id);
                }
              }}
              className="group relative block transition-all duration-200 hover:-translate-y-0.5 cursor-pointer select-none"
              aria-expanded={isExpanded}
            >
              {/* 1. Top-Left Seamless Physical Folder Tab */}
              <div className="flex">
                <SoftFolderTabSvg
                  label={tabLabel}
                  bgColor={pastel.cardBgHex}
                  borderColor={pastel.borderHex}
                  textColor={pastel.textHex}
                />
              </div>

              {/* 2. Folder-Type Card Body: Full-Body Pastel Wash with Seamless Top Integration */}
              <div
                style={{
                  backgroundColor: pastel.cardBgHex,
                  borderColor: pastel.borderHex,
                }}
                className={cn(
                  "relative flex min-h-[180px] flex-col justify-between rounded-2xl rounded-tl-none border p-5 shadow-xs transition-all duration-300 hover:shadow-md",
                  pastel.cardBorderHover
                )}
              >
                <div className="flex items-start justify-between gap-4">
                  {/* Left: Metadata, Title, Description */}
                  <div className="flex-1 min-w-0">
                    <span
                      style={{ color: pastel.textHex }}
                      className="text-xs font-semibold tracking-tight block"
                    >
                      {isNet
                        ? "Networking Fundamentals · Teams · Demo"
                        : "Information Management · Classroom · Demo"}
                    </span>

                    <h3 className="mt-1.5 text-sm sm:text-base font-bold tracking-tight text-gray-900 group-hover:text-ink transition-colors leading-snug line-clamp-1">
                      {event.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-1 text-xs text-gray-700 leading-relaxed transition-all duration-300",
                        isExpanded ? "line-clamp-none" : "line-clamp-2"
                      )}
                    >
                      {event.content ||
                        (isNet
                          ? "Updated steps for the static routing lab, including the topology and the addressing table."
                          : "Sample databases and practice queries are ready ahead of the SQL exercise.")}
                    </p>
                  </div>

                  {/* Right: Tactile Overlapping Paper Document Graphic with Course-Tinted Horizontal Lines */}
                  <SoftDocumentIcon
                    linePrimary={pastel.docLinePrimary}
                    lineSecondary={pastel.docLineSecondary}
                    borderColor={pastel.borderHex}
                  />
                </div>

                {/* Card Footer: Unread Indicator (Left) & Next Navigation Redirection Link (Right) */}
                <div
                  style={{ borderColor: `${pastel.borderHex}99` }}
                  className="mt-3 flex items-center justify-between border-t pt-2.5"
                >
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      style={{ backgroundColor: event.isRead ? "#94A3B8" : pastel.dotHex }}
                      className={cn("h-2 w-2 rounded-full", !event.isRead && "animate-pulse")}
                    />
                    <span
                      style={{ color: pastel.textHex }}
                      className="font-bold text-xs"
                    >
                      {event.isRead ? "Read" : "Unread"}
                    </span>
                    <span
                      style={{ color: `${pastel.textHex}B3` }}
                      className="text-xs font-medium"
                    >
                      Posted {event.timestamp ? format(event.timestamp, "MMM d") : (isNet ? "Oct 24" : "Oct 23")}
                    </span>
                  </div>

                  {/* Next Navigation Link - Redirects to /updates without triggering card expand */}
                  <Link
                    href="/updates"
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    style={{
                      backgroundColor: "rgba(255, 255, 255, 0.8)",
                      borderColor: `${pastel.borderHex}CC`,
                      color: pastel.textHex,
                    }}
                    className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold shadow-2xs hover:bg-white hover:scale-105 transition-all duration-200 cursor-pointer"
                    title="View updates"
                  >
                    <span>Next</span>
                    <SoftArrowRightIcon className="h-3 w-3 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
