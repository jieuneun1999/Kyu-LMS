"use client";

import { useState } from "react";
import { PageContainer } from "@/components/layouts/page-container";
import {
  useThemeStore,
  AccentColor,
  WorkspaceFrame,
  ListDensity,
} from "@/stores/theme-store";
import { useAcademicStore } from "@/stores/academic-store";
import { cn } from "@/lib/utils";
import {
  SoftRotateCcwIcon,
  SoftFileTextIcon,
  SoftFolderIcon,
  SoftExternalLinkIcon,
  SoftCheckCircleIcon,
  SoftAnimatedCheckmark,
  SoftThemePreviewLight,
  SoftThemePreviewDark,
  SoftThemePreviewSystem,
} from "@/components/atoms";
import { DEMO_STUDENT } from "@/lib/constants";

interface CourseFolderColorOption {
  id: AccentColor;
  label: string;
  shortName: string;
  bgHex: string;
  borderHex: string;
  iconHex: string;
}

const COURSE_FOLDER_PALETTES: CourseFolderColorOption[] = [
  {
    id: "campus-blue",
    label: "Pastel Blue",
    shortName: "Blue",
    bgHex: "#EFF6FF",
    borderHex: "#BFDBFE",
    iconHex: "#1E3A8A",
  },
  {
    id: "teal",
    label: "Pastel Teal",
    shortName: "Teal",
    bgHex: "#ECFDF5",
    borderHex: "#A7F3D0",
    iconHex: "#064E3B",
  },
  {
    id: "violet",
    label: "Pastel Violet",
    shortName: "Violet",
    bgHex: "#FAF5FF",
    borderHex: "#E9D5FF",
    iconHex: "#581C87",
  },
  {
    id: "clay",
    label: "Pastel Amber",
    shortName: "Amber",
    bgHex: "#FEF3C7",
    borderHex: "#FDE68A",
    iconHex: "#92400E",
  },
  {
    id: "graphite",
    label: "Pastel Graphite",
    shortName: "Gray",
    bgHex: "#F3F4F6",
    borderHex: "#E5E7EB",
    iconHex: "#374151",
  },
];

