"use client";

import { use, Suspense, useState } from "react";
import Link from "next/link";
import {
  SoftChevronLeftIcon,
  SoftExternalLinkIcon,
  SoftCheckIcon,
  SoftAlertCircleIcon,
  SoftSparkleIcon,
  SoftDownloadIcon,
  SoftArrowRightIcon,
  MaterialLabManualIcon,
  MaterialTopologyIcon,
  MaterialSyllabusIcon,
} from "@/components/atoms";
import { PageContainer } from "@/components/layouts/page-container";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { COURSE_KEYS, courseSlotName, getPastelScheme } from "@/lib/course-pastels";

interface CourseWorkspacePageProps {
  params: Promise<{ courseId: string }>;
}

function CourseWorkspaceContent({ params }: CourseWorkspacePageProps) {
  const resolvedParams = use(params);
  const { courses, items, updatePersonalProgress } = useAcademicStore();
  const { courseColors, setCourseColor, workspaceTheme } = useThemeStore();
  const { openAIWithContext } = useUIStore();

  const [activeTab, setActiveTab] = useState<"requirements" | "materials" | "updates">("requirements");

  const course = courses.find((c) => c.id === resolvedParams.courseId);

  if (!course) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <h2 className="text-base font-bold text-ink">Course not found</h2>
        <p className="text-xs text-muted">
          The requested course record is not present in your synchronized directory.
        </p>
        <Link
          href="/courses"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-link hover:underline"
        >
          <SoftChevronLeftIcon className="h-3.5 w-3.5" />
          <span>Return to Courses</span>
        </Link>
      </PageContainer>
    );
  }

  const courseItems = items.filter((item) => item.courseId === course.id);
  const currentColor = courseColors[course.id] || "campus-blue";
  const pastel = getPastelScheme(currentColor);

  const colorOptions = COURSE_KEYS.map((id) => {
    const p = getPastelScheme(id);
    return { id, label: courseSlotName(workspaceTheme, id), bgHex: p.cardBgHex, dotHex: p.dotHex, iconHex: p.textHex };
  });

  const handleCycleStatus = (itemId: string, current: string) => {
    const next: Record<string, "todo" | "done"> = {
      todo: "done",
      done: "todo",
    };
    updatePersonalProgress(itemId, next[current] || "todo");
  };

  const providerLabel =
    course.provider === "google_classroom" ? "Google Classroom" : "Microsoft Teams";

  return (
    <PageContainer className="space-y-6">
      {/* ═══ HERO: Streamlined Folder with Tab (Paperless) ═══ */}
      <div className="relative">
        {/* Solid pastel folder tab: flush left-0, seamlessly fused with body */}
        <div
          className="w-40 sm:w-48 h-8 sm:h-9 rounded-t-2xl transition-colors"
          style={{ backgroundColor: pastel.folderBackBg }}
        />

        {/* Main solid front pocket hero container: seamlessly fused to tab (-mt-px), rounded-tl-none, with diffused drop shadow */}
        <div
          className="relative z-10 w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none px-6 sm:px-7 pt-6 pb-6 space-y-4 shadow-xl shadow-slate-200/70 dark:shadow-black/40 transition-colors -mt-px"
          style={{
            backgroundColor: pastel.folderPocketBg,
            ["--f-title" as string]: pastel.titleHex,
            ["--f-copy" as string]: pastel.copyHex,
          }}
        >
            {/* Breadcrumb + Provider badge */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <Link
                  href="/courses"
                  className="inline-flex items-center gap-1.5 font-semibold text-[var(--f-copy)] hover:text-[var(--f-title)] transition-colors group"
                >
                  <SoftChevronLeftIcon className="h-3.5 w-3.5 text-[var(--f-copy)] group-hover:text-[var(--f-title)] transition-colors" />
                  <span>Courses</span>
                  <span className="text-[var(--f-copy)]">/</span>
                  <span className="font-bold text-[var(--f-title)]">{course.code}</span>
                </Link>
              </div>

              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "rounded-md px-2.5 py-0.5 text-xs font-bold transition-colors shadow-2xs",
                    pastel.badgeBg,
                    pastel.badgeText
                  )}
                >
                  {providerLabel}
                </span>
                <span className="rounded-md bg-paper/90 border border-black/10 px-2 py-0.5 text-[11px] font-medium text-[var(--f-copy)] shadow-2xs">
                  Demo source
                </span>
              </div>
            </div>

            {/* Title + metadata */}
            <div className="space-y-1">
              <h1
                className="text-2xl font-black tracking-tight sm:text-3xl"
                style={{ color: pastel.codeTextColor }}
              >
                {course.name}
              </h1>
              <p className="text-xs font-semibold text-[var(--f-copy)]">
                {courseItems.length} open requirement · 3 materials · 1 unread update
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-black/10">
              <a
                href={
                  course.provider === "google_classroom"
                    ? "https://classroom.google.com"
                    : "https://teams.microsoft.com"
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs hover:bg-canvas transition-colors border border-border/80 hover:border-divider-dash"
              >
                <span>Open in {providerLabel}</span>
                <SoftExternalLinkIcon className="h-3 w-3 text-textSecondary" />
              </a>

              <Link
                href="/work"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textSecondary hover:text-textPrimary hover:bg-canvas transition-colors shadow-2xs hover:border-divider-dash"
              >
                <span>View in My Work</span>
              </Link>

              <button
                type="button"
                onClick={() =>
                  openAIWithContext({
                    title: `${course.code}: ${course.name}`,
                    courseCode: course.code,
                    url: `/courses/${course.id}`,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors cursor-pointer"
              >
                <SoftSparkleIcon className="h-3.5 w-3.5 text-primary-text" />
                <span>Ask AI about {course.code}</span>
              </button>
            </div>
          </div>
        </div>

      {/* Tabbed Navigation Menu (Clean - No Redundant Search Bar) */}
      <div className="flex items-center justify-between border-b border-border/70 pb-3">
        {/* 3 Tabs: Requirements, Materials, Updates */}
        <div className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab("requirements")}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer",
              activeTab === "requirements"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>Requirements</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                activeTab === "requirements"
                  ? pastel.badgeBg + " " + pastel.badgeText
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              {courseItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("materials")}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer",
              activeTab === "materials"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>Materials</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                activeTab === "materials"
                  ? pastel.badgeBg + " " + pastel.badgeText
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              3
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("updates")}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer",
              activeTab === "updates"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>Updates</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                activeTab === "updates"
                  ? pastel.badgeBg + " " + pastel.badgeText
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              1
            </span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Tab Content + Right Source/Folder-Color Column */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Requirements, Materials, or Updates */}
        <div className="space-y-6 lg:col-span-8">
          {/* Tab 1: Requirements */}
          {activeTab === "requirements" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] font-bold text-textSecondary tracking-wider">
                <span>OPEN REQUIREMENTS · {courseItems.length}</span>
              </div>

              {courseItems.length === 0 ? (
                <div className="rounded-2xl border border-border/70 bg-surface p-8 text-center space-y-2 shadow-2xs">
                  <p className="text-xs font-semibold text-textPrimary">No open requirements</p>
                  <p className="text-[11px] text-muted">
                    All coursework in {course.code} is complete.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border rounded-2xl border border-border/70 bg-surface overflow-hidden shadow-2xs">
                  {courseItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between text-xs hover:bg-canvas/60 transition-colors"
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleCycleStatus(item.id, item.personalProgress)}
                          className={cn(
                            "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full border-2 transition-colors cursor-pointer",
                            item.personalProgress === "done"
                              ? "border-done-border bg-done text-surface"
                              : "border-divider-dash hover:border-textSecondary"
                          )}
                          title="Click to toggle personal progress: To do <-> Done"
                        >
                          {item.personalProgress === "done" && <SoftCheckIcon className="h-2.5 w-2.5 text-surface" />}
                        </button>
                        <div>
                          <Link
                            href={`/work/${item.id}`}
                            className="font-bold text-textPrimary hover:text-link text-sm transition-colors"
                          >
                            {item.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted">
                            Assignment · Due Mon, Oct 26 · in 2 days
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <span className="rounded-full bg-button-secondary border border-border/60 px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">
                          Personal · {item.personalProgress === "done" ? "Done" : "To do"}
                        </span>
                        {course.code === "IM201" || item.id === "demo-im-201" ? (
                          <span className="rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-bold text-success">
                            Official · Turned in
                          </span>
                        ) : course.code === "DSA301" || item.id === "demo-dsa-301" ? (
                          <span className="rounded-full bg-warning-bg px-2.5 py-0.5 text-[11px] font-bold text-warning">
                            Official · Needs attention
                          </span>
                        ) : course.code === "PM101" || item.id === "demo-pm-101" ? (
                          <span className="rounded-full bg-warning-bg px-2.5 py-0.5 text-[11px] font-bold text-warning">
                            Official · Not confirmed
                          </span>
                        ) : course.code === "OOP201" || item.id === "demo-oop-201" ? (
                          <span className="rounded-full bg-pressed px-2.5 py-0.5 text-[11px] font-bold text-textPrimary">
                            Official · Submit in Classroom
                          </span>
                        ) : (
                          <span className="rounded-full bg-button-secondary px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">
                            Official · Not submitted
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Demo Notice */}
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3.5 text-xs text-muted shadow-2xs">
                <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-textTertiary" />
                <p className="text-[11px] leading-relaxed">
                  This is demo data. Connect {providerLabel} to bring in every {course.code} requirement,
                  including completed and returned work.
                </p>
              </div>
            </div>
          )}

          {/* Tab 2: Materials with Custom Bespoke SVG Icon Set */}
          {activeTab === "materials" && (
            <div className="space-y-4">
              <span className="text-[11px] font-bold text-textSecondary tracking-wider">
                COURSE MATERIALS · 3 FILES
              </span>
              <div className="divide-y divide-border rounded-2xl border border-border/70 bg-surface overflow-hidden shadow-2xs text-xs">
                {/* 1. Lab Manual: Custom Blue Document Icon */}
                <div className="group flex items-center justify-between p-4 sm:p-4.5 hover:bg-canvas/70 transition-colors">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-info-bg/90 border border-info-border shadow-2xs group-hover:bg-info-bg/70 transition-colors">
                      <MaterialLabManualIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-textPrimary truncate">Packet Tracer Lab Manual v3.pdf</p>
                      <p className="text-[11px] text-muted truncate">Lab guide and network topologies</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    <span className="text-[11px] font-medium text-faint">1.8 MB</span>
                    <button
                      type="button"
                      className="rounded-lg border border-border p-1.5 hover:bg-button-secondary text-textSecondary hover:text-textPrimary transition-colors cursor-pointer shadow-2xs"
                      title="Download Packet Tracer Lab Manual v3.pdf"
                    >
                      <SoftDownloadIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* 2. Topology Diagram: Custom Green Schematic Icon */}
                <div className="group flex items-center justify-between p-4 sm:p-4.5 hover:bg-canvas/70 transition-colors">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success-bg/90 border border-success-border shadow-2xs group-hover:bg-success-bg/70 transition-colors">
                      <MaterialTopologyIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-textPrimary truncate">Routing Tables & Topology Diagram.pdf</p>
                      <p className="text-[11px] text-muted truncate">Reference schema for assignments 1 to 4</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    <span className="text-[11px] font-medium text-faint">920 KB</span>
                    <button
                      type="button"
                      className="rounded-lg border border-border p-1.5 hover:bg-button-secondary text-textSecondary hover:text-textPrimary transition-colors cursor-pointer shadow-2xs"
                      title="Download Routing Tables & Topology Diagram.pdf"
                    >
                      <SoftDownloadIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* 3. Syllabus: Custom Multi-Layered Purple Document Stack Icon */}
                <div className="group flex items-center justify-between p-4 sm:p-4.5 hover:bg-canvas/70 transition-colors">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-button-secondary border border-border shadow-2xs group-hover:bg-pressed transition-colors">
                      <MaterialSyllabusIcon className="h-6 w-6" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-textPrimary truncate">Syllabus & Grading Criteria.pdf</p>
                      <p className="text-[11px] text-muted truncate">Term grading breakdown and policies</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 shrink-0 ml-3">
                    <span className="text-[11px] font-medium text-faint">450 KB</span>
                    <button
                      type="button"
                      className="rounded-lg border border-border p-1.5 hover:bg-button-secondary text-textSecondary hover:text-textPrimary transition-colors cursor-pointer shadow-2xs"
                      title="Download Syllabus & Grading Criteria.pdf"
                    >
                      <SoftDownloadIcon className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Updates */}
          {activeTab === "updates" && (
            <div className="space-y-4">
              <span className="text-[11px] font-bold text-textSecondary tracking-wider">
                COURSE ANNOUNCEMENTS · 1 POST
              </span>
              <div className="rounded-2xl border border-border/70 bg-surface p-5 space-y-3 text-xs shadow-2xs">
                <div className="flex items-center justify-between">
                  <span className="rounded-full bg-button-secondary border border-border/60 px-3 py-0.5 text-[11px] font-bold text-textPrimary">
                    Professor Roberto Santos
                  </span>
                  <span className="text-[11px] text-faint">Oct 24, 2026</span>
                </div>
                <h3 className="font-bold text-textPrimary text-sm">New routing instructions posted</h3>
                <p className="text-[12px] leading-relaxed text-muted">
                  Updated steps for the static routing lab have been attached. Please ensure you configure
                  IPv4 static and default routes strictly according to Topology Diagram 3.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Source Integration Details + Personal Folder Color Picker */}
        <div className="space-y-6 lg:col-span-4">
          {/* Source Details Card */}
          <div className="rounded-2xl border border-border/70 bg-surface p-5 space-y-4 text-xs shadow-2xs">
            <span className="text-[11px] font-bold text-textSecondary tracking-wider">
              SOURCE DETAILS
            </span>
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-muted">Platform</span>
                <span className="font-bold text-textPrimary">{providerLabel}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Sync Status</span>
                <span className="font-bold text-warning">Demo (Not connected)</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">Folder Code</span>
                <span className="font-mono font-bold text-textPrimary">{course.code}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-border">
              <Link
                href="/settings"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-link hover:underline"
              >
                <span>Manage connected sources</span>
                <SoftArrowRightIcon className="h-3 w-3" />
              </Link>
            </div>
          </div>

          {/* Folder Color Customization Card */}
          <div className="rounded-2xl border border-border/70 bg-surface p-5 space-y-3.5 text-xs shadow-2xs">
            <div>
              <span className="text-[11px] font-bold text-textSecondary tracking-wider">
                PERSONAL FOLDER COLOR
              </span>
              <p className="mt-1 text-[11px] text-muted">
                Changes your personal color scheme for this course folder across the entire workspace.
              </p>
            </div>

            {/* Swatches Grid */}
            <div className="grid grid-cols-5 gap-2 pt-1">
              {colorOptions.map((opt) => {
                const isSelected = currentColor === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setCourseColor(course.id, opt.id)}
                    className={cn(
                      "flex flex-col items-center justify-center gap-1.5 rounded-xl border p-2 text-center transition-all cursor-pointer",
                      isSelected
                        ? "border-primary ring-2 ring-primary/20 shadow-xs"
                        : "border-border hover:border-divider-dash"
                    )}
                    style={{ backgroundColor: opt.bgHex }}
                    title={`Select ${opt.label}`}
                  >
                    <span
                      className="h-4 w-4 rounded-full border shadow-2xs"
                      style={{
                        backgroundColor: opt.dotHex,
                        borderColor: opt.iconHex,
                      }}
                    />
                    <span className="text-[10px] font-bold line-clamp-1" style={{ color: opt.iconHex }}>
                      {opt.label.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </PageContainer>
  );
}

export default function CourseWorkspacePage({ params }: CourseWorkspacePageProps) {
  return (
    <Suspense
      fallback={
        <PageContainer className="py-16 text-center text-xs text-muted">
          Loading course workspace...
        </PageContainer>
      }
    >
      <CourseWorkspaceContent params={params} />
    </Suspense>
  );
}
