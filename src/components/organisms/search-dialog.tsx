"use client";

import { useEffect, useRef, useState } from "react";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import {
  SoftSearchIcon,
  SoftCloseIcon,
  SoftBookIcon,
  SoftCheckCircleIcon,
  SoftSparkleIcon,
  SoftBellIcon,
  SoftArrowRightIcon,
} from "@/components/atoms";
import Link from "next/link";
import { CourseCode } from "@/components/atoms/course-code";

export function SearchDialog() {
  const { searchOpen, setSearchOpen, openAIWithContext } = useUIStore();
  const { items, courses, events } = useAcademicStore();
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Keyboard shortcut Ctrl+K
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
      if (e.key === "Escape" && searchOpen) {
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchOpen, setSearchOpen]);

  // Click-outside listener (mousedown) to cleanly close search dropdown/frame
  useEffect(() => {
    if (!searchOpen) return;
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [searchOpen, setSearchOpen]);

  if (!searchOpen) return null;

  const q = query.trim().toLowerCase();

  const filteredItems = q
    ? items.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.courseCode.toLowerCase().includes(q)
      )
    : items.slice(0, 3);

  const filteredCourses = q
    ? courses.filter(
        (course) =>
          course.name.toLowerCase().includes(q) ||
          course.code.toLowerCase().includes(q)
      )
    : courses;

  const filteredEvents = q
    ? events.filter(
        (event) =>
          event.title.toLowerCase().includes(q) ||
          event.courseCode.toLowerCase().includes(q)
      )
    : [];

  const handleAskAI = () => {
    setSearchOpen(false);
    openAIWithContext({
      title: `Query: "${query.trim()}"`,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 p-4 pt-16 backdrop-blur-xs">
      <div
        ref={containerRef}
        className="w-full max-w-xl rounded-3xl border border-hairline bg-surface shadow-2xl overflow-hidden flex flex-col max-h-[80vh] animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Search Input Bar (Baseline Page 9) */}
        <div className="flex items-center gap-3 border-b border-hairline px-5 py-4 bg-canvas/40">
          <SoftSearchIcon className="h-4 w-4 shrink-0 text-link" />
          <input
            type="text"
            placeholder="Search assignments, courses, updates, rubrics..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
            className="flex-1 bg-transparent text-sm text-ink placeholder:text-faint focus:outline-hidden"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="rounded-md p-1 text-faint hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
            aria-label="Close search"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Results Container */}
        <div className="flex-1 overflow-y-auto p-3 space-y-4">
          {/* Ask AI prompt action (Page 9 Baseline feature) */}
          {query.trim().length > 0 && (
            <button
              type="button"
              onClick={handleAskAI}
              className="flex w-full items-center justify-between rounded-xl border border-primary/20 bg-today-band/60 px-3.5 py-2.5 text-xs text-ink transition-colors hover:bg-today-band/90 group cursor-pointer"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-md bg-primary text-primary-text">
                  <SoftSparkleIcon className="h-3.5 w-3.5" />
                </div>
                <span>
                  Ask AI assistant about{" "}
                  <strong className="text-link font-semibold">
                    &ldquo;{query.trim()}&rdquo;
                  </strong>
                </span>
              </div>
              <SoftArrowRightIcon className="h-3.5 w-3.5 text-link transition-transform group-hover:translate-x-0.5" />
            </button>
          )}

          {/* Academic items */}
          {filteredItems.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {q ? "Assignments & Coursework" : "Recent Coursework"}
              </p>
              <div className="mt-1 space-y-1">
                {filteredItems.map((item) => (
                  <Link
                    key={item.id}
                    href={`/work/${item.id}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors hover:bg-canvas"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SoftCheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-medium text-ink truncate">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CourseCode code={item.courseCode} />
                      <span className="text-[10px] text-faint">
                        {item.personalProgress === "done" ? "Done" : "Pending"}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Courses */}
          {filteredCourses.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Courses & Workspaces
              </p>
              <div className="mt-1 space-y-1">
                {filteredCourses.map((course) => (
                  <Link
                    key={course.id}
                    href={`/courses/${course.id}`}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors hover:bg-canvas"
                  >
                    <div className="flex items-center gap-2.5">
                      <SoftBookIcon className="h-3.5 w-3.5 text-muted" />
                      <span className="font-medium text-ink">{course.name}</span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-faint">
                      {course.code}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Updates / Announcements */}
          {filteredEvents.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                Announcements
              </p>
              <div className="mt-1 space-y-1">
                {filteredEvents.map((evt) => (
                  <Link
                    key={evt.id}
                    href={evt.courseId ? `/courses/${evt.courseId}?tab=updates` : "/courses"}
                    onClick={() => setSearchOpen(false)}
                    className="flex items-center justify-between rounded-lg px-3 py-2 text-xs transition-colors hover:bg-canvas"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <SoftBellIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-medium text-ink truncate">
                        {evt.title}
                      </span>
                    </div>
                    <CourseCode code={evt.courseCode} />
                  </Link>
                ))}
              </div>
            </div>
          )}

          {filteredItems.length === 0 &&
            filteredCourses.length === 0 &&
            filteredEvents.length === 0 && (
              <div className="py-10 text-center text-xs text-muted">
                No matching assignments, courses, or announcements found.
              </div>
            )}
        </div>

        {/* Footer info (Page 9 Baseline) */}
        <div className="flex items-center justify-between border-t border-hairline px-4 py-2.5 text-[11px] text-faint bg-canvas/30">
          <span>Navigate with arrows or mouse</span>
          <div className="flex items-center gap-2">
            <kbd className="rounded border border-hairline bg-surface px-1.5 py-0.5 font-mono text-[10px]">
              ESC
            </kbd>
            <span>to close</span>
          </div>
        </div>
      </div>
    </div>
  );
}
