"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import {
  NavHomeIcon,
  NavWorkIcon,
  NavCoursesIcon,
  NavTeachingIcon,
  NavSunIcon,
  NavMoonIcon,
  SoftPlusIcon,
  SoftChevronDownIcon,
  SoftChevronsLeftIcon,
} from "@/components/atoms";
import { AccountPopover } from "@/components/molecules";
import { cn } from "@/lib/utils";
import { useUIStore } from "@/stores/ui-store";
import { useThemeStore } from "@/stores/theme-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useStudent } from "@/components/auth/student-provider";
import { WorkspaceSyncChip } from "@/components/molecules/workspace-sync-chip";
import { useWorkspaceSync } from "@/stores/workspace-sync-store";
import { getPastelScheme } from "@/lib/course-pastels";
import { currentWorkItems } from "@/features/academic-items/current-work";

export function Sidebar({ canTeach }: { canTeach: boolean }) {
  const student = useStudent();
  const pathname = usePathname();
  const {
    sidebarOpen,
    toggleSidebar,
    coursesOpen,
    setCoursesOpen,
    toggleCoursesOpen,
    setTaskSheetOpen,
  } = useUIStore();
  const { colorMode, setColorMode, courseColors, customCourseColors } = useThemeStore();
  const { items, courses } = useAcademicStore();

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

  const pendingCount = currentWorkItems(items, courses).filter((i) => i.personalProgress === "todo").length;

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
            <NavCoursesIcon className="h-5 w-5" />
          </button>

          {/* 2. The Plus (+) icon (inside a pure white squared button with shadow-sm) */}
          <button
            type="button"
            onClick={() => setTaskSheetOpen(true)}
            className="group flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted border border-rail-border transition-colors duration-300 cursor-pointer shadow-sm"
            title="New Personal Task"
          >
            <SoftPlusIcon className="h-4.5 w-4.5" />
          </button>
        </div>

        {/* Bottom Utility Icons: Theme Toggle & User Avatar Profile in Pure White Squared Buttons */}
        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={toggleColorMode}
            className="group flex h-9 w-9 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted hover:text-ink border border-rail-border shadow-sm transition-colors duration-300 cursor-pointer"
            title={`Switch to ${colorMode === "dark" ? "Light" : "Dark"} mode`}
            aria-label={`Switch to ${colorMode === "dark" ? "Light" : "Dark"} mode`}
          >
            {colorMode === "dark" ? (
              <NavSunIcon className="h-[18px] w-[18px] text-warning" />
            ) : (
              <NavMoonIcon className="h-[18px] w-[18px]" />
            )}
          </button>
          <AccountPopover
            variant="desktop"
            ariaLabel={`${student.fullName} account menu`}
            triggerClassName="flex h-9 w-9 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-xs font-bold text-muted border border-rail-border shadow-sm hover:ring-2 hover:ring-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-colors duration-300"
            triggerContent={<span>{student.initials}</span>}
          />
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
              Kyu
            </span>
            <span className="text-[11px] font-medium text-sidebar-muted">
              {canTeach ? "Academic workspace" : "Student workspace"}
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
        <nav className="flex-1 space-y-1.5 px-3 py-3 overflow-y-auto no-scrollbar">
          {/* Home */}
          <Link
            href="/home"
            aria-current={pathname === "/home" ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 min-h-[40px] px-3 py-2 rounded-xl text-[13px] leading-5 transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              pathname === "/home"
                ? "bg-sidebar-active-bg text-sidebar-active-text shadow-md shadow-sidebar-active-bg/35 font-semibold"
                : "text-sidebar-muted hover:bg-white/6 hover:text-sidebar-text font-medium"
            )}
          >
            <span className="flex h-5 w-5 shrink-0 items-center justify-center">
              <NavHomeIcon className="h-[18px] w-[18px]" />
            </span>
            <span className="truncate">Home</span>
          </Link>

          {/* My Work */}
          <Link
            href="/work"
            aria-current={pathname.startsWith("/work") ? "page" : undefined}
            className={cn(
              "flex items-center justify-between min-h-[40px] px-3 py-2 rounded-xl text-[13px] leading-5 transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
              pathname.startsWith("/work")
                ? "bg-sidebar-active-bg text-sidebar-active-text shadow-md shadow-sidebar-active-bg/35 font-semibold"
                : "text-sidebar-muted hover:bg-white/6 hover:text-sidebar-text font-medium"
            )}
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                <NavWorkIcon className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate">My Work</span>
            </div>
            <span
              className={cn(
                "shrink-0 ml-2 rounded-md px-1.5 py-0.5 text-[10px] font-bold tabular-nums",
                pathname.startsWith("/work")
                  ? "bg-black/10 text-sidebar-active-text"
                  : "bg-white/10 text-sidebar-faint"
              )}
            >
              {pendingCount}
            </span>
          </Link>

          {canTeach && (
            <Link
              href="/teaching"
              aria-current={pathname === "/teaching" ? "page" : undefined}
              className={cn(
                "flex items-center gap-3 min-h-[40px] px-3 py-2 rounded-xl text-[13px] leading-5 transition-all duration-200 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                pathname === "/teaching"
                  ? "bg-sidebar-active-bg text-sidebar-active-text shadow-md shadow-sidebar-active-bg/35 font-semibold"
                  : "text-sidebar-muted hover:bg-white/6 hover:text-sidebar-text font-medium"
              )}
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                <NavTeachingIcon className="h-[18px] w-[18px]" />
              </span>
              <span className="truncate">Teaching</span>
            </Link>
          )}

          {/* Courses with Tree View */}
          <div>
            <div
              onClick={toggleCoursesOpen}
              className={cn(
                "flex items-center justify-between min-h-[40px] px-3 py-2 rounded-xl text-[13px] leading-5 transition-all duration-200 cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                pathname === "/courses"
                  ? "bg-sidebar-active-bg text-sidebar-active-text shadow-md shadow-sidebar-active-bg/35 font-semibold"
                  : pathname.startsWith("/courses")
                  ? "text-sidebar-text hover:bg-white/6 font-medium"
                  : "text-sidebar-muted hover:bg-white/6 hover:text-sidebar-text font-medium"
              )}
            >
              <Link
                href="/courses"
                onClick={(e) => e.stopPropagation()}
                aria-current={pathname === "/courses" ? "page" : undefined}
                className="flex items-center gap-3 min-w-0 flex-1 outline-none text-inherit rounded-md focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex h-5 w-5 shrink-0 items-center justify-center">
                  <NavCoursesIcon className="h-[18px] w-[18px]" />
                </span>
                <span className="truncate">Courses</span>
              </Link>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCoursesOpen();
                }}
                className="p-0.5 rounded text-sidebar-muted hover:text-sidebar-text transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                    const isActive =
                      pathname === `/courses/${course.id}` ||
                      pathname.startsWith(`/courses/${course.id}/`);
                    const label = getCourseSidebarLabel(course);
                    const isLast = idx === courses.length - 1;
                    const customColors = customCourseColors[course.id] || customCourseColors[course.code];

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
                          aria-current={isActive ? "page" : undefined}
                          className={cn(
                            "flex flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-medium transition-all overflow-hidden whitespace-nowrap",
                            isActive
                              ? "bg-sidebar-active-bg text-sidebar-active-text font-semibold shadow-sm"
                              : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                          )}
                        >
                          <NavCoursesIcon
                            className={cn("h-3.5 w-3.5 shrink-0", !customColors || isActive ? iconColorClass : undefined)}
                            style={!isActive && customColors ? { color: customColors.layer1 } : undefined}
                          />
                          <span className="truncate">{label}</span>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </nav>

        {/* 3. Refined Bottom Integration Block: Soft capsule-like container inside the dark panel */}
        <div className="p-3 shrink-0">
          <div className="rounded-2xl bg-sidebar-card-bg p-3.5 space-y-3 text-xs border border-sidebar-border shadow-xs backdrop-blur-xs">
            <SidebarSyncStatus />
            <Link
              href="/settings?tab=account-connections"
              className="flex min-h-[32px] w-full items-center justify-center rounded-lg text-[11px] font-semibold text-sidebar-muted transition-colors hover:text-sidebar-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Manage connections
            </Link>
          </div>
        </div>
      </div>
    </aside>
  );
}

