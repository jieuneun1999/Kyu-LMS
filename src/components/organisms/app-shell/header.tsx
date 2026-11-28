"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  NavMoonIcon,
  NavSunIcon,
  SoftFolderIcon,
  SoftSearchIcon,
  SoftSparkleIcon,
} from "@/components/atoms";
import { WorkspaceSyncChip } from "@/components/molecules/workspace-sync-chip";
import { isInTeacherWorkspace } from "@/features/teaching/workspace-data";
import { useResolvedDarkMode } from "@/lib/course-pastels";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";

export function Header({
  canTeach = false,
  hasStudentCourses = true,
}: {
  canTeach?: boolean;
  hasStudentCourses?: boolean;
}) {
  const pathname = usePathname();
  const { setSearchOpen, aiDrawerOpen, setAIDrawerOpen } = useUIStore();
  const setColorMode = useThemeStore((s) => s.setColorMode);
  const isDark = useResolvedDarkMode();
  const inTeacherWorkspace = isInTeacherWorkspace(pathname, canTeach, hasStudentCourses);

  const getBreadcrumbs = () => {
    if (pathname === "/teacher") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">Teacher Home</span>
        </div>
      );
    }
    if (pathname === "/teacher/classes") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">My Classes</span>
        </div>
      );
    }
    if (pathname.startsWith("/teacher/classes/")) {
      const lectureMatch = pathname.match(/^\/teacher\/classes\/([^/]+)\/lectures\/[^/]+$/);
      if (lectureMatch) {
        return (
          <div className="flex items-center gap-1.5 text-xs text-textSecondary">
            <Link href="/teacher/classes" className="hover:text-textPrimary">
              &lt; My Classes
            </Link>
            <span className="text-textTertiary">/</span>
            <Link href={`/teacher/classes/${lectureMatch[1]}?tab=lectures`} className="hover:text-textPrimary">
              Classroom
            </Link>
            <span className="text-textTertiary">/</span>
            <span className="text-textPrimary font-medium">Lecture</span>
          </div>
        );
      }
      const activityMatch = pathname.match(/^\/teacher\/classes\/([^/]+)\/activities\/[^/]+$/);
      if (activityMatch) {
        return (
          <div className="flex items-center gap-1.5 text-xs text-textSecondary">
            <Link href="/teacher/classes" className="hover:text-textPrimary">
              &lt; My Classes
            </Link>
            <span className="text-textTertiary">/</span>
            <Link href={`/teacher/classes/${activityMatch[1]}?tab=activities`} className="hover:text-textPrimary">
              Classroom
            </Link>
            <span className="text-textTertiary">/</span>
            <span className="text-textPrimary font-medium">Submissions</span>
          </div>
        );
      }
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <Link href="/teacher/classes" className="hover:text-textPrimary">
            &lt; My Classes
          </Link>
          <span className="text-textTertiary">/</span>
          <span className="text-textPrimary font-medium">Classroom Workspace</span>
        </div>
      );
    }
    if (pathname === "/teacher/calendar") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">Calendar</span>
        </div>
      );
    }
    if (pathname === "/home") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">Home</span>
        </div>
      );
    }
    if (pathname === "/work") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">My Work</span>
        </div>
      );
    }
    if (pathname.startsWith("/work/")) {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <Link href="/work" className="hover:text-textPrimary">
            &lt; My Work
          </Link>
          <span className="text-textTertiary">/</span>
          <span className="truncate text-textPrimary font-medium">Assignment Detail</span>
        </div>
      );
    }
    if (pathname === "/courses" || pathname === "/teaching") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">{pathname === "/teaching" ? "Teaching" : "Courses"}</span>
        </div>
      );
    }
    if (pathname.startsWith("/courses/")) {
      const lectureMatch = pathname.match(/^\/courses\/([^/]+)\/lectures\/[^/]+$/);
      if (lectureMatch) {
        return (
          <div className="flex items-center gap-1.5 text-xs text-textSecondary">
            <Link href="/courses" className="hover:text-textPrimary">
              &lt; Courses
            </Link>
            <span className="text-textTertiary">/</span>
            <Link
              href={`/courses/${lectureMatch[1]}?tab=lectures`}
              className="hover:text-textPrimary"
            >
              Course Workspace
            </Link>
            <span className="text-textTertiary">/</span>
            <span className="text-textPrimary font-medium">Lecture</span>
          </div>
        );
      }
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <Link href="/courses" className="hover:text-textPrimary">
            &lt; Courses
          </Link>
          <span className="text-textTertiary">/</span>
          <span className="text-textPrimary font-medium">Course Workspace</span>
        </div>
      );
    }
    if (pathname === "/settings") {
      return (
        <div className="flex items-center gap-1.5 text-xs text-textSecondary">
          <span className="font-medium text-textPrimary">Kyu</span>
          <span className="text-textTertiary">/</span>
          <span className="text-textSecondary">Settings</span>
        </div>
      );
    }
    return (
      <div className="text-xs text-textSecondary">
        <span>Kyu</span>
      </div>
    );
  };

  return (
    <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center justify-between gap-1.5 sm:gap-2 border-b border-border bg-canvas/95 text-textPrimary px-2.5 sm:px-6 md:px-10 backdrop-blur-md transition-colors duration-300">
      {/* Desktop Breadcrumb */}
      <div className="hidden md:flex items-center gap-2.5 min-w-0">
        {getBreadcrumbs()}
        {inTeacherWorkspace && (
          <span className="inline-flex items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-textSecondary shrink-0">
            Teacher Workspace
          </span>
        )}
      </div>

      {/* Mobile Brand & Sync */}
      <div className="flex items-center gap-1.5 sm:gap-2 md:hidden min-w-0">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-text shadow-2xs">
          <SoftFolderIcon className="h-4 w-4" />
        </div>
        <span className="shrink-0 text-xs font-bold text-textPrimary">Kyu</span>
        <span aria-hidden="true" className="w-px h-4 bg-border/80 shrink-0" />
        <WorkspaceSyncChip variant="header" />
      </div>

      {/* Search Input Bar (Desktop: exact pill from Page 1) */}
      <div className="hidden md:flex items-center">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="group flex w-80 items-center justify-between rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs text-textTertiary transition-all hover:border-textSecondary hover:text-textSecondary focus-visible:outline-hidden"
        >
          <div className="flex items-center gap-2">
            <SoftSearchIcon className="h-3.5 w-3.5 text-textTertiary" />
            <span>{inTeacherWorkspace ? "Search classes, activities, updates..." : "Search courses, assignments, updates..."}</span>
          </div>
          <kbd className="rounded border border-border bg-surface px-1.5 py-0.5 text-[10px] font-mono text-textTertiary">
            Ctrl K
          </kbd>
        </button>
      </div>

      {/* Mobile Right Actions */}
      <div className="flex items-center gap-0 sm:gap-1 md:hidden shrink-0">
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="group min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg p-2 text-textSecondary hover:bg-canvas hover:text-textPrimary cursor-pointer"
          aria-label="Search"
        >
          <SoftSearchIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => setColorMode(isDark ? "light" : "dark")}
          className="group min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg p-2 text-textSecondary hover:bg-canvas hover:text-textPrimary transition-colors cursor-pointer"
          title={isDark ? "Switch to light mode" : "Switch to dark mode"}
          aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
        >
          {isDark ? (
            <NavSunIcon className="h-4 w-4" />
          ) : (
            <NavMoonIcon className="h-4 w-4" />
          )}
        </button>
        {!inTeacherWorkspace && (
          <button
            type="button"
            onClick={() => setAIDrawerOpen(!aiDrawerOpen)}
            aria-expanded={aiDrawerOpen}
            className="group min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg p-2 text-accent-primary hover:bg-canvas cursor-pointer"
            aria-label="Ask AI Assistant"
          >
            <SoftSparkleIcon className="h-4 w-4" />
          </button>
        )}
      </div>
    </header>
  );
}
