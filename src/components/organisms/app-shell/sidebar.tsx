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
      <div className="pointer-events-auto flex flex-col justify-between items-center w-14 shrink-0 h-full py-3.5 z-30 bg-[#F3F4F6] dark:bg-[#070A14] border-r border-slate-200/70 dark:border-slate-800 transition-colors duration-300">
        {/* Top: Utility Action Stack (Pure White Squared Buttons with shadow-sm popping over #F3F4F6) */}
        <div className="flex flex-col items-center gap-3">
          {/* 1. The Folder toggle icon (squared button aesthetic) */}
          <button
            type="button"
            onClick={toggleSidebar}
            className={cn(
              "flex h-10 w-10 aspect-square items-center justify-center rounded-xl transition-all duration-300 cursor-pointer shadow-sm hover:scale-105 active:scale-95",
              sidebarOpen
                ? "bg-[#265dad] text-white shadow-blue-500/30"
                : "bg-white dark:bg-surface text-[#265dad] border border-slate-200/70 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            )}
            title={sidebarOpen ? "Collapse navigation panel" : "Expand navigation panel"}
          >
            <SoftFolderIcon className="h-5 w-5" />
          </button>

          {/* 2. The Sparkle icon (inside a pure white squared button with shadow-sm) */}
          <button
            type="button"
            onClick={() => openAIWithContext(null)}
            className="group flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-white dark:bg-surface hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:text-[#265dad] border border-slate-200/70 dark:border-slate-800 transition-colors duration-300 cursor-pointer shadow-sm"
            title="Ask AI Assistant"
          >
            <SoftSparkleIcon className="h-4.5 w-4.5" />
          </button>

          {/* 3. The Plus (+) icon (inside a pure white squared button with shadow-sm) */}
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="group flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-white dark:bg-surface hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 transition-colors duration-300 cursor-pointer shadow-sm"
            title="New Personal Task"
          >
            <SoftPlusIcon className="h-4.5 w-4.5" />
          </button>

          {/* 4. The Bell / Notifications icon (inside a pure white squared button with shadow-sm) */}
          <Link
            href="/updates"
            title={`Updates (${unreadCount})`}
            className="group relative flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-white dark:bg-surface hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 transition-colors duration-300 shadow-sm"
          >
            <SoftBellIcon className="h-4.5 w-4.5" />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-[#265dad] ring-2 ring-white dark:ring-slate-900" />
            )}
          </Link>
        </div>

        {/* Bottom Utility Icons: Theme Toggle & User Avatar Profile in Pure White Squared Buttons */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={toggleColorMode}
            className="group flex h-9 w-9 aspect-square items-center justify-center rounded-xl bg-white dark:bg-surface hover:bg-slate-50 dark:hover:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:text-slate-900 border border-slate-200/70 dark:border-slate-800 shadow-sm transition-colors duration-300 cursor-pointer"
            title={`Switch to ${colorMode === "dark" ? "Light" : "Dark"} mode`}
          >
            {colorMode === "dark" ? (
              <SoftSunIcon className="h-4.5 w-4.5 text-amber-500" />
            ) : (
              <SoftMoonIcon className="h-4.5 w-4.5" />
            )}
          </button>
          <Link
            href="/settings"
            className="flex h-9 w-9 aspect-square items-center justify-center rounded-xl bg-white dark:bg-surface hover:bg-slate-50 dark:hover:bg-slate-800/80 text-xs font-bold text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-slate-800 shadow-sm hover:ring-2 hover:ring-blue-600 transition-colors duration-300"
            title={`${DEMO_STUDENT.fullName} - Settings`}
          >
            {DEMO_STUDENT.initials}
          </Link>
        </div>
      </div>

      {/* 2. The Floating Dark Navigation Panel (Sitting next to the white tray with rounded corners & margin) */}
      <div
        className={cn(
          "pointer-events-auto my-3 h-[calc(100vh-24px)] rounded-2xl bg-[#16141e] dark:bg-[#04060C] text-white shadow-xl shadow-black/35 border border-white/5 flex flex-col transition-all duration-300 ease-in-out overflow-hidden",
          sidebarOpen
            ? "w-[224px] opacity-100 translate-x-0 ml-2.5"
            : "w-0 opacity-0 -translate-x-4 ml-0 border-0 pointer-events-none"
        )}
      >
        {/* Floating Panel Header */}
        <div className="flex h-14 items-center justify-between px-3.5 border-b border-white/10 shrink-0">
          <div className="flex flex-col overflow-hidden whitespace-nowrap">
            <span className="truncate text-sm font-bold tracking-tight text-white">
              QCU Academic Hub
            </span>
            <span className="text-[11px] font-medium text-slate-400">
              Student workspace
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSidebar}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors cursor-pointer shrink-0"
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
                ? "bg-[#265dad] text-white shadow-lg shadow-[#265dad]/40 font-bold"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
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
                ? "bg-[#265dad] text-white shadow-lg shadow-[#265dad]/40 font-bold"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
            )}
          >
            <div className="flex items-center min-w-0">
              <SoftTaskIcon className="h-4 w-4 shrink-0" />
              <span className="ml-3 truncate">My Work</span>
            </div>
            <span className={cn(
              "rounded px-1.5 py-0.5 text-[10px] font-bold",
              pathname.startsWith("/work")
                ? "bg-white/20 text-white"
                : "bg-white/10 text-slate-300"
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
                  ? "bg-[#265dad] text-white shadow-lg shadow-[#265dad]/40 font-bold"
                  : pathname.startsWith("/courses")
                  ? "text-white"
                  : "text-slate-300 hover:bg-white/5 hover:text-white"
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
                className="p-0.5 rounded text-slate-400 hover:text-white transition-colors cursor-pointer"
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
            {coursesOpen && (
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

                  // High-contrast, vibrant soft colors matching each course theme against dark #16141e
                  const iconColorClass = isActive
                    ? "text-white"
                    : colorKey === "teal"
                    ? "text-emerald-400"
                    : colorKey === "violet"
                    ? "text-purple-400"
                    : colorKey === "clay"
                    ? "text-amber-400"
                    : colorKey === "graphite"
                    ? "text-slate-300"
                    : "text-blue-400";

                  return (
                    <div key={course.id} className="relative flex items-center group">
                      {/* Curved L-shaped branch connector: delicate thin muted gray line */}
                      <div
                        className="absolute -left-3.5 top-0 w-3.5 h-1/2 border-l border-b border-slate-600/50 rounded-bl-[4px]"
                        aria-hidden="true"
                      />
                      {!isLast && (
                        <div
                          className="absolute -left-3.5 top-1/2 bottom-0 w-[1px] bg-slate-600/50"
                          aria-hidden="true"
                        />
                      )}

                      <Link
                        href={`/courses/${course.id}`}
                        className={cn(
                          "flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition-all overflow-hidden whitespace-nowrap",
                          isActive
                            ? "bg-[#265dad] text-white font-semibold shadow-sm"
                            : "text-slate-400 hover:bg-white/5 hover:text-slate-200"
                        )}
                      >
                        <SoftFolderIcon className={cn("h-3.5 w-3.5 shrink-0", iconColorClass)} />
                        <span className="truncate">{label}</span>
                      </Link>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Updates */}
          <Link
            href="/updates"
            className={cn(
              "flex items-center justify-between text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
              pathname.startsWith("/updates")
                ? "bg-[#265dad] text-white shadow-lg shadow-[#265dad]/40 font-bold"
                : "text-slate-300 hover:bg-white/5 hover:text-white"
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
                  ? "bg-white text-[#265dad]"
                  : "bg-[#265dad] text-white"
              )}>
                {unreadCount}
              </span>
            )}
          </Link>
        </nav>

        {/* 3. Refined Bottom Integration Block: Soft capsule-like container inside the dark panel */}
        <div className="p-3 shrink-0">
          <div className="rounded-2xl bg-gray-800/60 p-3 space-y-2.5 text-xs border border-white/10 shadow-xs backdrop-blur-xs">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-white tracking-tight">
                Demo workspace
              </span>
              <div className="flex items-center text-orange-400 text-[10px] font-medium">
                <span className="h-1.5 w-1.5 rounded-full bg-orange-400 mr-1.5" />
                <span>Not synced</span>
              </div>
            </div>
            <div className="space-y-1 text-[11px] text-slate-400 pt-0.5">
              <div className="flex items-center justify-between">
                <span>Microsoft Teams</span>
                <span className="font-medium text-slate-400 text-[10px]">Not connected</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Google Classroom</span>
                <span className="font-medium text-slate-400 text-[10px]">Not connected</span>
              </div>
            </div>
            <Link
              href="/settings"
              className="mt-1 flex w-full items-center justify-center rounded-xl bg-[#265dad] hover:bg-[#1e4b8f] py-2 text-xs font-semibold text-white shadow-md shadow-[#265dad]/30 transition-all text-center cursor-pointer"
            >
              Connect sources
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}
