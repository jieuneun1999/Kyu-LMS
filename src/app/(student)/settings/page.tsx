"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { GoogleConnectionCard } from "@/components/molecules/google-connection-card";
import { SimulatedLmsConnectionCard } from "@/components/molecules/simulated-lms-connection-card";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import {
  useThemeStore,
  WorkspaceFrame,
  type CourseFolderLayers,
} from "@/stores/theme-store";
import { APPEARANCE_THEMES } from "@/lib/appearance-themes.generated";
import {
  getDefaultCourseColorKey,
  resolveCourseVisuals,
  useResolvedDarkMode,
} from "@/lib/course-pastels";
import { useAcademicStore } from "@/stores/academic-store";
import { cn } from "@/lib/utils";
import { UniversalPagination } from "@/components/ui/UniversalPagination";
import {
  SoftRotateCcwIcon,
  SoftFileTextIcon,
  SoftFolderIcon,
  SoftCheckCircleIcon,
  SoftAnimatedCheckmark,
  SoftThemePreviewLight,
  SoftThemePreviewDark,
  SoftThemePreviewSystem,
  SoftColorWheelIcon,
  SoftChevronDownIcon,
} from "@/components/atoms";
import { useStudent } from "@/components/auth/student-provider";
import { SignOutButton } from "@/components/auth/sign-out-button";
import {
  CourseColorModal,
  calculateFolderIconColor,
} from "@/components/organisms/course-color-modal";
import type { Course } from "@/features/courses/types";
import { sourceLabel } from "@/features/academic-items/provider-label";

const CONNECTION_STATUS_LEGEND = [
  {
    label: "Connected",
    textClass: "text-success",
    dotClass: "bg-success",
    description: "Google access is authorized and shows your latest sync time.",
  },
  {
    label: "Read-only",
    textClass: "text-textSecondary",
    dotClass: "bg-textSecondary",
    description: "Kyu reads your coursework while submissions happen in the LMS.",
  },
  {
    label: "Submit in the LMS",
    textClass: "text-primary",
    dotClass: "bg-primary",
    description: "Open the assignment in its original LMS to turn in work.",
  },
  {
    label: "Needs school approval",
    textClass: "text-warning",
    dotClass: "bg-warning",
    description: "Your school administrator must approve access before connecting.",
  },
  {
    label: "Not connected",
    textClass: "text-textTertiary",
    dotClass: "bg-track-off",
    description: "No provider is linked yet, and saved personal tasks remain available.",
  },
  {
    label: "Connection error",
    textClass: "text-danger",
    dotClass: "bg-danger",
    description: "Sign-in expired or access changed, so reconnect to refresh syncing.",
  },
] as const;

