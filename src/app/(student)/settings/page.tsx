"use client";

import { useState } from "react";
import { PageContainer } from "@/components/layouts/page-container";
import {
  useThemeStore,
  ColorMode,
  AccentColor,
  WorkspaceFrame,
  ListDensity,
} from "@/stores/theme-store";
import { useAcademicStore } from "@/stores/academic-store";
import { cn } from "@/lib/utils";
import {
  SoftCheckIcon,
  SoftRotateCcwIcon,
  SoftFileTextIcon,
  SoftFolderIcon,
  SoftExternalLinkIcon,
  SoftShieldCheckIcon,
  SoftCheckCircleIcon,
  SoftAnimatedCheckmark,
  SoftThemePreviewLight,
  SoftThemePreviewDark,
  SoftThemePreviewSystem,
} from "@/components/atoms";
import { getPastelScheme } from "@/lib/course-pastels";
import { useStudent } from "@/components/auth/student-provider";
import { SignOutButton } from "@/components/auth/sign-out-button";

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
  const student = useStudent();
  const [activeTab, setActiveTab] = useState<"appearance" | "connections" | "account">("appearance");
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const {
    colorMode,
    accentColor,
    workspaceFrame,
    density,
    courseColors,
    setColorMode,
    setAccentColor,
    setWorkspaceFrame,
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

  const accentOptions: { id: AccentColor; label: string; hex: string; bgClass: string }[] = [
    { id: "campus-blue", label: "Campus Blue", hex: "#265dad", bgClass: "bg-[#265dad]" },
    { id: "teal", label: "Teal", hex: "#059669", bgClass: "bg-[#059669]" },
    { id: "violet", label: "Violet", hex: "#7C3AED", bgClass: "bg-[#7C3AED]" },
    { id: "clay", label: "Clay", hex: "#D97706", bgClass: "bg-[#D97706]" },
    { id: "graphite", label: "Graphite", hex: "#4B5563", bgClass: "bg-[#4B5563]" },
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
      <div className="inline-flex items-center rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60 text-xs gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("appearance")}
          className={cn(
            "min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "appearance"
              ? "bg-white text-gray-900 shadow-sm font-bold"
              : "text-gray-500 hover:text-gray-900"
          )}
        >
          Appearance
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("connections")}
          className={cn(
            "min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "connections"
              ? "bg-white text-gray-900 shadow-sm font-bold"
              : "text-gray-500 hover:text-gray-900"
          )}
        >
          Connections
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("account")}
          className={cn(
            "min-h-[36px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
            activeTab === "account"
              ? "bg-white text-gray-900 shadow-sm font-bold"
              : "text-gray-500 hover:text-gray-900"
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
      <div className="rounded-2xl border border-slate-200/70 bg-white p-6 sm:p-8 shadow-sm">
        {/* ============================================================== */}
        {/* TAB 1: APPEARANCE                                              */}
        {/* ============================================================== */}
        {activeTab === "appearance" && (
          <div className="space-y-8 max-w-4xl">
            {/* Section 1: Color Mode with Bespoke SVG Mini-UI Previews */}
            <div className="space-y-4">
              <div>
                <h2 className="text-sm font-bold text-gray-900 tracking-tight">Color mode</h2>
                <p className="text-xs text-muted">
                  Light, dark, or follow your device settings with smooth day/night adaptation.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                {/* Light Card */}
                <button
                  type="button"
                  onClick={() => setColorMode("light")}
                  className={cn(
                    "group cursor-pointer text-left rounded-2xl border p-3.5 transition-all flex flex-col justify-between hover:shadow-xs",
                    colorMode === "light"
                      ? "border-[#265dad] ring-2 ring-[#265dad]/20 bg-white shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-slate-200/80 bg-slate-50 transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewLight />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-900 block">Light</span>
                      <span className="text-[11px] text-gray-500">Daytime soft academic palette</span>
                    </div>
                    {colorMode === "light" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#265dad] text-white shadow-2xs">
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
                    "group cursor-pointer text-left rounded-2xl border p-3.5 transition-all flex flex-col justify-between hover:shadow-xs",
                    colorMode === "dark"
                      ? "border-[#265dad] ring-2 ring-[#265dad]/20 bg-white shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-slate-200/80 bg-slate-900 transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewDark />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-900 block">Dark</span>
                      <span className="text-[11px] text-gray-500">Deep obsidian night workspace</span>
                    </div>
                    {colorMode === "dark" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#265dad] text-white shadow-2xs">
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
                    "group cursor-pointer text-left rounded-2xl border p-3.5 transition-all flex flex-col justify-between hover:shadow-xs",
                    colorMode === "system"
                      ? "border-[#265dad] ring-2 ring-[#265dad]/20 bg-white shadow-2xs"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  )}
                >
                  <div className="h-28 w-full rounded-xl overflow-hidden border border-slate-200/80 bg-slate-100 transition-transform group-hover:scale-[1.01]">
                    <SoftThemePreviewSystem />
                  </div>
                  <div className="mt-3.5 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-gray-900 block">System</span>
                      <span className="text-[11px] text-gray-500">Matches OS appearance mode</span>
                    </div>
                    {colorMode === "system" && (
                      <div className="flex h-5 w-5 items-center justify-center rounded-full bg-[#265dad] text-white shadow-2xs">
                        <SoftAnimatedCheckmark className="h-3.5 w-3.5 text-white" />
                      </div>
                    )}
                  </div>
                </button>
              </div>
            </div>

            {/* Section 2: Accent Color Token Synchronization */}
            <div className="space-y-3.5 border-t border-slate-200/70 pt-8">
              <div>
                <h2 className="text-sm font-bold text-gray-900 tracking-tight">Accent color</h2>
                <p className="text-xs text-muted leading-relaxed">
                  Used for active navigation highlights, focus rings, and primary actions across QCU Hub.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                {accentOptions.map((opt) => {
                  const isSelected = accentColor === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAccentColor(opt.id)}
                      className="group flex flex-col items-center gap-2 focus:outline-hidden cursor-pointer"
                    >
                      <div
                        className={cn(
                          "flex h-10 w-10 items-center justify-center rounded-full transition-all group-hover:scale-110 shadow-2xs",
                          opt.bgClass,
                          isSelected && "ring-4 ring-offset-2 ring-[#265dad] ring-offset-white scale-105"
                        )}
                      >
                        {isSelected && (
                          <SoftAnimatedCheckmark className="h-4 w-4 text-white" />
                        )}
                      </div>
                      <span
                        className={cn(
                          "text-xs font-semibold transition-colors",
                          isSelected ? "text-gray-900 font-bold" : "text-gray-500"
                        )}
                      >
                        {opt.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 3: Workspace Frame with Capsule Pill Toggle */}
            <div className="space-y-3.5 border-t border-slate-200/70 pt-8">
              <div>
                <h2 className="text-sm font-bold text-gray-900 tracking-tight">Workspace frame</h2>
                <p className="text-xs text-muted leading-relaxed">
                  Night uses the deep `#16141e` sidebar panel. Quiet keeps it light. Campus tints it with your accent.
                </p>
              </div>

              <div className="inline-flex rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60 gap-1">
                {(["Night", "Quiet", "Campus"] as const).map((label) => {
                  const frameKey = label.toLowerCase() as WorkspaceFrame;
                  const isSelected = workspaceFrame === frameKey;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setWorkspaceFrame(frameKey)}
                      className={cn(
                        "min-h-[36px] min-w-[90px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                        isSelected
                          ? "bg-white text-gray-900 shadow-sm font-bold"
                          : "text-gray-500 hover:text-gray-900"
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 4: Course Folders with Pastel Color Palette & Interactive Pickers */}
            <div className="space-y-4 border-t border-slate-200/70 pt-8">
              <div>
                <h2 className="text-sm font-bold text-gray-900 tracking-tight">Course folders</h2>
                <p className="text-xs text-muted leading-relaxed">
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
                      className="flex flex-col gap-4 rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/70 p-4 sm:flex-row sm:items-center sm:justify-between transition-colors hover:bg-white hover:border-slate-300 shadow-2xs"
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
                            <span className="text-xs font-bold text-gray-900 truncate">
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
                          <p className="text-[11px] text-gray-500 mt-0.5 truncate">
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
                                borderColor: isSelected ? "#265dad" : pal.borderHex,
                              }}
                              className={cn(
                                "group relative flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-full border transition-all duration-200 cursor-pointer shadow-2xs",
                                isSelected
                                  ? "ring-2 ring-offset-2 ring-[#265dad] ring-offset-white scale-110 shadow-xs"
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
            <div className="space-y-3.5 border-t border-slate-200/70 pt-8">
              <div>
                <h2 className="text-sm font-bold text-gray-900 tracking-tight">List density</h2>
                <p className="text-xs text-muted leading-relaxed">
                  Compact fits more rows in My Work while maintaining WCAG accessible touch targets (minimum 44 px).
                </p>
              </div>

              <div className="inline-flex rounded-full bg-[#F3F4F6] p-1 border border-slate-200/60 gap-1">
                {(["Comfortable", "Compact"] as const).map((label) => {
                  const densityKey = label.toLowerCase() as ListDensity;
                  const isSelected = density === densityKey;
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => setDensity(densityKey)}
                      className={cn(
                        "min-h-[36px] min-w-[96px] rounded-full px-4 py-1.5 text-xs font-semibold transition-all cursor-pointer",
                        isSelected
                          ? "bg-white text-gray-900 shadow-sm font-bold"
                          : "text-gray-500 hover:text-gray-900"
                      )}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 6: Footer Actions & Local Profile Disclaimer */}
            <div className="flex flex-col gap-4 border-t border-slate-200/70 pt-8 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-[11px] text-muted max-w-sm leading-relaxed">
                Appearance changes only how QCU Hub looks for you. It never mutates course data or any status in Google Classroom or Microsoft Teams.
              </p>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleReset}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shadow-xs"
                >
                  <SoftRotateCcwIcon className="h-3.5 w-3.5" />
                  <span>Reset to default</span>
                </button>

                <button
                  type="button"
                  onClick={handleSave}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#265dad] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#1e4a8a] transition-all cursor-pointer"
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
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/50 p-5 space-y-4 shadow-2xs">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-100 text-xs font-black text-emerald-800">
                        GC
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-gray-900">Google Classroom</h3>
                        <p className="text-xs text-muted">Classes, coursework, and announcements</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-600 border border-slate-200">
                      ● Not connected
                    </span>
                  </div>

                  <div className="mt-4 space-y-1.5 text-xs text-muted border-t border-slate-200/70 pt-3">
                    <p className="font-semibold text-gray-900 text-[11px] uppercase tracking-wider">
                      What QCU Hub will ask for
                    </p>
                    <p>✓ See your classes, coursework, and announcements</p>
                    <p>✓ Attach a Drive file you choose and turn it in</p>
                    <p className="text-faint text-[11px]">
                      · Submitting works only where your professor attached the QCU Hub add-on
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    className="w-full min-h-[44px] rounded-xl bg-[#265dad] py-2.5 text-xs font-bold text-white shadow-xs hover:bg-[#1e4a8a] transition-colors cursor-pointer"
                  >
                    Connect Google Classroom
                  </button>
                  <span className="text-center text-[10px] text-faint">
                    Pilot: add-on in Draft testing
                  </span>
                </div>
              </div>

              {/* Microsoft Teams Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/50 p-5 space-y-4 shadow-2xs">
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-100 text-xs font-black text-indigo-800">
                        MT
                      </div>
                      <div>
                        <h3 className="text-sm font-bold text-gray-900">
                          Microsoft Teams for Education
                        </h3>
                        <p className="text-xs text-muted">Class assignments and posts</p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 border border-amber-200/50">
                      ● Needs school approval
                    </span>
                  </div>

                  {/* Waiting on QCU IT Callout Box */}
                  <div className="mt-4 rounded-xl border border-amber-200/80 bg-[#FFFBEB] p-3 text-xs space-y-1">
                    <span className="font-bold text-amber-900">
                      Waiting on QCU IT
                    </span>
                    <p className="text-amber-800 text-[11px] leading-relaxed">
                      Teams assignment access needs a school administrator to approve it. Your school email alone isn&apos;t enough. Until then, open assignments in Teams.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                  <button
                    type="button"
                    className="flex-1 min-h-[44px] rounded-xl bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                  >
                    Connect Microsoft Teams
                  </button>
                  <a
                    href="#"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#265dad] hover:underline shrink-0"
                  >
                    <span>How approval works</span>
                    <SoftExternalLinkIcon className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>

            {/* Section: What each status means */}
            <div className="space-y-3 border-t border-slate-200/70 pt-6">
              <div>
                <h2 className="text-sm font-bold text-gray-900">What each status means</h2>
                <p className="text-xs text-muted">
                  Shown per account, never as a blanket &ldquo;can submit&rdquo; promise.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-emerald-700">
                    <span className="h-2 w-2 rounded-full bg-emerald-600" />
                    <span>Connected</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Signed in and synced. Shows the last sync time.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <span className="h-2 w-2 rounded-full bg-slate-500" />
                    <span>Read-only</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Can read your work. Submitting happens in the original LMS.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#1E3A8A]">
                    <span className="h-2 w-2 rounded-full bg-[#265dad]" />
                    <span>Submit on eligible items</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Direct submit for assignments the provider allows. Others open in the LMS.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-700">
                    <span className="h-2 w-2 rounded-full bg-amber-600" />
                    <span>Needs school approval</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Your school&apos;s administrator must approve access first.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-slate-500">
                    <span className="h-2 w-2 rounded-full bg-slate-400" />
                    <span>Not connected</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Nothing linked yet. Demo or personal data only.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-3.5 space-y-1 text-xs shadow-2xs">
                  <div className="flex items-center gap-1.5 font-bold text-rose-700">
                    <span className="h-2 w-2 rounded-full bg-rose-600" />
                    <span>Connection error</span>
                  </div>
                  <p className="text-muted text-[11px] leading-relaxed">
                    Sign-in expired or access changed. Reconnect to refresh.
                  </p>
                </div>
              </div>
            </div>

            {/* Section: Import & File Storage note */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 border-t border-slate-200/70 pt-6">
              <div className="flex items-center justify-between rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-4 text-xs shadow-2xs">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <SoftFileTextIcon className="h-4 w-4" />
                  </div>
                  <div>
                    <h4 className="font-bold text-gray-900">Import from a file</h4>
                    <p className="text-[11px] text-muted">Add deadlines from a CSV as personal tasks.</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-gray-900 hover:bg-slate-50 shadow-2xs transition-colors cursor-pointer"
                >
                  Import
                </button>
              </div>

              <div className="flex items-start gap-3 rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-4 text-xs shadow-2xs">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600 shrink-0">
                  <SoftFolderIcon className="h-4 w-4" />
                </div>
                <div>
                  <h4 className="font-bold text-gray-900">Your files stay where they are</h4>
                  <p className="text-[11px] text-muted leading-relaxed">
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
            <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-5 space-y-3 shadow-2xs">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#265dad] text-sm font-black text-white shadow-xs shrink-0">
                  {student.initials}
                </div>
                <div>
                  <h2 className="text-sm font-bold text-gray-900">{student.fullName}</h2>
                  <p className="text-muted break-all">{student.email}</p>
                </div>
              </div>
              <div className="rounded-lg bg-white p-3 text-[11px] text-muted border border-slate-200">
                Student account · {student.timezone}
              </div>
            </div>

            <SignOutButton />

            <div className="rounded-2xl border border-slate-200/70 bg-[#F9FAFB]/60 p-5 space-y-2 shadow-2xs">
              <h3 className="font-bold text-gray-900">Personal Data Retention</h3>
              <p className="text-muted leading-relaxed text-[11px]">
                Personal tasks and local preferences are stored locally in your browser storage. External learning materials are never duplicated permanently.
              </p>
            </div>
          </div>
        )}
      </div>
    </PageContainer>
  );
}