function SidebarSyncStatus() {
  const providers = useWorkspaceSync(state => state.providers);
  const phase = useWorkspaceSync(state => state.phase);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 text-[11px]">
        <span className="font-semibold text-sidebar-text tracking-tight leading-4">
          Connected classes
        </span>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 text-[11px] font-medium leading-4 whitespace-nowrap",
            phase === "attention" ? "text-sidebar-warn" : "text-sidebar-muted"
          )}
        >
          <span
            className={cn(
              "h-1.5 w-1.5 shrink-0 rounded-full",
              phase === "attention" ? "bg-sidebar-warn" : "bg-success"
            )}
          />
          {phase === "none" ? "None yet" : phase === "attention" ? "Needs attention" : `${providers.length} connected`}
        </span>
      </div>
      {providers.length > 0 && (
        <ul className="space-y-1.5 pt-0.5 text-[11px] text-sidebar-muted">
          {providers.map((provider) => (
            <li key={provider.key} className="flex items-center justify-between gap-3 leading-4">
              <span className="min-w-0 truncate">{provider.label}</span>
              <span
                className={cn(
                  "shrink-0 font-medium",
                  provider.needsAttention ? "text-sidebar-warn" : "text-sidebar-faint"
                )}
              >
                {provider.needsAttention ? "Reconnect" : "Linked"}
              </span>
            </li>
          ))}
        </ul>
      )}
      {phase !== "none" && <WorkspaceSyncChip variant="sidebar" />}
    </>
  );
}
