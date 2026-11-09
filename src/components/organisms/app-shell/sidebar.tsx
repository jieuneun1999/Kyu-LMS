"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  SoftFolderIcon,
  SoftSparkleIcon,
  SoftPlusIcon,
  SoftBellIcon,
  SoftHomeIcon,
  SoftTaskIcon,
  SoftChevronDownIcon,
  SoftChevronsLeftIcon,
  SoftSunIcon,
  SoftMoonIcon,
} from "@/components/atoms";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";
import { useThemeStore } from "@/stores/theme-store";
import { useAcademicStore } from "@/stores/academic-store";
import { DEMO_STUDENT } from "@/lib/constants";
import { getPastelScheme } from "@/lib/course-pastels";

export function Sidebar() {
  const pathname = usePathname();
  const {
    sidebarOpen,
    toggleSidebar,
    coursesOpen,
    setCoursesOpen,
    toggleCoursesOpen,
    setTaskSheetOpen,
    openAIWithContext,
  } = useUIStore();
  const { colorMode, setColorMode, courseColors } = useThemeStore();
  const { items, events, courses } = useAcademicStore();

  // Rehydrate persisted courses dropdown state and ensure it stays open if currently on a course sub-route
  useEffect(() => {
    try {
      const saved = localStorage.getItem("qcu-courses-open");
      if (saved !== null) {
        setCoursesOpen(saved === "true");
      }
    } catch {}
  }, [setCoursesOpen]);

  useEffect(() => {
    // If user navigates to any course page or sub-branch, ensure courses folder tree is expanded
    if (pathname.startsWith("/courses") && !coursesOpen) {
      setCoursesOpen(true);
    }
  }, [pathname, coursesOpen, setCoursesOpen]);

  const unreadCount = events.filter((e) => !e.isRead).length;
  const pendingCount = items.filter((i) => i.personalProgress !== "done").length;

  const toggleColorMode = () => {
    setColorMode(colorMode === "dark" ? "light" : "dark");
  };

  const getCourseSidebarLabel = (course: { code: string; name: string }) => {
    if (course.code === "NET101") return "NET101";
    if (course.code === "IM201") return "Information Management";
    if (course.code === "DSA301") return "DSA";
    return course.name || course.code;
  };

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden md:flex select-none pointer-events-none">
      {/* 1. Distinct Narrow Vertical Column: Far-Left App Tray with Solid Ultra-Light Gray Background */}
      <div className="pointer-events-auto flex flex-col justify-between items-center w-14 shrink-0 h-full py-3.5 z-30 bg-ground border-r border-rail-border transition-colors duration-300">
        {/* Top: Utility Action Stack (surface buttons on the theme ground) */}
        <div className="flex flex-col items-center gap-3">
          {/* 1. The Folder toggle icon (squared button aesthetic) */}
          <button
            type="button"
            onClick={toggleSidebar}
            className={cn(
              "flex h-10 w-10 aspect-square items-center justify-center rounded-xl transition-all duration-300 cursor-pointer shadow-sm hover:scale-105 active:scale-95",
              sidebarOpen
                ? "bg-primary text-primary-text shadow-spot/30"
                : "bg-surface text-link border border-rail-border hover:bg-hover"
            )}
            title={sidebarOpen ? "Collapse navigation panel" : "Expand navigation panel"}
          >
            <SoftFolderIcon className="h-5 w-5" />
          </button>

          {/* 2. The Sparkle icon (inside a pure white squared button with shadow-sm) */}
          <button
            type="button"
            onClick={() => openAIWithContext(null)}
            className="group flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted hover:text-link border border-rail-border transition-colors duration-300 cursor-pointer shadow-sm"
            title="Ask AI Assistant"
          >
            <SoftSparkleIcon className="h-4.5 w-4.5" />
          </button>

          {/* 3. The Plus (+) icon (inside a pure white squared button with shadow-sm) */}
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="group flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted border border-rail-border transition-colors duration-300 cursor-pointer shadow-sm"
            title="New Personal Task"
          >
            <SoftPlusIcon className="h-4.5 w-4.5" />
          </button>

          {/* 4. The Bell / Notifications icon (inside a pure white squared button with shadow-sm) */}
          <Link
            href="/updates"
            title={`Updates (${unreadCount})`}
            className="group relative flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted border border-rail-border transition-colors duration-300 shadow-sm"
          >
            <SoftBellIcon className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-spot ring-2 ring-surface" />
            )}
          </Link>
        </div>

        {/* Bottom Utility Icons: Theme Toggle & User Avatar Profile in Pure White Squared Buttons */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={toggleColorMode}
            className="group flex h-9 w-9 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted hover:text-ink border border-rail-border shadow-sm transition-colors duration-300 cursor-pointer"
            title={`Switch to ${colorMode === "dark" ? "Light" : "Dark"} mode`}
          >
            {colorMode === "dark" ? (
              <SoftSunIcon className="h-4.5 w-4.5 text-warning" />
            ) : (
              <SoftMoonIcon className="h-4.5 w-4.5" />
            )}
          </button>
          <Link
            href="/settings"
            className="flex h-9 w-9 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-xs font-bold text-muted border border-rail-border shadow-sm hover:ring-2 hover:ring-primary transition-colors duration-300"
            title={`${DEMO_STUDENT.fullName} - Settings`}
          >
            {DEMO_STUDENT.initials}
          </Link>
        </div>
      </div>

      {/* 2. The Floating Dark Navigation Panel (Sitting next to the white tray with rounded corners & margin) */}
      <div
        className={cn(
          "pointer-events-auto my-3 h-[calc(100vh-24px)] rounded-2xl bg-sidebar-bg text-sidebar-text shadow-xl shadow-black/35 border border-white/5 flex flex-col transition-all duration-300 ease-in-out overflow-hidden",
          sidebarOpen
            ? "w-[224px] opacity-100 translate-x-0 ml-2.5"
            : "w-0 opacity-0 -translate-x-4 ml-0 border-0 pointer-events-none"
        )}
      >
        {/* Floating Panel Header */}
        <div className="flex h-14 items-center justify-between px-3.5 border-b border-sidebar-border shrink-0">
          <div className="flex flex-col overflow-hidden whitespace-nowrap">
            <span className="truncate text-sm font-bold tracking-tight text-sidebar-text">
              QCU Academic Hub
            </span>
            <span className="text-[11px] font-medium text-sidebar-muted">
              Student workspace
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-lg p-1.5 text-sidebar-muted hover:bg-white/10 hover:text-sidebar-text transition-colors cursor-pointer shrink-0"
            title="Collapse drawer"
          >
            <SoftChevronsLeftIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Panel Navigation List with Branch Lines */}
        <nav className="flex-1 space-y-1.5 px-2.5 py-3 overflow-y-auto no-scrollbar">
          {/* Home */}
          <Link
            href="/home"
            className={cn(
              "flex items-center text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
              pathname === "/home"
                ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
            )}
          >
            <SoftHomeIcon className="h-4 w-4 shrink-0" />
            <span className="ml-3 truncate">Home</span>
          </Link>

          {/* My Work */}
          <Link
            href="/work"
            className={cn(
              "flex items-center justify-between text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
              pathname.startsWith("/work")
                ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
            )}
          >
            <div className="flex items-center min-w-0">
              <SoftTaskIcon className="h-4 w-4 shrink-0" />
              <span className="ml-3 truncate">My Work</span>
            </div>
            <span className={cn(
              "rounded px-1.5 py-0.5 text-[10px] font-bold",
              pathname.startsWith("/work")
                ? "bg-black/10 text-sidebar-active-text"
                : "bg-white/10 text-sidebar-faint"
            )}>
              {pendingCount}
            </span>
          </Link>

          {/* Courses with Tree View */}
          <div>
            <div
              onClick={toggleCoursesOpen}
              className={cn(
                "flex items-center justify-between text-xs font-semibold transition-all duration-200 cursor-pointer group px-3 py-2 rounded-xl outline-none border-0 ring-0",
                pathname === "/courses"
                  ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                  : pathname.startsWith("/courses")
                  ? "text-sidebar-text"
                  : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
              )}
            >
              <Link
                href="/courses"
                onClick={(e) => e.stopPropagation()}
                className="flex items-center min-w-0 flex-1 outline-none text-inherit"
              >
                <SoftFolderIcon className="h-4 w-4 shrink-0" />
                <span className="ml-3 truncate">Courses</span>
              </Link>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCoursesOpen();
                }}
                className="p-0.5 rounded text-sidebar-muted hover:text-sidebar-text transition-colors cursor-pointer"
                aria-label={coursesOpen ? "Collapse courses tree" : "Expand courses tree"}
              >
                <SoftChevronDownIcon
                  className={cn(
                    "h-3.5 w-3.5 transition-transform duration-200",
                    coursesOpen ? "rotate-0" : "-rotate-90"
                  )}
                />
              </button>
            </div>

            {/* Tree Branch Lines: delicate, thin gray lines mirroring refined tree structure */}
            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out",
                coursesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
              )}
              inert={!coursesOpen}
            >
              <div className="overflow-hidden">
                <div className="relative ml-5 mt-1 pl-3.5 space-y-0.5 py-0.5">
                  {courses.map((course, idx) => {
                    const defaultColorKey =
                      course.code === "IM201" || course.name.toLowerCase().includes("information management")
                        ? "teal"
                        : course.code === "DSA301" || course.code === "DSA"
                        ? "violet"
                        : course.code === "PM101" || course.name.toLowerCase().includes("project management")
                        ? "clay"
                        : course.code === "OOP201" || course.name.toLowerCase().includes("object oriented")
                        ? "graphite"
                        : "campus-blue";
                    const colorKey = courseColors[course.id] || defaultColorKey;
                    const isActive = pathname === `/courses/${course.id}`;
                    const label = getCourseSidebarLabel(course);
                    const isLast = idx === courses.length - 1;

                    // Course marker uses the theme's slot dot colour, as on the canvas sidebar
                    const iconColorClass = isActive
                      ? "text-sidebar-active-text"
                      : getPastelScheme(colorKey).dotTextClass;

                    return (
                      <div key={course.id} className="relative flex items-center group">
                        {/* Curved L-shaped branch connector: delicate thin muted gray line */}
                        <div
                          className="absolute -left-3.5 top-0 w-3.5 h-1/2 border-l border-b border-sidebar-border rounded-bl-[4px]"
                          aria-hidden="true"
                        />
                        {!isLast && (
                          <div
                            className="absolute -left-3.5 top-1/2 bottom-0 w-[1px] bg-sidebar-border"
                            aria-hidden="true"
                          />
                        )}

                        <Link
                          href={`/courses/${course.id}`}
                          className={cn(
                            "flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition-all overflow-hidden whitespace-nowrap",
                            isActive
                              ? "bg-sidebar-active-bg text-sidebar-active-text font-semibold shadow-sm"
                              : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                          )}
                        >
                          <SoftFolderIcon className={cn("h-3.5 w-3.5 shrink-0", iconColorClass)} />
                          <span className="truncate">{label}</span>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Updates */}
          <Link
            href="/updates"
            className={cn(
              "flex items-center justify-between text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
              pathname.startsWith("/updates")
                ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
            )}
          >
            <div className="flex items-center min-w-0">
              <SoftBellIcon className="h-4 w-4 shrink-0" />
              <span className="ml-3 truncate">Updates</span>
            </div>
            {unreadCount > 0 && (
              <span className={cn(
                "flex h-4 min-w-4 items-center justify-center rounded-full text-[10px] font-bold px-1",
                pathname.startsWith("/updates")
                  ? "bg-sidebar-active-text text-sidebar-active-bg"
                  : "bg-sidebar-active-bg text-sidebar-active-text"
              )}>
                {unreadCount}
              </span>
            )}
          </Link>
        </nav>

        {/* 3. Refined Bottom Integration Block: Soft capsule-like container inside the dark panel */}
        <div className="p-3 shrink-0">
          <div className="rounded-2xl bg-sidebar-card-bg p-3 space-y-2.5 text-xs border border-sidebar-border shadow-xs backdrop-blur-xs">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-sidebar-text tracking-tight">
                Demo workspace
              </span>
              <div className="flex items-center text-sidebar-warn text-[10px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-sidebar-warn mr-1.5" />
                <span>Not synced</span>
              </div>
            </div>
            <div className="space-y-1 text-[11px] text-sidebar-muted pt-0.5">
              <div className="flex items-center justify-between">
                <span>Microsoft Teams</span>
                <span className="font-medium text-sidebar-faint text-[10px]">Not connected</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Google Classroom</span>
                <span className="font-medium text-sidebar-faint text-[10px]">Not connected</span>
              </div>
            </div>
            <Link
              href="/settings"
              className="mt-1 flex w-full items-center justify-center rounded-xl bg-sidebar-btn hover:bg-primary-hover py-2 text-xs font-semibold text-sidebar-btn-text shadow-md shadow-sidebar-btn/30 transition-all text-center cursor-pointer"
            >
              Connect sources
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
