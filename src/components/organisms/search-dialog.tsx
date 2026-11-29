"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useUIStore } from "@/stores/ui-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useStudent } from "@/components/auth/student-provider";
import { isWorkItemDone } from "@/features/academic-items/work-status";
import {
  isInTeacherWorkspace,
  managedClassrooms,
  teacherActivities,
  teacherAnnouncements,
} from "@/features/teaching/workspace-data";
import {
  SoftSearchIcon,
  SoftCloseIcon,
  SoftClockIcon,
  SoftBookIcon,
  SoftCheckCircleIcon,
  SoftSparkleIcon,
  SoftBellIcon,
  SoftArrowRightIcon,
} from "@/components/atoms";
import Link from "next/link";
import { CourseCode } from "@/components/atoms/course-code";
import { cn } from "@/lib/utils";

const MAX_SEARCH_HISTORY = 8;
const MIN_SEARCH_HISTORY_LENGTH = 2;
const SEARCH_HISTORY_CHANGE_EVENT = "kyu-search-history-change";

function getSearchHistoryKey(studentId: string): string {
  return `kyu-search-history:${studentId}`;
}

function normalizeHistoryEntries(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== "string") continue;
    const trimmed = entry.trim();
    if (trimmed.length < MIN_SEARCH_HISTORY_LENGTH) continue;
    const lowered = trimmed.toLowerCase();
    if (seen.has(lowered)) continue;
    seen.add(lowered);
    result.push(trimmed);
    if (result.length >= MAX_SEARCH_HISTORY) break;
  }
  return result;
}

function readSearchHistory(studentId: string): string[] {
  try {
    if (typeof window === "undefined") return [];
    const raw = window.localStorage.getItem(getSearchHistoryKey(studentId));
    if (!raw) return [];
    return normalizeHistoryEntries(JSON.parse(raw));
  } catch {
    return [];
  }
}

function readSearchHistorySnapshot(studentId: string): string {
  return JSON.stringify(readSearchHistory(studentId));
}

function subscribeToSearchHistory(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", onStoreChange);
  window.addEventListener(SEARCH_HISTORY_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", onStoreChange);
    window.removeEventListener(SEARCH_HISTORY_CHANGE_EVENT, onStoreChange);
  };
}

function writeSearchHistory(studentId: string, entries: string[]): void {
  try {
    if (typeof window === "undefined") return;
    const key = getSearchHistoryKey(studentId);
    if (entries.length === 0) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, JSON.stringify(entries));
    }
    window.dispatchEvent(new Event(SEARCH_HISTORY_CHANGE_EVENT));
  } catch {
    // Ignore storage errors in SSR, restricted, or private browsing contexts.
  }
}

export function SearchDialog() {
  const { searchOpen, setSearchOpen } = useUIStore();
  const student = useStudent();

  // Keyboard shortcut Ctrl+K & Escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(!searchOpen);
      }
      if (e.key === "Escape" && searchOpen) {
        e.preventDefault();
        setSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [searchOpen, setSearchOpen]);

  if (!searchOpen) return null;

  return <SearchDialogPanel key={student.id} studentId={student.id} />;
}

