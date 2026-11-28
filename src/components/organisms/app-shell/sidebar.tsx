"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId } from "react";
import {
  NavHomeIcon,
  NavWorkIcon,
  NavCoursesIcon,
  NavCalendarIcon,
  NavSunIcon,
  NavMoonIcon,
  SoftPlusIcon,
  SoftChevronDownIcon,
  SoftMenuIcon,
} from "@/components/atoms";
import { AccountPopover } from "@/components/molecules";
import { cn } from "@/lib/utils";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { useUIStore } from "@/stores/ui-store";
import { useThemeStore } from "@/stores/theme-store";
import { useAcademicStore } from "@/stores/academic-store";
import { useStudent } from "@/components/auth/student-provider";
import { WorkspaceSyncChip } from "@/components/molecules/workspace-sync-chip";
import { useWorkspaceSync } from "@/stores/workspace-sync-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { isWorkItemDone } from "@/features/academic-items/work-status";
import { managedClassrooms } from "@/features/teaching/workspace-data";

export function Sidebar({
  canTeach,
  hasStudentCourses = true,
}: {
  canTeach: boolean;
  hasStudentCourses?: boolean;
}) {
  const coursesTreeId = useId();
  const teacherTreeId = useId();
  const student = useStudent();
  const pathname = usePathname();
  const {
    sidebarOpen,
    toggleSidebar,
    coursesOpen,
    setCoursesOpen,
    toggleCoursesOpen,
    teacherClassesOpen,
    setTeacherClassesOpen,
    toggleTeacherClassesOpen,
    setTaskSheetOpen,
    setTeacherAssignmentModalOpen,
  } = useUIStore();
  const { colorMode, setColorMode, courseColors, customCourseColors, workspaceTheme, workspaceFrame } = useThemeStore();
  const isDark = useResolvedDarkMode();
  const { items, courses } = useAcademicStore();

  const inTeacherWorkspace =
    canTeach &&
    (pathname === "/teacher" || pathname.startsWith("/teacher/") || !hasStudentCourses);
  const teacherClasses = managedClassrooms(courses);
  const canPostTeacherAssignment = teacherClasses.some(
    (c) => c.classroomRole === "teacher" && !c.stale && !c.isDemo
  );

  // Rehydrate persisted courses & teacher-classes dropdown states independently of active route
  useEffect(() => {
    try {
      const saved = localStorage.getItem("qcu-courses-open");
      if (saved !== null) {
        setCoursesOpen(saved === "true");
      }
      const savedTeacher = localStorage.getItem("kyu-teacher-classes-open");
      if (savedTeacher !== null) {
        setTeacherClassesOpen(savedTeacher === "true");
      }
    } catch {}
  }, [setCoursesOpen, setTeacherClassesOpen]);

  const pendingCount = currentWorkItems(items, courses).filter((i) => !isWorkItemDone(i)).length;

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
              "group flex h-10 w-10 aspect-square items-center justify-center rounded-xl transition-all duration-300 cursor-pointer shadow-sm hover:scale-105 active:scale-95",
              sidebarOpen
                ? "bg-primary text-primary-text shadow-spot/30"
                : "bg-surface text-link border border-rail-border hover:bg-hover"
            )}
            title={sidebarOpen ? "Collapse navigation panel" : "Expand navigation panel"}
          >
            <NavCoursesIcon className="h-5 w-5" />
          </button>

          {/* 2. The Plus (+) icon (opens Post Assignment in Teacher mode when available, otherwise New Personal Task) */}
          {(!inTeacherWorkspace || canPostTeacherAssignment) && (
            <button
              type="button"
              onClick={() => {
                if (inTeacherWorkspace && canPostTeacherAssignment) {
                  setTeacherAssignmentModalOpen(true);
                } else {
                  setTaskSheetOpen(true);
                }
              }}
              className="group flex h-10 w-10 aspect-square items-center justify-center rounded-xl bg-surface hover:bg-hover text-muted border border-rail-border transition-colors duration-300 cursor-pointer shadow-sm"
              title={inTeacherWorkspace ? "New Classroom assignment" : "New Personal Task"}
              aria-label={inTeacherWorkspace ? "New Classroom assignment" : "New Personal Task"}
            >
              <SoftPlusIcon className="h-4.5 w-4.5" />
            </button>
          )}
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
              <NavSunIcon className="h-4.5 w-4.5 text-warning" />
            ) : (
              <NavMoonIcon className="h-4.5 w-4.5" />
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
              {inTeacherWorkspace ? "Teacher workspace" : "Student workspace"}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleSidebar}
            className="group rounded-lg p-1.5 text-sidebar-muted hover:bg-white/10 hover:text-sidebar-text transition-colors cursor-pointer shrink-0"
            title="Collapse drawer"
            aria-label="Collapse drawer"
          >
            <SoftMenuIcon className="h-4 w-4" />
          </button>
        </div>

        {/* Panel Navigation List with Branch Lines */}
        <nav className="flex-1 space-y-1.5 px-2.5 py-3 overflow-y-auto custom-scrollbar custom-scrollbar-sidebar">
          {inTeacherWorkspace ? (
            <>
              {/* Teacher Home */}
              <Link
                href="/teacher"
                aria-current={pathname === "/teacher" ? "page" : undefined}
                className={cn(
                  "flex items-center text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
                  pathname === "/teacher"
                    ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                    : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                )}
              >
                <NavHomeIcon className="h-4 w-4 shrink-0" />
                <span className="ml-3 truncate">Home</span>
              </Link>

              {/* My Classes with Independent Tree View */}
              <div>
                <div
                  onClick={toggleTeacherClassesOpen}
                  className={cn(
                    "flex items-center justify-between text-xs font-semibold transition-all duration-200 cursor-pointer group pl-3 pr-1.5 py-1 rounded-xl outline-none border-0 ring-0",
                    pathname === "/teacher/classes"
                      ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                      : pathname.startsWith("/teacher/classes/")
                      ? "text-sidebar-text"
                      : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                  )}
                >
                  <Link
                    href="/teacher/classes"
                    onClick={(e) => e.stopPropagation()}
                    aria-current={pathname === "/teacher/classes" ? "page" : undefined}
                    className="flex items-center min-w-0 flex-1 py-1 outline-none text-inherit"
                  >
                    <NavCoursesIcon className="h-4 w-4 shrink-0" />
                    <span className="ml-3 truncate">My Classes</span>
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTeacherClassesOpen();
                    }}
                    aria-expanded={teacherClassesOpen}
                    aria-controls={teacherTreeId}
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      pathname === "/teacher/classes"
                        ? "text-sidebar-active-text/80 hover:bg-black/10 hover:text-sidebar-active-text"
                        : "text-sidebar-muted hover:bg-white/10 hover:text-sidebar-text"
                    )}
                    aria-label={teacherClassesOpen ? "Collapse classes tree" : "Expand classes tree"}
                  >
                    <SoftChevronDownIcon
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none",
                        teacherClassesOpen ? "rotate-0" : "-rotate-90"
                      )}
                    />
                  </button>
                </div>

                <div
                  id={teacherTreeId}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none",
                    teacherClassesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  )}
                  inert={!teacherClassesOpen}
                >
                  <div className="overflow-hidden">
                    <div className="relative ml-5 mt-1 pl-3.5 space-y-0.5 py-0.5">
                      {teacherClasses.map((course, idx) => {
                        const visuals = resolveCourseVisuals({
                          course,
                          courseColors,
                          customCourseColors,
                          workspaceTheme,
                          workspaceFrame,
                          isDark,
                        });
                        const isActive =
                          pathname === `/teacher/classes/${course.id}` ||
                          pathname.startsWith(`/teacher/classes/${course.id}/`);
                        const label = getCourseSidebarLabel(course);
                        const isLast = idx === teacherClasses.length - 1;

                        return (
                          <div key={course.id} className="relative flex items-center group">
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
                              href={`/teacher/classes/${course.id}`}
                              aria-current={isActive ? "page" : undefined}
                              style={
                                isActive
                                  ? {
                                      backgroundColor: visuals.sidebarActiveBg,
                                      color: visuals.sidebarActiveText,
                                      borderColor: visuals.sidebarActiveBorder,
                                    }
                                  : undefined
                              }
                              className={cn(
                                "group flex flex-1 items-center gap-2 rounded-lg border px-2 py-1.5 text-xs font-medium transition-all overflow-hidden whitespace-nowrap",
                                isActive
                                  ? "font-semibold shadow-sm"
                                  : "border-transparent text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                              )}
                            >
                              <NavCoursesIcon
                                className="h-3.5 w-3.5 shrink-0 transition-[transform,color] duration-200"
                                style={{
                                  color: isActive ? visuals.sidebarActiveText : visuals.sidebarIconHex,
                                }}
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

              {/* Calendar */}
              <Link
                href="/teacher/calendar"
                aria-current={pathname.startsWith("/teacher/calendar") ? "page" : undefined}
                className={cn(
                  "flex items-center text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
                  pathname.startsWith("/teacher/calendar")
                    ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                    : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                )}
              >
                <NavCalendarIcon className="h-4 w-4 shrink-0" />
                <span className="ml-3 truncate">Calendar</span>
              </Link>
            </>
          ) : (
            <>
              {/* Home */}
              <Link
                href="/home"
                aria-current={pathname === "/home" ? "page" : undefined}
                className={cn(
                  "flex items-center text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
                  pathname === "/home"
                    ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                    : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                )}
              >
                <NavHomeIcon className="h-4 w-4 shrink-0" />
                <span className="ml-3 truncate">Home</span>
              </Link>

              {/* My Work */}
              <Link
                href="/work"
                aria-current={pathname.startsWith("/work") ? "page" : undefined}
                className={cn(
                  "flex items-center justify-between text-xs font-semibold transition-all duration-200 group px-3 py-2 rounded-xl outline-none border-0 ring-0",
                  pathname.startsWith("/work")
                    ? "bg-sidebar-active-bg text-sidebar-active-text shadow-lg shadow-sidebar-active-bg/40 font-bold"
                    : "text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                )}
              >
                <div className="flex items-center min-w-0">
                  <NavWorkIcon className="h-4 w-4 shrink-0" />
                  <span className="ml-3 truncate">My Work</span>
                </div>
                <span
                  className={cn(
                    "rounded px-1.5 py-0.5 text-[10px] font-bold",
                    pathname.startsWith("/work")
                      ? "bg-black/10 text-sidebar-active-text"
                      : "bg-white/10 text-sidebar-faint"
                  )}
                >
                  {pendingCount}
                </span>
              </Link>

              {/* Courses with Tree View */}
              <div>
                <div
                  onClick={toggleCoursesOpen}
                  className={cn(
                    "flex items-center justify-between text-xs font-semibold transition-all duration-200 cursor-pointer group pl-3 pr-1.5 py-1 rounded-xl outline-none border-0 ring-0",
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
                    aria-current={pathname === "/courses" ? "page" : undefined}
                    className="flex items-center min-w-0 flex-1 py-1 outline-none text-inherit"
                  >
                    <NavCoursesIcon className="h-4 w-4 shrink-0" />
                    <span className="ml-3 truncate">Courses</span>
                  </Link>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleCoursesOpen();
                    }}
                    aria-expanded={coursesOpen}
                    aria-controls={coursesTreeId}
                    className={cn(
                      "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                      pathname === "/courses"
                        ? "text-sidebar-active-text/80 hover:bg-black/10 hover:text-sidebar-active-text"
                        : "text-sidebar-muted hover:bg-white/10 hover:text-sidebar-text"
                    )}
                    aria-label={coursesOpen ? "Collapse courses tree" : "Expand courses tree"}
                  >
                    <SoftChevronDownIcon
                      className={cn(
                        "h-3.5 w-3.5 transition-transform duration-200 motion-reduce:transition-none",
                        coursesOpen ? "rotate-0" : "-rotate-90"
                      )}
                    />
                  </button>
                </div>

                {/* Tree Branch Lines: delicate, thin gray lines mirroring refined tree structure */}
                <div
                  id={coursesTreeId}
                  className={cn(
                    "grid transition-[grid-template-rows,opacity] duration-300 ease-in-out motion-reduce:transition-none",
                    coursesOpen ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  )}
                  inert={!coursesOpen}
                >
                  <div className="overflow-hidden">
                    <div className="relative ml-5 mt-1 pl-3.5 space-y-0.5 py-0.5">
                      {courses.map((course, idx) => {
                        const visuals = resolveCourseVisuals({
                          course,
                          courseColors,
                          customCourseColors,
                          workspaceTheme,
                          workspaceFrame,
                          isDark,
                        });
                        const isActive =
                          pathname === `/courses/${course.id}` ||
                          pathname.startsWith(`/courses/${course.id}/`);
                        const label = getCourseSidebarLabel(course);
                        const isLast = idx === courses.length - 1;

                        return (
                          <div key={course.id} className="relative flex items-center group">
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
                              style={
                                isActive
                                  ? {
                                      backgroundColor: visuals.sidebarActiveBg,
                                      color: visuals.sidebarActiveText,
                                      borderColor: visuals.sidebarActiveBorder,
                                    }
                                  : undefined
                              }
                              className={cn(
                                "group flex flex-1 items-center gap-2 rounded-lg border px-2 py-1.5 text-xs font-medium transition-all overflow-hidden whitespace-nowrap",
                                isActive
                                  ? "font-semibold shadow-sm"
                                  : "border-transparent text-sidebar-muted hover:bg-white/5 hover:text-sidebar-text"
                              )}
                            >
                              <NavCoursesIcon
                                className="h-3.5 w-3.5 shrink-0 transition-[transform,color] duration-200"
                                style={{
                                  color: isActive ? visuals.sidebarActiveText : visuals.sidebarIconHex,
                                }}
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
            </>
          )}
        </nav>

        {/* 3. Refined Bottom Integration Block: Soft capsule-like container inside the dark panel */}
        <div className="px-2.5 pb-3 pt-3 shrink-0">
          <div className="relative rounded-2xl bg-sidebar-card-bg p-3 space-y-2.5 text-xs border border-sidebar-border shadow-xs backdrop-blur-xs">
            {/* Kyu sits on the card edge: the one place the mascot lives in the shell. */}
            <KyuMascot pose="perch" size={54} className="kyu-peek pointer-events-none absolute -top-[38px] right-3" />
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
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 leading-4">
        <span className="text-[11px] font-semibold text-sidebar-text tracking-tight">
          Connected classes
        </span>
        <span
          className={cn(
            "inline-flex shrink-0 items-center gap-1 text-[10px] font-medium whitespace-nowrap",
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
        <ul className="space-y-1 pt-0.5 text-[11px] text-sidebar-muted">
          {providers.map((provider) => (
            <li key={provider.key} className="flex items-center justify-between gap-2">
              <span className="truncate">{provider.label}</span>
              <span
                className={cn(
                  "shrink-0 text-[11px]",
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
