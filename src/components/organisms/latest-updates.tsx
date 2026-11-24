"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { SoftArrowRightIcon, SoftDocumentIcon } from "@/components/atoms";
import { cn } from "@/lib/utils";
import { sourceLabel } from "@/features/academic-items/provider-label";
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
  const customCourseColors = useThemeStore((s) => s.customCourseColors);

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
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between mb-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-textPrimary transition-colors duration-300">
            Latest Updates
          </h2>
          <p className="text-xs text-textSecondary font-medium transition-colors duration-300">
            Recent announcements from your courses.
          </p>
        </div>

        {/* Filter Pills + Link to Updates Page */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-x-3 gap-y-2 min-w-0">
          <div className="inline-flex max-w-full items-center rounded-full bg-segment p-1 border border-border text-xs transition-colors duration-300 shrink-0">
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={cn(
                "flex min-h-[36px] md:min-h-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                filter === "unread"
                  ? "bg-segment-on text-textPrimary shadow-sm font-bold"
                  : "bg-transparent text-textSecondary hover:text-textPrimary"
              )}
            >
              <span>Unread</span>
              {unreadCount > 0 && (
                <span
                  className={cn(
                    "flex h-4 min-w-4 items-center justify-center rounded-full px-1.5 text-[10px] font-bold",
                    filter === "unread"
                      ? "bg-today-band text-link border border-primary/20"
                      : "bg-canvas text-textTertiary"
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
                "min-h-[36px] md:min-h-0 rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                filter === "all"
                  ? "bg-segment-on text-textPrimary shadow-sm font-bold"
                  : "bg-transparent text-textSecondary hover:text-textPrimary"
              )}
            >
              All
            </button>
          </div>

          <Link
            href="/courses"
            className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1 text-xs font-semibold text-link hover:underline shrink-0 group transition-colors duration-300"
          >
            <span>View course updates</span>
            <SoftArrowRightIcon className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
          </Link>
        </div>
      </div>

      {/* 3-Column Updates Folder-Type Cards Grid with Solid Pastel Wash Binding */}
      <div className="grid grid-cols-1 gap-4 sm:gap-6 md:grid-cols-2 xl:grid-cols-3 pt-1 w-full transition-all duration-300 ease-in-out">
        {displayedEvents.map((event) => {
          const isNet = event.courseCode === "NET101";
          const isDSA = event.courseCode === "DSA" || event.courseCode === "DSA301";
          const isIM = event.courseCode === "IM201" || event.courseCode.toLowerCase().includes("info");
          const isPM = event.courseCode === "PM101" || event.courseCode.toLowerCase().includes("pm");
          const isOOP = event.courseCode === "OOP201" || event.courseCode.toLowerCase().includes("oop");

          const courseId =
            event.courseId ||
            (isNet
              ? "course-net101"
              : isIM
              ? "course-im201"
              : isDSA
              ? "course-dsa301"
              : isPM
              ? "course-pm101"
              : isOOP
              ? "course-oop201"
              : "course-net101");

          const defaultColorKey = isIM
            ? "teal"
            : isDSA
            ? "violet"
            : isPM
            ? "clay"
            : isOOP
            ? "graphite"
            : "campus-blue";
          const colorKey = courseColors[courseId] || defaultColorKey;
          const pastel = getPastelScheme(colorKey);
          const storeCustom =
            customCourseColors[courseId] ||
            customCourseColors[event.courseCode] ||
            (isIM ? customCourseColors["course-im201"] : undefined);

          const tabLabel = isIM
            ? "Info Mgmt"
            : isDSA
            ? "DSA"
            : isPM
            ? "Proj Mgmt"
            : isOOP
            ? "OOP"
            : event.courseCode;

          const metaHeader = `${event.courseName} · ${sourceLabel(event.source)}`;

          const postedDate = event.timestamp ? format(event.timestamp, "MMM d") : "Date unavailable";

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
              style={{
                ["--custom-front" as string]: storeCustom?.layer1,
                ["--custom-back" as string]: storeCustom?.layer2,
                ["--custom-text" as string]: storeCustom?.layer3,
              }}
              className="group relative block min-w-0 transition-all duration-300 hover:-translate-y-1 cursor-pointer select-none"
              aria-expanded={isExpanded}
            >
              {/* 1. Top-Left Seamless Physical Folder Tab (zero bottom border/radius) */}
              <div className="flex min-w-0">
                <div
                  style={{
                    ["--update-tab-bg" as string]: pastel.folderBackBg,
                    ["--update-tab-text" as string]: pastel.textHex,
                  }}
                  className="relative z-10 -mb-px inline-flex max-w-full min-w-0 items-center rounded-t-xl rounded-b-none px-4 py-1.5 text-xs font-bold tracking-wide transition-colors bg-[var(--custom-back,var(--update-tab-bg))] text-[var(--custom-text,var(--update-tab-text))]"
                >
                  <span className="truncate">{tabLabel}</span>
                </div>
              </div>

              {/* 2. Folder-Type Card Body: Solid Pastel Wash with Diffused Drop Shadow */}
              <div
                style={{
                  ["--update-card-bg" as string]: pastel.folderPocketBg,
                  ["--f-title" as string]: pastel.titleHex,
                  ["--f-copy" as string]: pastel.copyHex,
                  ["--f-ink" as string]: pastel.textHex,
                }}
                className="relative flex min-h-[168px] sm:min-h-[180px] flex-col justify-between rounded-2xl rounded-tl-none p-4 sm:p-5 shadow-md shadow-slate-200/60 dark:shadow-black/40 transition-all duration-300 hover:shadow-xl hover:shadow-slate-300/60 dark:hover:shadow-black/60 bg-[var(--custom-front,var(--update-card-bg))] text-[var(--custom-text,inherit)]"
              >
                <div className="flex items-start justify-between gap-3 sm:gap-4 min-w-0">
                  {/* Left: Metadata, Title, Description */}
                  <div className="flex-1 min-w-0">
                    <span
                      style={{ color: pastel.textHex }}
                      className="text-xs font-bold tracking-tight block break-words line-clamp-2"
                    >
                      {metaHeader}
                    </span>

                    <h3 className="mt-1.5 text-sm sm:text-base font-bold tracking-tight text-[var(--f-title)] leading-snug line-clamp-1 break-words group-hover:text-[var(--f-ink)] transition-colors">
                      {event.title}
                    </h3>
                    <p
                      className={cn(
                        "mt-1 text-xs text-[var(--f-copy)] leading-relaxed break-words transition-all duration-300",
                        isExpanded ? "line-clamp-none" : "line-clamp-2"
                      )}
                    >
                      {event.content}
                    </p>
                  </div>

                  {/* Right: Tactile Overlapping Paper Document Graphic */}
                  <div className="shrink-0">
                    <SoftDocumentIcon
                      linePrimary={pastel.docLinePrimary}
                      lineSecondary="var(--paper-line)"
                      borderColor="transparent"
                    />
                  </div>
                </div>

                {/* Card Footer: Unread Indicator (Left) & Next Navigation Redirection Link (Right) */}
                <div
                  style={{ borderColor: "rgba(0, 0, 0, 0.06)" }}
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs min-w-0">
                    <span
                      style={{ backgroundColor: event.isRead ? "rgba(0, 0, 0, 0.25)" : pastel.dotHex }}
                      className={cn("h-2 w-2 shrink-0 rounded-full", !event.isRead && "animate-pulse")}
                    />
                    <span className="font-bold text-xs text-[var(--f-title)]">
                      {event.isRead ? "Read" : "Unread"}
                    </span>
                    <span className="text-xs font-medium text-[var(--f-copy)]">
                      Posted {postedDate}
                    </span>
                  </div>

                  {/* Next Navigation Link - Redirects to course updates without triggering card expand */}
                  <Link
                    href={event.courseId ? `/courses/${event.courseId}?tab=updates` : "/courses"}
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    style={{
                      color: pastel.textHex,
                    }}
                    className="inline-flex min-h-[36px] md:min-h-0 shrink-0 items-center gap-1 rounded-full px-3 md:px-2.5 py-1.5 md:py-1 text-[11px] font-bold shadow-2xs bg-paper/90 hover:bg-paper hover:scale-105 transition-all duration-200 cursor-pointer"
                    title="Open course updates"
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
