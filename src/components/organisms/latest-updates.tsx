"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { format } from "date-fns";
import {
  SoftArrowRightIcon,
  SoftChevronLeftIcon,
  SoftChevronRightIcon,
  SoftDocumentIcon,
} from "@/components/atoms";
import { cn } from "@/lib/utils";
import { sourceLabel } from "@/features/academic-items/provider-label";
import type { ActivityEvent } from "@/features/updates/types";
import type { AnnouncementAccess } from "@/features/updates/announcements";
import { AnnouncementAccessNotice } from "@/components/molecules/announcement-access-notice";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";

function subscribeViewport(callback: () => void) {
  const xl = window.matchMedia("(min-width: 1280px)");
  const md = window.matchMedia("(min-width: 768px)");
  xl.addEventListener("change", callback);
  md.addEventListener("change", callback);
  return () => {
    xl.removeEventListener("change", callback);
    md.removeEventListener("change", callback);
  };
}

function getVisibleColumns() {
  if (typeof window === "undefined") return 3;
  if (window.matchMedia("(min-width: 1280px)").matches) return 3;
  if (window.matchMedia("(min-width: 768px)").matches) return 2;
  return 1;
}

interface LatestUpdatesProps {
  events: ActivityEvent[];
  access?: AnnouncementAccess;
  className?: string;
  title?: string;
  subtitle?: string;
  viewAllHref?: string;
  courseHrefBuilder?: (courseId?: string) => string;
}