function SettingsContent() {
  const searchParams = useSearchParams();
  const student = useStudent();
  const [userTab, setActiveTab] = useState<"appearance" | "account-connections" | null>(null);
  const activeTab = userTab ?? (searchParams.get("tab") === "account-connections" ? "account-connections" : "appearance");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [customizingCourse, setCustomizingCourse] = useState<Course | null>(null);

  const {
    colorMode,
    workspaceFrame,
    workspaceTheme,
    courseColors,
    customCourseColors,
    setColorMode,
    setWorkspaceFrame,
    setWorkspaceTheme,
    setCustomCourseColor,
    resetCourseColor,
    resetTheme,
  } = useThemeStore();

  const { courses } = useAcademicStore();

  const [coursePageIndex, setCoursePageIndex] = useState<number>(0);
  const COURSES_PER_PAGE = 3;
  const totalCoursePages = Math.ceil(courses.length / COURSES_PER_PAGE);
  const paginatedCourses = courses.slice(
    coursePageIndex * COURSES_PER_PAGE,
    (coursePageIndex + 1) * COURSES_PER_PAGE
  );

  const handleSave = () => {
    setSavedBanner("✓ Appearance preferences saved to your local profile!");
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const handleReset = () => {
    resetTheme();
    setSavedBanner("↺ Appearance preferences reset to default baseline!");
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const handleSaveCustomColor = (courseId: string, layers: CourseFolderLayers) => {
    setCustomCourseColor(courseId, layers);
    setSavedBanner(`✓ Custom folder colors applied for ${customizingCourse?.name || courseId}!`);
    setTimeout(() => setSavedBanner(null), 3500);
  };

  const handleResetSingleCourseColor = (course: Course) => {
    resetCourseColor(course.id);
    setSavedBanner(`↺ Restored default folder color for ${course.name}!`);
    setTimeout(() => setSavedBanner(null), 3500);
  };

  const resolvedDark = useResolvedDarkMode();
  const activeTheme =
    APPEARANCE_THEMES.find((t) => t.id === workspaceTheme) ?? APPEARANCE_THEMES[0];

  const getCourseActiveLayers = (course: Course): CourseFolderLayers => {
    if (customCourseColors?.[course.id]) {
      return customCourseColors[course.id];
    }
    const visuals = resolveCourseVisuals({
      course,
      courseColors,
      customCourseColors,
      workspaceTheme,
      workspaceFrame,
      isDark: resolvedDark,
    });
    return {
      layer1: visuals.folderPocketBg,
      layer2: visuals.folderBackBg,
      layer3: visuals.textHex,
    };
  };

  return (
    <PageContainer className="w-full">
      <div className="max-w-5xl xl:max-w-6xl mx-auto space-y-6 w-full">
        {/* Top Header */}
      <div className="relative w-fit pr-[68px]">
        <KyuMascot pose="laptop" size={60} className="kyu-peek absolute bottom-0 right-0" />
        <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-xs text-muted font-medium">
          Connections, appearance, and your student academic workspace.
        </p>
      </div>

      {/* Sub-Tabs: Clean Capsule Pill Navigation matching Dashboard Headers */}
      <div role="tablist" aria-label="Settings sections" className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60 text-xs gap-1 transition-colors duration-300">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "appearance"}
          onClick={() => setActiveTab("appearance")}
          className={cn(
            "min-h-[44px] sm:min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
            activeTab === "appearance"
              ? "bg-segment-on text-textPrimary shadow-sm font-bold"
              : "text-textSecondary hover:text-textPrimary"
          )}
        >
          Appearance
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "account-connections"}
          onClick={() => setActiveTab("account-connections")}
          className={cn(
            "min-h-[44px] sm:min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
            activeTab === "account-connections"
              ? "bg-segment-on text-textPrimary shadow-sm font-bold"
              : "text-textSecondary hover:text-textPrimary"
          )}
        >
          Account & Connections
        </button>
      </div>

      {/* Save / Reset Toast Banner */}
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-info-border bg-info-bg p-3.5 text-xs font-semibold text-info animate-in fade-in slide-in-from-top-2 duration-200 shadow-2xs">
          <SoftCheckCircleIcon className="h-4 w-4 text-info" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Master Container Card: Unified, Refined Surface Card */}
      <div className="rounded-2xl border border-border bg-surface p-4 sm:p-6 md:p-8 shadow-sm transition-colors duration-300">
        {/* ============================================================== */}
        {/* TAB 1: APPEARANCE                                              */}
        {/* ============================================================== */}
        {activeTab === "appearance" && (
          <div className="space-y-8 w-full">
            {/* Section 1: Color Mode with Relocated Workspace Frame Segmented Control */}
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-sm font-bold text-textPrimary tracking-tight">Color mode</h2>
                  <p className="text-xs text-textSecondary">
                    Light, dark, or follow your device settings with smooth day/night adaptation.
                  </p>
                </div>

                {/* Relocated Segmented Control: Night | Quiet | Campus */}
                <div className="inline-flex rounded-full bg-canvas p-1 border border-border gap-1 transition-colors duration-300 shrink-0 self-start sm:self-auto">
                  {(["Night", "Quiet", "Campus"] as const).map((label) => {
                    const frameKey = label.toLowerCase() as WorkspaceFrame;
                    const isSelected = workspaceFrame === frameKey;
                    return (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setWorkspaceFrame(frameKey)}
                        className={cn(
                          "min-h-[32px] sm:min-h-[34px] rounded-full px-3.5 py-1 text-xs font-semibold transition-all duration-300 cursor-pointer",
                          isSelected
                            ? "bg-surface text-textPrimary shadow-sm font-bold"
                            : "text-textSecondary hover:text-textPrimary"
                        )}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {/* Light Card */}
                <button
                  type="button"
                  onClick={() => setColorMode("light")}
                  className={cn(
                    "group cursor-pointer text-left rounded-2xl border p-3.5 transition-colors duration-300 flex flex-col justify-between hover:shadow-xs",
                    colorMode === "light"
                      ? "border-primary ring-2 ring-primary/20 bg-surface shadow-2xs"
                      : "border-border bg-surface hover:border-divider-dash"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-border bg-canvas transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewLight />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-textPrimary block transition-colors duration-300">Light</span>
                      <span className="text-[11px] text-textSecondary transition-colors duration-300">Daytime soft academic palette</span>
                    </div>
                    {colorMode === "light" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-text shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-primary-text" />
                      </div>
                    )}
                  </div>
                </button>

                {/* Dark Card */}
                <button
                  type="button"
                  onClick={() => setColorMode("dark")}
                  className={cn(
                    "group cursor-pointer text-left rounded-2xl border p-3.5 transition-colors duration-300 flex flex-col justify-between hover:shadow-xs",
                    colorMode === "dark"
                      ? "border-primary ring-2 ring-primary/20 bg-surface shadow-2xs"
                      : "border-border bg-surface hover:border-divider-dash"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-border bg-canvas transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewDark />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-textPrimary block transition-colors duration-300">Dark</span>
                      <span className="text-[11px] text-textSecondary transition-colors duration-300">Deep obsidian night workspace</span>
                    </div>
                    {colorMode === "dark" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-text shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-primary-text" />
                      </div>
                    )}
                  </div>
                </button>

                {/* System Card */}
                <button
                  type="button"
                  onClick={() => setColorMode("system")}
                  className={cn(
                    "group cursor-pointer text-left rounded-2xl border p-3.5 transition-colors duration-300 flex flex-col justify-between hover:shadow-xs",
                    colorMode === "system"
                      ? "border-primary ring-2 ring-primary/20 bg-surface shadow-2xs"
                      : "border-border bg-surface hover:border-divider-dash"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-border bg-canvas transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewSystem />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-textPrimary block transition-colors duration-300">System</span>
                      <span className="text-[11px] text-textSecondary transition-colors duration-300">Matches OS appearance mode</span>
                    </div>
                    {colorMode === "system" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-text shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-primary-text" />
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* 2-Column Grid (Left: Workspace Theme, Right: Course Folders) */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 border-t border-border pt-8 transition-colors duration-300 items-start">
              {/* Left Column: Workspace Theme (Minimized to interactive circular color buttons) */}
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="text-sm font-bold text-textPrimary tracking-tight">Workspace Theme</h2>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary font-mono">
                      {activeTheme.name}
                    </span>
                  </div>
                  <p className="text-xs text-textSecondary leading-relaxed mt-1">
                    Choose from the {APPEARANCE_THEMES.length} Kyu appearance themes. Colour is the only thing that changes.
                  </p>
                </div>

                {/* Minimal row of interactive circular color buttons */}
                <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap p-4 rounded-2xl border border-border/70 bg-canvas/40 shadow-2xs">
                  {APPEARANCE_THEMES.map((theme) => {
                    const isSelected = workspaceTheme === theme.id;
                    const primaryColor = resolvedDark ? theme.dark.primary : theme.light.primary;
                    return (
                      <button
                        key={theme.id}
                        type="button"
                        onClick={() => setWorkspaceTheme(theme.id)}
                        className={cn(
                          "group relative flex h-9 w-9 items-center justify-center rounded-full transition-all duration-200 cursor-pointer shadow-2xs",
                          isSelected
                            ? "ring-2 ring-primary ring-offset-2 ring-offset-surface scale-110 shadow-sm"
                            : "hover:scale-110 hover:shadow-xs opacity-85 hover:opacity-100"
                        )}
                        style={{ backgroundColor: primaryColor }}
                        title={`${theme.name} · ${theme.personality}`}
                        aria-label={`Select ${theme.name} theme`}
                      >
                        {isSelected && (
                          <SoftAnimatedCheckmark className="h-4 w-4 text-white drop-shadow-xs" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Active Theme Personality Caption */}
                <div className="rounded-xl border border-border/60 bg-surface p-3.5 text-xs shadow-2xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-textPrimary">{activeTheme.name}</span>
                    <span className="text-[10px] font-mono text-muted">
                      {resolvedDark ? activeTheme.dark.primary : activeTheme.light.primary}
                    </span>
                  </div>
                  <p className="text-xs text-textSecondary leading-relaxed">
                    {activeTheme.personality}
                  </p>
                </div>
              </div>

              {/* Right Column: Course Folders (Paginated: 3 per page with Solid Icons & Wheel Trigger) */}
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-sm font-bold text-textPrimary tracking-tight">Course Folders</h2>
                    <p className="text-xs text-textSecondary leading-relaxed mt-1">
                      Click each course&apos;s color wheel to customize multi-layer folder colors.
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-textTertiary shrink-0">
                    {courses.length} courses
                  </span>
                </div>

                <div className="space-y-2.5 min-h-[178px]">
                  {paginatedCourses.map((course) => {
                    const visuals = resolveCourseVisuals({
                      course,
                      courseColors,
                      customCourseColors,
                      workspaceTheme,
                      workspaceFrame,
                      isDark: resolvedDark,
                    });
                    const activeLayers = {
                      layer1: visuals.folderPocketBg,
                      layer2: visuals.folderBackBg,
                      layer3: visuals.textHex,
                    };
                    const defaultKey = getDefaultCourseColorKey(course);
                    const hasCustomColor =
                      visuals.isCustomized ||
                      (Boolean(courseColors[course.id]) && courseColors[course.id] !== defaultKey);

                    return (
                      <div
                        key={course.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-canvas/40 dark:bg-surface/50 p-3 sm:px-4 sm:py-3 transition-colors duration-200 hover:bg-surface hover:border-border shadow-2xs"
                      >
                        {/* Course Folder Identity */}
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            style={{
                              backgroundColor: activeLayers.layer1,
                              borderColor: activeLayers.layer2,
                            }}
                            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border shadow-2xs transition-all duration-200"
                          >
                            <SoftFolderIcon
                              className="h-4.5 w-4.5 shrink-0"
                              style={{ color: calculateFolderIconColor(activeLayers.layer1) }}
                            />
                          </div>

                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-textPrimary truncate">
                                {course.name}
                              </span>
                              <span
                                style={{
                                  backgroundColor: activeLayers.layer1,
                                  color: activeLayers.layer3,
                                  borderColor: activeLayers.layer2,
                                }}
                                className="rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-bold shrink-0"
                              >
                                {course.code}
                              </span>
                            </div>
                            <p className="text-[11px] text-textSecondary truncate mt-0.5">
                              {sourceLabel(course.provider, "Google Classroom")}{" "}
                              · {visuals.isCustomized ? `Custom ${visuals.baseHex}` : "Theme default"}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {hasCustomColor && (
                            <button
                              type="button"
                              onClick={() => handleResetSingleCourseColor(course)}
                              title={`Reset ${course.name} to default course color`}
                              aria-label={`Reset ${course.name} to default course color`}
                              className="inline-flex h-8 items-center gap-1 rounded-full border border-border bg-surface px-2.5 text-[11px] font-semibold text-textSecondary hover:text-textPrimary hover:bg-canvas transition-colors cursor-pointer"
                            >
                              <SoftRotateCcwIcon className="h-3 w-3 shrink-0" />
                              <span className="hidden sm:inline">Reset</span>
                            </button>
                          )}

                          {/* Interactive Chromatic Color Wheel Button triggering Customizer Modal */}
                          <button
                            type="button"
                            onClick={() => setCustomizingCourse(course)}
                            style={{
                              backgroundColor: activeLayers.layer1,
                              borderColor: activeLayers.layer2,
                            }}
                            className="group relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border shadow-2xs hover:scale-110 hover:shadow-xs active:scale-95 transition-all cursor-pointer ring-offset-2 ring-offset-surface hover:ring-2 hover:ring-primary/40"
                            title={`Customize multi-layer folder colors for ${course.name}`}
                            aria-label={`Customize multi-layer folder colors for ${course.name}`}
                          >
                            <SoftColorWheelIcon className="h-4.5 w-4.5 transition-transform duration-700 ease-out group-hover:rotate-[360deg] group-hover:scale-110" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Unified Universal Pagination */}
                {totalCoursePages > 1 && (
                  <UniversalPagination
                    currentPage={coursePageIndex + 1}
                    totalPages={totalCoursePages}
                    onPageChange={(page) => setCoursePageIndex(page - 1)}
                    totalItems={courses.length}
                    itemsPerPage={COURSES_PER_PAGE}
                    className="mt-4 pt-3"
                  />
                )}
              </div>
            </div>

            {/* Footer Actions & Local Profile Disclaimer */}
            <div className="flex flex-col gap-4 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between transition-colors duration-300">
              <p className="text-[11px] text-textSecondary max-w-sm leading-relaxed">
                Appearance changes only how Kyu looks for you. It never mutates course data or any status in Google Classroom or CourseBridge.
              </p>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border bg-surface px-5 py-2.5 text-xs font-semibold text-textPrimary hover:bg-canvas transition-colors duration-300 cursor-pointer shadow-xs"
                >
                  <SoftRotateCcwIcon className="h-3.5 w-3.5" />
                  <span>Reset to default</span>
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-primary-text shadow-sm hover:opacity-90 transition-all cursor-pointer"
                >
                  Save changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: ACCOUNT & CONNECTIONS (Unified Identity & LMS Dashboard) */}
        {/* ============================================================== */}
        {(activeTab === "account-connections" || (activeTab as string) === "connections" || (activeTab as string) === "account") && (
          <div className="space-y-8 w-full">
            {/* Core 2-Column Architecture: Left = Identity & Data, Right = Integrations */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              {/* Left Column: Academic Identity & Personal Data */}
              <div className="flex flex-col gap-6">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-textPrimary tracking-tight">Academic Identity</h2>
                  <p className="text-xs text-textSecondary">
                    Your signed-in Kyu profile and saved-task storage.
                  </p>
                </div>

                {/* User Profile Card */}
                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/40 p-5 space-y-4 shadow-2xs">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-sm font-black text-primary-text shadow-xs shrink-0">
                      {student.initials}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm font-bold text-textPrimary truncate">{student.fullName}</h3>
                      <p className="text-xs text-textSecondary truncate">{student.email}</p>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 pt-0.5 text-xs text-textSecondary">
                        <span className="inline-flex items-center rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] font-medium text-textPrimary">
                          {student.canTeach ? "Teacher account" : "Student account"}
                        </span>
                        <span aria-hidden="true" className="text-textTertiary">·</span>
                        <span className="text-[11px] text-textTertiary">{student.timezone}</span>
                      </div>
                    </div>
                  </div>
                  <div className="border-t border-border/70 pt-3.5 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-textSecondary">Signed in to Kyu</span>
                    <SignOutButton />
                  </div>
                </div>

                {/* Personal Data Retention Card */}
                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/40 p-5 space-y-1.5 shadow-2xs">
                  <h3 className="text-xs font-bold text-textPrimary">Personal Data Retention</h3>
                  <p className="text-xs leading-relaxed text-textSecondary">
                    Personal tasks stay saved to your Kyu account across sessions. Appearance preferences stay on this browser, and synced coursework is saved after each successful sync.
                  </p>
                </div>

                {/* Section: What each status means (Relocated to balance columns and fill empty left space) */}
                <details className="group space-y-3 pt-1">
                  <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between gap-2 rounded-xl border border-border bg-canvas/60 dark:bg-surface/40 px-4 text-xs font-bold text-textPrimary hover:bg-hover transition-colors [&::-webkit-details-marker]:hidden">
                    <span>What each connection status means</span>
                    <SoftChevronDownIcon className="h-3.5 w-3.5 shrink-0 text-textSecondary transition-transform group-open:rotate-180" />
                  </summary>

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    {CONNECTION_STATUS_LEGEND.map((item) => (
                      <div key={item.label} className="rounded-xl border border-border bg-surface p-3.5 space-y-1.5 shadow-2xs">
                        <div className={cn("flex items-center gap-2 text-xs font-semibold", item.textClass)}>
                          <span className={cn("h-2 w-2 shrink-0 rounded-full", item.dotClass)} />
                          <span>{item.label}</span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-textSecondary">
                          {item.description}
                        </p>
                      </div>
                    ))}
                  </div>
                </details>
              </div>

              {/* Right Column: Connected LMS Platforms (first on phones, where sync is the reason to open Settings) */}
              <div className="order-first flex flex-col gap-6 lg:order-none">
                <div className="space-y-1">
                  <h2 className="text-sm font-bold text-textPrimary tracking-tight">Connected Platforms</h2>
                  <p className="text-xs text-textSecondary">
                    Link your LMS accounts and manually refresh courses and coursework.
                  </p>
                </div>

                <GoogleConnectionCard key={student.id} />

                <SimulatedLmsConnectionCard key={`simulated-${student.id}`} />

                <p className="text-[11px] leading-relaxed text-textSecondary">
                  Kyu AI can only use indexed course materials you have access to; connecting a provider does not grant access to every file.
                </p>
              </div>
            </div>

            {/* Secondary Actions: Import & File Storage note */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-border pt-6 sm:pt-8">
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-canvas/60 dark:bg-surface/40 p-4 text-xs shadow-2xs">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface text-textSecondary">
                    <SoftFileTextIcon className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="font-bold text-textPrimary">Import from a file</h4>
                    <p className="text-[11px] text-textSecondary">Add deadlines from a CSV as personal tasks.</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="min-h-[40px] shrink-0 rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-textPrimary hover:bg-hover shadow-2xs transition-colors cursor-pointer"
                >
                  Import
                </button>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-border bg-canvas/60 dark:bg-surface/40 p-4 text-xs shadow-2xs">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface text-textSecondary">
                  <SoftFolderIcon className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="font-bold text-textPrimary">Your files stay where they are</h4>
                  <p className="mt-0.5 text-[11px] text-textSecondary leading-relaxed">
                    Submitted files live in Google Drive or SharePoint. Kyu keeps records and status only.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
      </div>

      {/* Course Color Multi-Layer Customizer Pop-up Modal */}
      {customizingCourse && (
        <CourseColorModal
          key={customizingCourse.id}
          isOpen={Boolean(customizingCourse)}
          onClose={() => setCustomizingCourse(null)}
          course={customizingCourse}
          initialLayers={getCourseActiveLayers(customizingCourse)}
          isDark={resolvedDark}
          workspaceTheme={workspaceTheme}
          workspaceFrame={workspaceFrame}
          hasCustomColor={
            Boolean(customCourseColors[customizingCourse.id]) ||
            (Boolean(courseColors[customizingCourse.id]) &&
              courseColors[customizingCourse.id] !== getDefaultCourseColorKey(customizingCourse))
          }
          onSave={handleSaveCustomColor}
          onResetToDefault={() => handleResetSingleCourseColor(customizingCourse)}
        />
      )}
    </PageContainer>
  );
}

export default function SettingsPage() {
  return <Suspense fallback={<PageContainer>Loading settings…</PageContainer>}><SettingsContent /></Suspense>;
}