function SearchDialogPanel({ studentId }: { studentId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const student = useStudent();
  const { setSearchOpen, openAIWithContext } = useUIStore();
  const assistantEnabled = useUIStore(state => state.assistantEnabled);
  const { items, courses, events } = useAcademicStore();
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const isTeacherMode = isInTeacherWorkspace(
    pathname,
    student.canTeach,
    student.hasStudentCourses
  );
  const scopedItems = isTeacherMode ? teacherActivities(items, courses) : items;
  const scopedCourses = isTeacherMode ? managedClassrooms(courses) : courses;
  const scopedEvents = isTeacherMode ? teacherAnnouncements(events, courses) : events;

  const historySnapshot = useSyncExternalStore(
    subscribeToSearchHistory,
    () => readSearchHistorySnapshot(studentId),
    () => "[]"
  );
  const history = useMemo(
    () => normalizeHistoryEntries(JSON.parse(historySnapshot)),
    [historySnapshot]
  );

  // Click-outside listener (mousedown) to cleanly close search modal
  useEffect(() => {
    const handleMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [setSearchOpen]);

  const q = query.trim().toLowerCase();

  const filteredItems = q
    ? scopedItems.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.courseCode.toLowerCase().includes(q)
      )
    : scopedItems.slice(0, 3);

  const filteredCourses = q
    ? scopedCourses.filter(
        (course) =>
          course.name.toLowerCase().includes(q) ||
          course.code.toLowerCase().includes(q)
      )
    : scopedCourses;

  const filteredEvents = q
    ? scopedEvents.filter(
        (event) =>
          event.title.toLowerCase().includes(q) ||
          event.courseCode.toLowerCase().includes(q)
      )
    : [];

  const itemHref = (item: (typeof scopedItems)[number]) =>
    isTeacherMode
      ? `/teacher/classes/${item.courseId}/activities/${item.id}`
      : `/work/${item.id}`;
  const courseHref = (courseId: string) =>
    isTeacherMode ? `/teacher/classes/${courseId}` : `/courses/${courseId}`;
  const announcementHref = (courseId?: string) =>
    isTeacherMode
      ? (courseId ? `/teacher/classes/${courseId}?tab=announcements` : "/teacher/classes")
      : (courseId ? `/courses/${courseId}?tab=updates` : "/courses");

  const navTargets: string[] = !q
    ? []
    : [
        ...filteredItems.map(itemHref),
        ...filteredCourses.map((c) => courseHref(c.id)),
        ...filteredEvents.map((evt) => announcementHref(evt.courseId)),
      ];

  const saveSearchTerm = (rawTerm: string) => {
    const trimmed = rawTerm.trim();
    if (trimmed.length < MIN_SEARCH_HISTORY_LENGTH) return;
    const prev = readSearchHistory(studentId);
    const lowered = trimmed.toLowerCase();
    const next = [
      trimmed,
      ...prev.filter((entry) => entry.toLowerCase() !== lowered),
    ].slice(0, MAX_SEARCH_HISTORY);
    writeSearchHistory(studentId, next);
  };

  const removeHistoryItem = (termToRemove: string) => {
    const prev = readSearchHistory(studentId);
    const next = prev.filter((entry) => entry !== termToRemove);
    writeSearchHistory(studentId, next);
  };

  const clearHistory = () => {
    writeSearchHistory(studentId, []);
  };

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && navTargets.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % navTargets.length);
      return;
    }
    if (e.key === "ArrowUp" && navTargets.length > 0) {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? navTargets.length - 1 : prev - 1));
      return;
    }
    if (e.key === "Enter") {
      if (query.trim().length >= MIN_SEARCH_HISTORY_LENGTH) {
        saveSearchTerm(query);
      }
      if (activeIndex >= 0 && navTargets[activeIndex]) {
        e.preventDefault();
        const target = navTargets[activeIndex];
        setSearchOpen(false);
        router.push(target);
      }
    }
  };

  const handleSelectHistoryTerm = (term: string) => {
    setQuery(term);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleResultNavigate = () => {
    if (query.trim().length >= MIN_SEARCH_HISTORY_LENGTH) {
      saveSearchTerm(query);
    }
    setSearchOpen(false);
  };

  const handleAskAI = () => {
    if (query.trim().length >= MIN_SEARCH_HISTORY_LENGTH) {
      saveSearchTerm(query);
    }
    setSearchOpen(false);
    openAIWithContext({
      title: `Query: "${query.trim()}"`,
    });
  };

  const itemBaseIndex = 0;
  const courseBaseIndex = filteredItems.length;
  const eventBaseIndex = filteredItems.length + filteredCourses.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Search workspace"
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink/30 p-3 pt-6 sm:p-4 sm:pt-16 backdrop-blur-xs"
    >
      <div
        ref={containerRef}
        className="w-full max-w-xl rounded-2xl sm:rounded-3xl border border-hairline bg-surface shadow-2xl overflow-hidden flex flex-col max-h-[85dvh] animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-2.5 sm:gap-3 border-b border-hairline px-4 py-3 sm:px-5 sm:py-4 bg-canvas/40">
          <SoftSearchIcon className="h-4 w-4 shrink-0 text-link" />
          <input
            ref={inputRef}
            type="text"
            placeholder={isTeacherMode ? "Search classes, activities, announcements..." : "Search courses, work, updates..."}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(-1);
            }}
            onKeyDown={handleInputKeyDown}
            autoFocus
            className="min-w-0 flex-1 bg-transparent text-base sm:text-sm text-ink placeholder:text-faint focus:outline-hidden"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 shrink-0 items-center justify-center rounded-lg p-1.5 sm:p-1 text-faint hover:bg-canvas hover:text-ink transition-colors cursor-pointer"
            aria-label="Close search"
          >
            <SoftCloseIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Results Container */}
        <div className="flex-1 overflow-y-auto custom-scrollbar overscroll-contain p-3 space-y-4">
          {/* Ask AI prompt action (students only) */}
          {!isTeacherMode && assistantEnabled && query.trim().length > 0 && (
            <button
              type="button"
              onClick={handleAskAI}
              className="flex w-full min-h-[44px] items-center justify-between gap-2.5 rounded-xl border border-primary/20 bg-today-band/60 px-3.5 py-2.5 text-left text-xs text-ink transition-colors hover:bg-today-band/90 group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-text">
                  <SoftSparkleIcon className="h-3.5 w-3.5" />
                </div>
                <span className="min-w-0 break-words">
                  Ask AI assistant about{" "}
                  <strong className="text-link font-semibold">
                    &ldquo;{query.trim()}&rdquo;
                  </strong>
                </span>
              </div>
              <SoftArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-link transition-transform group-hover:translate-x-0.5" />
            </button>
          )}

          {/* Recent searches (when query is empty and history exists) */}
          {query.trim() === "" && history.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 py-1">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">
                  Recent searches
                </p>
                <button
                  type="button"
                  onClick={clearHistory}
                  className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-danger transition-colors hover:bg-danger-bg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-danger/40 cursor-pointer"
                >
                  Clear history
                </button>
              </div>
              <div className="mt-1 space-y-1">
                {history.map((term) => (
                  <div
                    key={term}
                    className="flex min-h-[44px] items-center gap-1 rounded-lg px-1.5 py-1 transition-colors hover:bg-canvas"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectHistoryTerm(term)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 rounded-md px-1.5 py-1.5 text-left text-xs text-ink focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary/40 cursor-pointer"
                    >
                      <SoftClockIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-medium truncate">{term}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove "${term}" from search history`}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeHistoryItem(term);
                      }}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-danger transition-colors hover:bg-danger-bg focus:outline-hidden focus-visible:ring-2 focus-visible:ring-danger/40 cursor-pointer"
                    >
                      <SoftCloseIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Academic items */}
          {filteredItems.length > 0 && (
            <div>
              <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-muted">
                {isTeacherMode ? (q ? "Classroom Activities" : "Recent Activities") : (q ? "Assignments & Coursework" : "Recent Coursework")}
              </p>
              <div className="mt-1 space-y-1">
                {filteredItems.map((item, idx) => (
                  <Link
                    key={item.id}
                    href={itemHref(item)}
                    onClick={handleResultNavigate}
                    className={cn(
                      "flex min-h-[44px] items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors hover:bg-canvas",
                      q && activeIndex === itemBaseIndex + idx && "bg-canvas"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <SoftCheckCircleIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-medium text-ink truncate">
                        {item.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CourseCode code={item.courseCode} courseId={item.courseId} />
                      <span className="text-[10px] text-faint">
                        {isTeacherMode ? "Activity" : isWorkItemDone(item) ? "Done" : "To do"}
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
                {isTeacherMode ? "Managed Classrooms" : "Courses & Workspaces"}
              </p>
              <div className="mt-1 space-y-1">
                {filteredCourses.map((course, idx) => (
                  <Link
                    key={course.id}
                    href={courseHref(course.id)}
                    onClick={handleResultNavigate}
                    className={cn(
                      "flex min-h-[44px] items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors hover:bg-canvas",
                      q && activeIndex === courseBaseIndex + idx && "bg-canvas"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <SoftBookIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-medium text-ink truncate">{course.name}</span>
                    </div>
                    <span className="font-mono text-[11px] font-semibold text-faint shrink-0">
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
                {filteredEvents.map((evt, idx) => (
                  <Link
                    key={evt.id}
                    href={announcementHref(evt.courseId)}
                    onClick={handleResultNavigate}
                    className={cn(
                      "flex min-h-[44px] items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs transition-colors hover:bg-canvas",
                      q && activeIndex === eventBaseIndex + idx && "bg-canvas"
                    )}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <SoftBellIcon className="h-3.5 w-3.5 shrink-0 text-muted" />
                      <span className="font-medium text-ink truncate">
                        {evt.title}
                      </span>
                    </div>
                    <CourseCode code={evt.courseCode} courseId={evt.courseId} className="shrink-0" />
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

        {/* Footer info */}
        <div className="hidden sm:flex flex-wrap items-center justify-between gap-2 border-t border-hairline px-4 py-2.5 text-[11px] text-faint bg-canvas/30">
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