export function LatestUpdates({
  events,
  access = "available",
  className,
  title = "Latest Updates",
  subtitle = "Recent announcements from your courses.",
  viewAllHref = "/courses",
  courseHrefBuilder,
}: LatestUpdatesProps) {
  const [filter, setFilter] = useState<"unread" | "all">("unread");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipedRef = useRef(false);
  const setEventsRead = useAcademicStore((s) => s.setEventsRead);
  const courseColors = useThemeStore((s) => s.courseColors);
  const customCourseColors = useThemeStore((s) => s.customCourseColors);
  const workspaceTheme = useThemeStore((s) => s.workspaceTheme);
  const workspaceFrame = useThemeStore((s) => s.workspaceFrame);
  const isDark = useResolvedDarkMode();
  const visibleColumns = useSyncExternalStore(subscribeViewport, getVisibleColumns, () => 3);

  const toggleExpand = (id: string, e?: React.MouseEvent) => {
    if (swipedRef.current) return;
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (!expandedIds[id]) setEventsRead([id], true);
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const unreadCount = events.filter((e) => !e.isRead).length;

  // Opening a card marks it read; keep it in the Unread list until it is closed.
  const displayedEvents =
    filter === "unread" ? events.filter((e) => !e.isRead || expandedIds[e.id]) : events;
  const maxIndex = Math.max(0, displayedEvents.length - visibleColumns);
  const safeIndex = Math.min(currentIndex, maxIndex);
  const showCarouselControls = displayedEvents.length > visibleColumns;

  return (
    <section className={className}>
      {/* Section Header */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between mb-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold tracking-tight text-textPrimary transition-colors duration-300">
            {title}
          </h2>
          <p className="text-xs text-textSecondary font-medium transition-colors duration-300">
            {subtitle}
          </p>
        </div>

        {/* Filter Pills + Link to Updates Page + Compact Carousel Navigation */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-x-3 gap-y-2 min-w-0">
          <div className="inline-flex max-w-full items-center rounded-full bg-segment p-1 border border-border text-xs transition-colors duration-300 shrink-0">
            <button
              type="button"
              onClick={() => {
                setFilter("unread");
                setCurrentIndex(0);
              }}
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
              onClick={() => {
                setFilter("all");
                setCurrentIndex(0);
              }}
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

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href={viewAllHref}
              className="inline-flex min-h-[44px] md:min-h-0 items-center gap-1 text-xs font-semibold text-link hover:underline shrink-0 group transition-colors duration-300"
            >
              <span>View course updates</span>
              <SoftArrowRightIcon className="h-3.5 w-3.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>

            {showCarouselControls && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setCurrentIndex(Math.max(0, safeIndex - 1))}
                  disabled={safeIndex <= 0}
                  aria-label="Previous update"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-textSecondary shadow-2xs transition-colors hover:bg-canvas hover:text-textPrimary disabled:opacity-35 disabled:pointer-events-none cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <SoftChevronLeftIcon className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setCurrentIndex(Math.min(maxIndex, safeIndex + 1))}
                  disabled={safeIndex >= maxIndex}
                  aria-label="Next update"
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-surface text-textSecondary shadow-2xs transition-colors hover:bg-canvas hover:text-textPrimary disabled:opacity-35 disabled:pointer-events-none cursor-pointer focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <SoftChevronRightIcon className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        <AnnouncementAccessNotice access={access} />
        {displayedEvents.length === 0 && (events.length > 0 || access === "available") && (
          <div className="rounded-2xl border border-border/70 bg-surface p-5 shadow-2xs">
            <KyuEmptyState pose="bell" title={events.length ? "You’re all caught up" : "No announcements yet"}>
              <p>{events.length ? "Choose All to see announcements you have read." : "New announcements from your classes will appear here."}</p>
            </KyuEmptyState>
          </div>
        )}
      </div>

      {/* Responsive Updates Carousel (1 col mobile, 2 cols tablet, max 3 cols desktop) */}
      {displayedEvents.length > 0 && (
        <div
          className="w-full overflow-x-clip pt-2 pb-5 -mt-1 -mb-5 [--lu-cols:1] [--lu-gap:16px] sm:[--lu-gap:24px] md:[--lu-cols:2] xl:[--lu-cols:3] touch-pan-y"
          onTouchStart={(e) => {
            const touch = e.changedTouches[0];
            if (touch) touchStartRef.current = { x: touch.clientX, y: touch.clientY };
          }}
          onTouchEnd={(e) => {
            const start = touchStartRef.current;
            touchStartRef.current = null;
            const touch = e.changedTouches[0];
            if (!start || !touch) return;
            const dx = touch.clientX - start.x;
            const dy = touch.clientY - start.y;
            if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) {
              swipedRef.current = true;
              window.setTimeout(() => {
                swipedRef.current = false;
              }, 160);
              setCurrentIndex(
                dx < 0 ? Math.min(maxIndex, safeIndex + 1) : Math.max(0, safeIndex - 1)
              );
            }
          }}
        >
          <div
            className="flex w-full gap-[var(--lu-gap)] transition-transform duration-300 ease-out motion-reduce:transition-none will-change-transform"
            style={{
              transform: `translate3d(calc(-1 * ${safeIndex} * ((100% + var(--lu-gap)) / var(--lu-cols))), 0, 0)`,
            }}
          >
            {displayedEvents.map((event, index) => {
              const isCardVisible = index >= safeIndex && index < safeIndex + visibleColumns;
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

          const visuals = resolveCourseVisuals({
            course: {
              id: event.courseId || courseId,
              code: event.courseCode,
              name: event.courseName,
            },
            courseColors,
            customCourseColors,
            workspaceTheme,
            workspaceFrame,
            isDark,
          });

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
              tabIndex={isCardVisible ? 0 : -1}
              aria-hidden={!isCardVisible}
              onKeyDown={(e) => {
                // Enter on the Next link must follow the link, not toggle the card.
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleExpand(event.id);
                }
              }}
              style={{
                width: "calc((100% - (var(--lu-cols) - 1) * var(--lu-gap)) / var(--lu-cols))",
                ["--custom-front" as string]: visuals.folderPocketBg,
                ["--custom-back" as string]: visuals.folderBackBg,
                ["--f-title" as string]: visuals.titleHex,
                ["--f-copy" as string]: visuals.copyHex,
              }}
              className="group relative flex-none block min-w-0 transition-all duration-300 hover:-translate-y-1 cursor-pointer select-none"
              aria-expanded={isExpanded}
            >
              {/* 1. Top-Left Seamless Physical Folder Tab (zero bottom border/radius) */}
              <div className="flex min-w-0">
                <div className="relative z-10 -mb-px inline-flex max-w-full min-w-0 items-center rounded-t-xl rounded-b-none px-4 py-1.5 text-xs font-bold tracking-wide transition-colors bg-[var(--custom-back)] text-[var(--f-title)]">
                  <span className="truncate">{tabLabel}</span>
                </div>
              </div>

              {/* 2. Folder-Type Card Body: Solid Pastel Wash with Diffused Drop Shadow */}
              <div className="relative flex min-h-[168px] sm:min-h-[180px] flex-col justify-between rounded-2xl rounded-tl-none p-4 sm:p-5 shadow-md shadow-slate-200/60 dark:shadow-black/40 transition-all duration-300 hover:shadow-xl hover:shadow-slate-300/60 dark:hover:shadow-black/60 bg-[var(--custom-front)] text-[var(--f-title)]">
                <div className="flex items-start justify-between gap-3 sm:gap-4 min-w-0">
                  {/* Left: Metadata, Title, Description */}
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-bold tracking-tight block break-words line-clamp-2 text-[var(--f-copy)]">
                      {metaHeader}
                    </span>

                    <h3 className="mt-1.5 text-sm sm:text-base font-bold tracking-tight text-[var(--f-title)] leading-snug line-clamp-1 break-words transition-colors">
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
                      linePrimary={visuals.docLinePrimary}
                      lineSecondary="var(--paper-line)"
                      borderColor="transparent"
                    />
                  </div>
                </div>

                {/* Card Footer: Unread Indicator (Left) & Next Navigation Redirection Link (Right) */}
                <div
                  style={{ borderColor: visuals.dividerHex }}
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t pt-2.5"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs min-w-0">
                    <span
                      style={{ backgroundColor: event.isRead ? "rgba(0, 0, 0, 0.25)" : visuals.dotHex }}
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
                    href={
                      courseHrefBuilder
                        ? courseHrefBuilder(event.courseId)
                        : event.courseId
                        ? `/courses/${event.courseId}?tab=updates`
                        : "/courses"
                    }
                    onClick={(e) => {
                      e.stopPropagation();
                    }}
                    tabIndex={isCardVisible ? undefined : -1}
                    style={{
                      backgroundColor: visuals.badgeBgHex,
                      color: visuals.badgeTextHex,
                      borderColor: visuals.badgeBorderHex,
                    }}
                    className="group/next inline-flex min-h-[36px] md:min-h-0 shrink-0 items-center gap-1 rounded-full border px-3 md:px-2.5 py-1.5 md:py-1 text-[11px] font-bold shadow-2xs hover:scale-105 transition-all duration-200 cursor-pointer"
                    title="Open course updates"
                  >
                    <span>Next</span>
                    <SoftArrowRightIcon className="h-3 w-3 transition-transform duration-200 ease-out group-hover:translate-x-0.5 group-hover/next:translate-x-1" />
                  </Link>
                </div>
              </div>
            </div>
          );
        })}
          </div>
        </div>
      )}
    </section>
  );
}