export default function SettingsPage() {
  const [activeTab, setActiveTab] = useState<"appearance" | "connections" | "account">("appearance");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const {
    colorMode,
    workspaceFrame,
    workspaceTheme,
    density,
    courseColors,
    setColorMode,
    setWorkspaceFrame,
    setWorkspaceTheme,
    setDensity,
    setCourseColor,
    resetTheme,
  } = useThemeStore();

  const { courses } = useAcademicStore();

  const handleSave = () => {
    setSavedBanner("✓ Appearance preferences saved to your local profile!");
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const handleReset = () => {
    resetTheme();
    setSavedBanner("↺ Appearance preferences reset to default baseline!");
    setTimeout(() => setSavedBanner(null), 3000);
  };

  const workspaceThemeOptions: {
    id: typeof workspaceTheme;
    label: string;
    primaryHex: string;
    accentHex: string;
    desc: string;
  }[] = [
    {
      id: "milkglass-mint",
      label: "Milkglass Mint",
      primaryHex: "#2A7564",
      accentHex: "#D2EBDC",
      desc: "Calm, botanical & refined with soft seafoam tones",
    },
    {
      id: "lilac-soda",
      label: "Lilac Soda",
      primaryHex: "#6B57A8",
      accentHex: "#DCCBF6",
      desc: "Contemporary, creative & vibrant soft-purple wash",
    },
    {
      id: "blueberry-sorbet",
      label: "Blueberry Sorbet",
      primaryHex: "#3F5585",
      accentHex: "#C8DDF8",
      desc: "Modern, focused & futuristic slate-indigo (Default)",
    },
    {
      id: "midnight-sundae",
      label: "Midnight Sundae",
      primaryHex: "#4B4FC4",
      accentHex: "#E8D5FA",
      desc: "Deep ink backdrop with expressive pastel highlights",
    },
  ];

  return (
    <PageContainer className="space-y-6">
      {/* Top Header */}
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-xs text-muted font-medium">
          Connections, appearance, and your student academic workspace.
        </p>
      </div>

      {/* Sub-Tabs: Clean Capsule Pill Navigation matching Dashboard Headers */}
      <div className="inline-flex items-center rounded-full bg-[#F3F4F6] dark:bg-[#070A14] p-1 border border-slate-200/60 dark:border-slate-800 text-xs gap-1 transition-colors duration-300">
        <button
          type="button"
          onClick={() => setActiveTab("appearance")}
          className={cn(
            "min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
            activeTab === "appearance"
              ? "bg-white dark:bg-surface text-gray-900 dark:text-text-primary shadow-sm font-bold"
              : "text-gray-500 dark:text-text-secondary hover:text-gray-900 dark:hover:text-text-primary"
          )}
        >
          Appearance
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("connections")}
          className={cn(
            "min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
            activeTab === "connections"
              ? "bg-white dark:bg-surface text-gray-900 dark:text-text-primary shadow-sm font-bold"
              : "text-gray-500 dark:text-text-secondary hover:text-gray-900 dark:hover:text-text-primary"
          )}
        >
          Connections
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("account")}
          className={cn(
            "min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
            activeTab === "account"
              ? "bg-white dark:bg-surface text-gray-900 dark:text-text-primary shadow-sm font-bold"
              : "text-gray-500 dark:text-text-secondary hover:text-gray-900 dark:hover:text-text-primary"
          )}
        >
          Account & data
        </button>
      </div>

      {/* Save / Reset Toast Banner */}
      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 p-3.5 text-xs font-semibold text-[#1E3A8A] animate-in fade-in slide-in-from-top-2 duration-200 shadow-2xs">
          <SoftCheckCircleIcon className="h-4 w-4 text-[#265dad]" />
          <span>{savedBanner}</span>
        </div>
      )}

      {/* Master Container Card: Unified, Refined Surface Card */}
      <div className="rounded-2xl border border-border bg-surface p-6 sm:p-8 shadow-sm transition-colors duration-300">
        {/* ============================================================== */}
        {/* TAB 1: APPEARANCE                                              */}
        {/* ============================================================== */}
        {activeTab === "appearance" && (
          <div className="space-y-8 max-w-4xl">
            {/* Section 1: Color Mode with Bespoke SVG Mini-UI Previews */}
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-textPrimary tracking-tight">Color mode</h2>
                <p className="text-xs text-textSecondary">
                  Light, dark, or follow your device settings with smooth day/night adaptation.
                </p>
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
                      : "border-border bg-surface hover:border-slate-300 dark:hover:border-slate-700"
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
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-white" />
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
                      : "border-border bg-surface hover:border-slate-300 dark:hover:border-slate-700"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-border bg-slate-900 transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewDark />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-textPrimary block transition-colors duration-300">Dark</span>
                      <span className="text-[11px] text-textSecondary transition-colors duration-300">Deep obsidian night workspace</span>
                    </div>
                    {colorMode === "dark" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-white" />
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
                      : "border-border bg-surface hover:border-slate-300 dark:hover:border-slate-700"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-border bg-slate-100 transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewSystem />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-textPrimary block transition-colors duration-300">System</span>
                      <span className="text-[11px] text-textSecondary transition-colors duration-300">Matches OS appearance mode</span>
                    </div>
                    {colorMode === "system" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-white shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-white" />
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* Section 2: Workspace Theme (Kyu Color System) */}
            <div className="space-y-4 border-t border-border pt-8 transition-colors duration-300">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-sm font-bold text-textPrimary tracking-tight">Workspace Theme</h2>
                  <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary font-mono">
                    Blueberry Sorbet Active
                  </span>
                </div>
                <p className="text-xs text-textSecondary leading-relaxed mt-1">
                  Choose from the 4 Kyu design system themes. Blueberry Sorbet is the canonical default.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 pt-1">
                {workspaceThemeOptions.map((opt) => {
                  const isSelected = workspaceTheme === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWorkspaceTheme(opt.id)}
                      className={cn(
                        "group cursor-pointer text-left rounded-2xl border p-4 transition-colors duration-300 flex flex-col justify-between hover:shadow-xs",
                        isSelected
                          ? "border-primary ring-2 ring-primary/20 bg-surface shadow-xs"
                          : "border-border bg-surface hover:border-slate-300 dark:hover:border-slate-700"
                      )}
                    >
                      {/* Theme Palette Swatch */}
                      <div
                        className="h-16 w-full rounded-xl overflow-hidden border border-border flex p-2.5 items-end justify-between transition-transform group-hover:scale-[1.01]"
                        style={{ backgroundColor: opt.accentHex }}
                      >
                        <div
                          className="h-7 px-2.5 rounded-lg shadow-2xs flex items-center justify-center text-[10px] font-bold text-white font-mono"
                          style={{ backgroundColor: opt.primaryHex }}
                        >
                          {opt.primaryHex}
                        </div>
                        <span className="text-[10px] font-bold text-slate-700 dark:text-slate-900 font-mono">
                          {opt.accentHex}
                        </span>
                      </div>

                      <div className="mt-3 flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-bold text-textPrimary block leading-tight transition-colors duration-300">
                            {opt.label}
                          </span>
                          <span className="text-[11px] text-textSecondary leading-tight mt-1 block transition-colors duration-300">
                            {opt.desc}
                          </span>
                        </div>
                        {isSelected && (
                          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-2xs mt-0.5">
                            <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-white" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Workspace Frame with Capsule Pill Toggle */}
            <div className="space-y-3.5 border-t border-border pt-8 transition-colors duration-300">
              <div>
                <h2 className="text-sm font-bold text-textPrimary tracking-tight transition-colors duration-300">Workspace frame</h2>
                <p className="text-xs text-textSecondary leading-relaxed">
                  Night uses the deep `#16141e` sidebar panel. Quiet keeps it light. Campus tints it with your accent.
                </p>
              </div>

              <div className="inline-flex rounded-full bg-canvas p-1 border border-border gap-1 transition-colors duration-300">
                {(["Night", "Quiet", "Campus"] as const).map((label) => {
                  const frameKey = label.toLowerCase() as WorkspaceFrame;
                  const isSelected = workspaceFrame === frameKey;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setWorkspaceFrame(frameKey)}
                      className={cn(
                        "min-h-[36px] min-w-[90px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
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

            {/* Section 4: Course Folders with Pastel Color Palette & Interactive Pickers */}
            <div className="space-y-4 border-t border-border pt-8 transition-colors duration-300">
              <div>
                <h2 className="text-sm font-bold text-textPrimary tracking-tight">Course folders</h2>
                <p className="text-xs text-textSecondary leading-relaxed">
                  Assign bespoke pastel washes to each course; the color palette synchronizes globally across Home, My Work, and Course Workspaces.
                </p>
              </div>

              <div className="space-y-3">
                {courses.map((course) => {
                  const currentCourseColor = courseColors[course.id] || "campus-blue";
                  const currentPalette =
                    COURSE_FOLDER_PALETTES.find((p) => p.id === currentCourseColor) ||
                    COURSE_FOLDER_PALETTES[0];

                  return (
                    <div
                      key={course.id}
                      className="flex flex-col gap-4 rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-4 sm:flex-row sm:items-center sm:justify-between transition-colors duration-300 hover:bg-surface hover:border-border shadow-2xs"
                    >
                      {/* Left: Course Folder Identity & Preview in Active Pastel Wash */}
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          style={{
                            backgroundColor: currentPalette.bgHex,
                            borderColor: currentPalette.borderHex,
                          }}
                          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-2xs transition-all duration-200"
                          title={`${course.code} active folder wash: ${currentPalette.label}`}
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            xmlns="http://www.w3.org/2000/svg"
                            className="h-5 w-5 transition-all duration-200"
                          >
                            {/* Distinct Rounded Top-Tab Folder Silhouette */}
                            <path
                              d="M3 7C3 5.34315 4.34315 4 6 4H9.5C10.2956 4 11.0587 4.31607 11.6213 4.87868L12.6213 5.87868C13.1839 6.44129 13.947 6.75736 14.7426 6.75736H18C19.6569 6.75736 21 8.10051 21 9.75736V16.75C21 18.4069 19.6569 19.75 18 19.75H6C4.34315 19.75 3 18.4069 3 16.75V7Z"
                              fill={currentPalette.bgHex}
                              stroke={currentPalette.iconHex}
                              strokeWidth="1.6"
                              strokeLinejoin="round"
                            />
                            {/* Interior Crease Line */}
                            <path
                              d="M3 10H21"
                              stroke={currentPalette.iconHex}
                              strokeWidth="1.4"
                              strokeOpacity="0.4"
                              strokeLinecap="round"
                            />
                          </svg>
                        </div>

                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-textPrimary truncate">
                              {course.code === "IM201" ? "Information Management" : course.name}
                            </span>
                            <span
                              style={{
                                backgroundColor: currentPalette.bgHex,
                                color: currentPalette.iconHex,
                                borderColor: currentPalette.borderHex,
                              }}
                              className="rounded-md border px-1.5 py-0.5 text-[10px] font-mono font-bold shrink-0 transition-colors"
                            >
                              {course.code}
                            </span>
                          </div>
                          <p className="text-[11px] text-textSecondary mt-0.5 truncate">
                            {course.provider === "google_classroom"
                              ? "Google Classroom"
                              : "Microsoft Teams"}{" "}
                            · Demo source
                          </p>
                        </div>
                      </div>

                      {/* Right: 5 Pastel Folder Color Choice Circles */}
                      <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                        {COURSE_FOLDER_PALETTES.map((pal) => {
                          const isSelected = currentCourseColor === pal.id;
                          return (
                            <button
                              key={pal.id}
                              type="button"
                              onClick={() => setCourseColor(course.id, pal.id)}
                              style={{
                                backgroundColor: pal.bgHex,
                                borderColor: isSelected ? "var(--primary)" : pal.borderHex,
                              }}
                              className={cn(
                                "group relative flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer shadow-2xs",
                                isSelected
                                  ? "ring-2 ring-offset-2 ring-primary ring-offset-surface scale-110 shadow-xs"
                                  : "hover:scale-110 hover:shadow-xs opacity-90 hover:opacity-100"
                              )}
                              title={`${pal.label} (${pal.bgHex})`}
                              aria-label={`Set ${course.name} to ${pal.label}`}
                            >
                              {isSelected && (
                                <SoftAnimatedCheckmark
                                  style={{ color: pal.iconHex }}
                                  className="h-3.5 w-3.5 shrink-0"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Section 5: List Density with Capsule Pill Toggle */}
            <div className="space-y-3.5 border-t border-border pt-8 transition-colors duration-300">
              <div>
                <h2 className="text-sm font-bold text-textPrimary tracking-tight transition-colors duration-300">List density</h2>
                <p className="text-xs text-textSecondary leading-relaxed">
                  Compact fits more rows in My Work while maintaining WCAG accessible touch targets (minimum 44 px).
                </p>
              </div>

              <div className="inline-flex rounded-full bg-canvas p-1 border border-border gap-1 transition-colors duration-300">
                {(["Comfortable", "Compact"] as const).map((label) => {
                  const densityKey = label.toLowerCase() as ListDensity;
                  const isSelected = density === densityKey;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setDensity(densityKey)}
                      className={cn(
                        "min-h-[36px] min-w-[96px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all duration-300 cursor-pointer",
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

            {/* Section 6: Footer Actions & Local Profile Disclaimer */}
            <div className="flex flex-col gap-4 border-t border-border pt-8 sm:flex-row sm:items-center sm:justify-between transition-colors duration-300">
              <p className="text-[11px] text-textSecondary max-w-sm leading-relaxed">
                Appearance changes only how QCU Hub looks for you. It never mutates course data or any status in Google Classroom or Microsoft Teams.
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
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-primary px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:opacity-90 transition-all cursor-pointer"
                >
                  Save changes
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: CONNECTIONS                                             */}
        {/* ============================================================== */}
        {activeTab === "connections" && (
          <div className="space-y-8 max-w-3xl">
            {/* Provider Cards */}
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {/* Google Classroom Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-4 shadow-2xs">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 dark:bg-emerald-950/60 text-xs font-black text-emerald-800 dark:text-emerald-300">
                        GC
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-textPrimary">Google Classroom</h3>
                        <p className="text-xs text-textSecondary">Classes, coursework, and announcements</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-surface px-2 py-0.5 text-[11px] font-semibold text-textSecondary border border-border">
                      ● Not connected
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-textSecondary border-t border-border pt-3">
                    <p className="font-semibold text-textPrimary text-[11px] uppercase tracking-wider">
                      What QCU Hub will ask for
                    </p>
                    <p>✓ See your classes, coursework, and announcements</p>
                    <p>✓ Attach a Drive file you choose and turn it in</p>
                    <p className="text-textTertiary text-[11px]">
                      · Submitting works only where your professor attached the QCU Hub add-on
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-border">
                  <button
                    type="button"
                    className="w-full min-h-[44px] rounded-xl bg-primary py-2.5 text-xs font-bold text-white shadow-xs hover:opacity-90 transition-colors cursor-pointer"
                  >
                    Connect Google Classroom
                  </button>
                  <span className="text-center text-[10px] text-textTertiary">
                    Pilot: add-on in Draft testing
                  </span>
                </div>
              </div>

              {/* Microsoft Teams Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-4 shadow-2xs">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 dark:bg-indigo-950/60 text-xs font-black text-indigo-800 dark:text-indigo-300">
                        MT
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-textPrimary">
                          Microsoft Teams for Education
                        </h3>
                        <p className="text-xs text-textSecondary">Class assignments and posts</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 dark:bg-amber-950/40 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 border border-amber-200/50 dark:border-amber-800/40">
                      ● Needs school approval
                    </span>
                  </div>

                  {/* Waiting on QCU IT Callout Box */}
                  <div className="mt-4 rounded-xl border border-amber-200/80 dark:border-amber-800/50 bg-[#FFFBEB] dark:bg-amber-950/20 p-3 text-xs space-y-1">
                    <span className="font-bold text-amber-900 dark:text-amber-300">
                      Waiting on QCU IT
                    </span>
                    <p className="text-amber-800 dark:text-amber-400 text-[11px] leading-relaxed">
                      Teams assignment access needs a school administrator to approve it. Your school email alone isn&apos;t enough. Until then, open assignments in Teams.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-border">
                  <button
                    type="button"
                    className="flex-1 min-h-[44px] rounded-xl bg-canvas dark:bg-surface border border-border py-2.5 text-xs font-bold text-textPrimary hover:bg-ground transition-colors cursor-pointer"
                  >
                    Connect Microsoft Teams
                  </button>
                  <a
                    href="#"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-link hover:underline shrink-0"
                  >
                    <span>How approval works</span>
                    <SoftExternalLinkIcon className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>

            {/* Section: What each status means */}
            <div className="space-y-3 border-t border-border pt-6">
              <div>
                <h2 className="text-sm font-bold text-textPrimary">What each status means</h2>
                <p className="text-xs text-textSecondary">
                  Shown per account, never as a blanket &ldquo;can submit&rdquo; promise.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    <span>Connected</span>
                  </div>
                  <p className="text-textSecondary text-[11px] leading-relaxed">
                    Signed in and synced. Shows the last sync time.
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-textSecondary">
                    <span className="h-2 w-2 rounded-full bg-slate-500" />
                    <span>Read-only</span>
                  </div>
                  <p className="text-textSecondary text-[11px] leading-relaxed">
                    Can read your work. Submitting happens in the original LMS.
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-primary">
                    <span className="h-2 w-2 rounded-full bg-primary" />
                    <span>Submit on eligible items</span>
                  </div>
                  <p className="text-textSecondary text-[11px] leading-relaxed">
                    Direct submit for assignments the provider allows. Others open in the LMS.
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-700 dark:text-amber-400">
                    <span className="h-2 w-2 rounded-full bg-amber-600" />
                    <span>Needs school approval</span>
                  </div>
                  <p className="text-textSecondary text-[11px] leading-relaxed">
                    Your school&apos;s administrator must approve access first.
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-textTertiary">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    <span>Not connected</span>
                  </div>
                  <p className="text-textSecondary text-[11px] leading-relaxed">
                    Nothing linked yet. Demo or personal data only.
                  </p>
                </div>

                <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-rose-700 dark:text-rose-400">
                    <span className="h-2 w-2 rounded-full bg-rose-600" />
                    <span>Connection error</span>
                  </div>
                  <p className="text-textSecondary text-[11px] leading-relaxed">
                    Sign-in expired or access changed. Reconnect to refresh.
                  </p>
                </div>
              </div>
            </div>

            {/* Section: Import & File Storage note */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-border pt-6">
              <div className="flex items-center justify-between rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-4 text-xs shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-canvas text-textSecondary">
                    <SoftFileTextIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-textPrimary">Import from a file</h4>
                    <p className="text-[11px] text-textSecondary">Add deadlines from a CSV as personal tasks.</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="min-h-[44px] rounded-xl border border-border bg-surface px-3.5 py-1.5 text-xs font-semibold text-textPrimary hover:bg-canvas shadow-2xs transition-colors cursor-pointer"
                >
                  Import
                </button>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-4 text-xs shadow-2xs">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-canvas text-textSecondary shrink-0">
                  <SoftFolderIcon className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-bold text-textPrimary">Your files stay where they are</h4>
                  <p className="text-[11px] text-textSecondary leading-relaxed">
                    Submitted files live in Google Drive or SharePoint. QCU Hub keeps records and status only.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: ACCOUNT & DATA                                          */}
        {/* ============================================================== */}
        {activeTab === "account" && (
          <div className="space-y-6 max-w-xl text-xs">
            <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary text-sm font-black text-white shadow-xs shrink-0">
                  {DEMO_STUDENT.initials}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-textPrimary">{DEMO_STUDENT.fullName}</h2>
                  <p className="text-textSecondary">{DEMO_STUDENT.email} · {DEMO_STUDENT.institution}</p>
                </div>
              </div>
              <div className="rounded-lg bg-surface p-3 text-[11px] text-textSecondary border border-border">
                QCU Student ID: {DEMO_STUDENT.studentNumber} · {DEMO_STUDENT.department}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-canvas/60 dark:bg-surface/50 p-5 space-y-2 shadow-2xs">
              <h3 className="font-bold text-textPrimary">Personal Data Retention</h3>
              <p className="text-textSecondary leading-relaxed text-[11px]">
                Personal tasks and local preferences are stored locally in your browser storage. External learning materials are never duplicated permanently.
              </p>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
