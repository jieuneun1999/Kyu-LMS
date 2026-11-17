"use client";

import { use, Suspense, useEffect, useState } from "react";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import Link from "next/link";
import { academicDate } from "@/features/academic-items/schedule";
import { useSearchParams } from "next/navigation";
import {
  SoftChevronLeftIcon,
  SoftExternalLinkIcon,
  SoftCheckIcon,
  SoftAlertCircleIcon,
  SoftSparkleIcon,
  SoftDownloadIcon,
  MaterialLabManualIcon,
  MaterialTopologyIcon,
  MaterialSyllabusIcon,
} from "@/components/atoms";
import { PageContainer } from "@/components/layouts/page-container";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { useUIStore } from "@/stores/ui-store";
import { cn } from "@/lib/utils";
import { getPastelScheme } from "@/lib/course-pastels";
import { CourseUpdatesFeed } from "@/components/organisms/course-updates-feed";
import { UniversalPagination } from "@/components/ui/UniversalPagination";
import { sourceLabel } from "@/features/academic-items/provider-label";
import { observationLabel } from "@/features/simulated-lms/contract";
import { openSimulatedMaterial } from "@/features/simulated-lms/client";
import type { AcademicItem } from "@/features/academic-items/types";

interface MaterialItem {
  id: string;
  title: string;
  description: string;
  size: string;
  type: "lab" | "topology" | "syllabus";
  /** Live simulated material: the Kyu item that proxies its download. */
  itemId?: string;
  fileName?: string;
}

function simulatedMaterial(item: AcademicItem): MaterialItem {
  const m = item.material;
  const category = m?.category ?? "file";
  return { id: item.id, itemId: item.id, title: item.title, fileName: m?.fileName ?? item.title,
    description: `${category.toUpperCase()} · version ${m?.version ?? 1}${m?.assignmentId ? " · linked to an assignment" : ""}${item.stale ? " · stale" : ""}`,
    size: "", type: category === "pptx" ? "lab" : category === "pdf" ? "syllabus" : "topology" };
}

const DEFAULT_MATERIALS_MAP: Record<string, MaterialItem[]> = {
  "course-net101": [
    {
      id: "mat-net-1",
      title: "Packet Tracer Lab Manual v3.pdf",
      description: "Lab guide and network topologies",
      size: "1.8 MB",
      type: "lab",
    },
    {
      id: "mat-net-2",
      title: "Routing Tables & Topology Diagram.pdf",
      description: "Reference schema for assignments 1 to 4",
      size: "920 KB",
      type: "topology",
    },
    {
      id: "mat-net-3",
      title: "Syllabus & Grading Criteria.pdf",
      description: "Term grading breakdown and policies",
      size: "450 KB",
      type: "syllabus",
    },
    {
      id: "mat-net-4",
      title: "Subnetting Cheat Sheet & VLSM Guide.pdf",
      description: "CIDR calculations and IP allocation tables",
      size: "620 KB",
      type: "lab",
    },
    {
      id: "mat-net-5",
      title: "OSPF Multi-Area Architecture Notes.pdf",
      description: "Area 0 backbone and router configurations",
      size: "1.2 MB",
      type: "topology",
    },
    {
      id: "mat-net-6",
      title: "Wireshark Protocol Analysis Cheatsheet.pdf",
      description: "Packet capture filters and frame analysis",
      size: "2.4 MB",
      type: "lab",
    },
    {
      id: "mat-net-7",
      title: "Midterm Exam Scope & Study Guide.pdf",
      description: "Modules 1 through 5 review checklist",
      size: "780 KB",
      type: "syllabus",
    },
  ],
  "course-im201": [
    {
      id: "mat-im-1",
      title: "Relational Schema Normalization Guide.pdf",
      description: "1NF, 2NF, 3NF and BCNF conversion rules",
      size: "1.4 MB",
      type: "lab",
    },
    {
      id: "mat-im-2",
      title: "PostgreSQL Advanced Queries Handbook.pdf",
      description: "Window functions, CTEs and indexing reference",
      size: "2.1 MB",
      type: "topology",
    },
    {
      id: "mat-im-3",
      title: "Database Course Syllabus 2026.pdf",
      description: "Term calendar, projects and grading scheme",
      size: "520 KB",
      type: "syllabus",
    },
  ],
};

const FALLBACK_MATERIALS: MaterialItem[] = [
  {
    id: "mat-fb-1",
    title: "Course Syllabus & Grading Criteria.pdf",
    description: "Course schedule, learning outcomes and policies",
    size: "450 KB",
    type: "syllabus",
  },
  {
    id: "mat-fb-2",
    title: "Lecture Notes & Reading Deck Week 1-4.pdf",
    description: "Foundational concepts and reading references",
    size: "3.2 MB",
    type: "lab",
  },
  {
    id: "mat-fb-3",
    title: "Course Project Guidelines & Rubric.pdf",
    description: "Milestone schedule and submission checklist",
    size: "820 KB",
    type: "topology",
  },
];

const knowledgeLabels: Record<string, string> = {
  discovered: "Not indexed", queued: "Queued", processing: "Processing", indexed: "Indexed", failed: "Indexing failed",
  permission_required: "Access required", unsupported: "Unsupported", removed: "Removed from index",
};

function CourseMaterialsCard({ materials, sourceUrl, courseId }: { materials: MaterialItem[]; sourceUrl?: string; courseId: string }) {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const ownerId = useAcademicStore(state => state.ownerId);
  const [knowledge, setKnowledge] = useState<{ courseId: string; ownerId: string; rows: Record<string, string>;
    google: { id: string; title: string; url?: string; label: string }[] }>();
  useEffect(() => {
    if (!ownerId || !isUuid(courseId)) return;
    let active = true;
    void workspaceApi(ownerId, `/api/ai/knowledge?courseId=${courseId}`).then(value => {
      if (!active || !Array.isArray(value)) return;
      setKnowledge({ courseId, ownerId, rows: Object.fromEntries(value.flatMap((row: unknown) =>
        isObject(row) && isUuid(row.itemId) && typeof row.status === "string" && Object.hasOwn(knowledgeLabels, row.status)
          ? [[row.itemId, knowledgeLabels[row.status]]] : [])), google: value.flatMap((row: unknown) => {
        if (!isObject(row) || row.provider !== "google_classroom" || typeof row.sourceId !== "string" || typeof row.title !== "string" ||
            typeof row.status !== "string" || !Object.hasOwn(knowledgeLabels, row.status)) return [];
        const url = typeof row.url === "string" && /^https:\/\/(drive|docs|classroom)\.google\.com\//.test(row.url) ? row.url : undefined;
        return [{ id: row.sourceId, title: row.title, url, label: knowledgeLabels[row.status] }];
      }) });
    }).catch(() => {});
    return () => { active = false; };
  }, [courseId, ownerId, materials.length]);
  async function download(mat: MaterialItem) {
    const ownerId = useAcademicStore.getState().ownerId;
    if (!mat.itemId || !ownerId || downloading) return;
    setDownloading(mat.id); setDownloadError(null);
    try { await openSimulatedMaterial(ownerId, mat.itemId, mat.fileName ?? mat.title); }
    catch (e) { setDownloadError(e instanceof Error ? e.message : "The material could not be opened."); }
    finally { setDownloading(null); }
  }
  // Phase 1: Pagination State Logic
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 5;
  const paginatedMaterials = materials.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const totalPages = Math.ceil(materials.length / ITEMS_PER_PAGE);
  const currentKnowledge = knowledge?.courseId === courseId && knowledge.ownerId === ownerId ? knowledge : undefined;
  const google = currentKnowledge?.google ?? [];

  return (
    <div className="rounded-2xl border border-border/70 bg-surface p-5 space-y-4 text-xs shadow-2xs">
      {/* Prominent Header */}
      <div className="flex items-center justify-between">
        <div className="space-y-0.5">
          <h3 className="font-bold text-textPrimary text-sm tracking-tight">
            Course Materials
          </h3>
          <p className="text-[11px] text-muted">
            Reference files, lab guides & syllabi
          </p>
        </div>
        <span className="rounded-full bg-button-secondary border border-border/60 px-2 py-0.5 text-[10px] font-bold text-textSecondary shrink-0">
          {materials.length + google.length} {materials.length + google.length === 1 ? "file" : "files"}
        </span>
      </div>

      {/* Phase 2: Render the Constrained List with Stable Minimum Height */}
      <div
        className={cn(
          "divide-y divide-border/60 rounded-xl border border-border/60 bg-surface overflow-hidden transition-[min-height] duration-200",
          materials.length > ITEMS_PER_PAGE ? "min-h-[345px]" : "min-h-0"
        )}
      >
        {!materials.length && !google.length && <p className="p-3.5 text-muted">
          {sourceUrl ? <a className="font-semibold text-link hover:underline" href={sourceUrl} target="_blank" rel="noopener noreferrer">View materials in Google Classroom</a>
            : "No materials are saved for this course."}
        </p>}
        {google.map(file => (
          <div key={file.id} className="p-3.5">
            {file.url ? <a className="font-semibold text-link hover:underline" href={file.url} target="_blank" rel="noreferrer">{file.title}</a>
              : <p className="font-semibold text-textPrimary">{file.title}</p>}
            <p className="text-[10px] text-textSecondary">{file.label}</p>
          </div>
        ))}
        {paginatedMaterials.map((mat) => (
          <div
            key={mat.id}
            className="group flex items-center justify-between p-3.5 hover:bg-canvas/70 transition-colors gap-2.5"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              {mat.type === "lab" ? (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-info-bg/90 border border-info-border shadow-2xs group-hover:bg-info-bg/70 transition-colors">
                  <MaterialLabManualIcon className="h-5 w-5" />
                </div>
              ) : mat.type === "topology" ? (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-success-bg/90 border border-success-border shadow-2xs group-hover:bg-success-bg/70 transition-colors">
                  <MaterialTopologyIcon className="h-5 w-5" />
                </div>
              ) : (
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-button-secondary border border-border shadow-2xs group-hover:bg-pressed transition-colors">
                  <MaterialSyllabusIcon className="h-5 w-5" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="font-bold text-textPrimary truncate text-xs">
                  {mat.title}
                </p>
                <p className="text-[10px] text-muted truncate">
                  {mat.description}
                </p>
                {mat.itemId && <p className="text-[10px] text-textSecondary">
                  {currentKnowledge?.rows[mat.itemId] ?? "Not indexed"}
                </p>}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-medium text-faint hidden sm:inline">
                {mat.size}
              </span>
              <button
                type="button"
                onClick={() => void download(mat)}
                disabled={downloading === mat.id}
                className="rounded-lg border border-border p-1.5 hover:bg-button-secondary text-textSecondary hover:text-textPrimary transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-wait"
                title={`Download ${mat.title}`}
                aria-label={`Download ${mat.title}`}
              >
                <SoftDownloadIcon className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {downloadError && <p role="alert" className="text-[11px] text-danger">{downloadError}</p>}

      {/* Unified Universal Pagination (Compact Variant) */}
      {materials.length > ITEMS_PER_PAGE && (
        <UniversalPagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={setCurrentPage}
          variant="compact"
          totalItems={materials.length}
          itemsPerPage={ITEMS_PER_PAGE}
        />
      )}
    </div>
  );
}

interface CourseWorkspacePageProps {
  params: Promise<{ courseId: string }>;
}

function CourseWorkspaceContent({ params }: CourseWorkspacePageProps) {
  const resolvedParams = use(params);
  const searchParams = useSearchParams();
  const queryTab = searchParams?.get("tab");

  const { courses, items, updatePersonalProgress, events, pendingIds, materials } = useAcademicStore();
  const { courseColors, customCourseColors } = useThemeStore();
  const { openAIWithContext } = useUIStore();

  const [userTab, setUserTab] = useState<"updates" | "todos" | null>(null);

  const activeTab: "updates" | "todos" =
    userTab ?? (queryTab === "todos" ? "todos" : "updates");

  const setActiveTab = (tab: "updates" | "todos") => {
    setUserTab(tab);
  };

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
  const courseEvents = events.filter(
    (e) => e.courseId === course.id || (course.isDemo && e.courseCode === course.code)
  );
  const courseMaterials = course.isDemo ? DEFAULT_MATERIALS_MAP[course.id] || FALLBACK_MATERIALS
    : materials.filter((m) => m.courseId === course.id).map(simulatedMaterial);
  const openTasks = courseItems.filter((item) => item.personalProgress === "todo").length;
  const currentColor = courseColors[course.id] || "campus-blue";
  const pastel = getPastelScheme(currentColor);

  const handleCycleStatus = (itemId: string, current: string) => {
    const next: Record<string, "todo" | "done"> = {
      todo: "done",
      done: "todo",
    };
    updatePersonalProgress(itemId, next[current] || "todo");
  };

  const providerLabel = sourceLabel(course.provider, "Google Classroom");

  // Retrieve custom 3-layer color configuration from store (keyed by id or code)
  const storeCustom =
    customCourseColors[course.id] ||
    customCourseColors[course.code] ||
    (course.code === "IM201" ? customCourseColors["course-im201"] : undefined);

  return (
    <PageContainer className="space-y-6">
      {/* ═══ HERO: Streamlined Folder with Tab (Paperless) ═══ */}
      <div
        className="relative"
        style={{
          ["--custom-front" as string]: storeCustom?.layer1,
          ["--custom-back" as string]: storeCustom?.layer2,
          ["--custom-text" as string]: storeCustom?.layer3,
        }}
      >
        {/* Solid pastel folder tab: flush left-0, seamlessly fused with body */}
        <div
          className="w-40 sm:w-48 h-8 sm:h-9 rounded-t-2xl transition-colors bg-[var(--custom-back,var(--hero-folder-back))]"
          style={{ ["--hero-folder-back" as string]: pastel.folderBackBg }}
        />

        {/* Main solid front pocket hero container: seamlessly fused to tab (-mt-px), rounded-tl-none, with diffused drop shadow */}
        <div
          className="relative z-10 w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none px-6 sm:px-7 pt-6 pb-6 space-y-4 shadow-xl shadow-slate-200/70 dark:shadow-black/40 transition-colors -mt-px bg-[var(--custom-front,var(--hero-folder-pocket))] text-[var(--custom-text,inherit)]"
          style={{
            ["--hero-folder-pocket" as string]: pastel.folderPocketBg,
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
                  {course.isDemo ? "Demo source" : course.stale ? "Saved source · sync needed" : "Connected source"}
                </span>
              </div>
            </div>

            {/* Title + metadata */}
            <div className="space-y-1">
              <h1
                className="text-2xl font-black tracking-tight sm:text-3xl text-[var(--custom-text,var(--hero-code-color))]"
                style={{ ["--hero-code-color" as string]: pastel.codeTextColor }}
              >
                {course.name}
              </h1>
              <p className="text-xs font-semibold text-[var(--f-copy)]">
                {openTasks} open to-do{openTasks === 1 ? "" : "s"} · {courseMaterials.length} materials · {courseEvents.length} update{courseEvents.length === 1 ? "" : "s"}
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-black/10">
              <a
                href={
                  course.providerLink ?? course.sourceUrl ?? (course.provider === "google_classroom"
                    ? "https://classroom.google.com"
                    : "https://teams.microsoft.com")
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

      {/* Tabbed Navigation Menu (Clean - Only Updates and To-dos) */}
      <div className="flex items-center justify-between border-b border-border/70 pb-3">
        {/* 2 Tabs: Updates, To-dos */}
        <div className="inline-flex items-center rounded-full bg-segment p-1 border border-border/60 text-xs">
          {/* Tab 1: Updates */}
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
              {courseEvents.length}
            </span>
          </button>

          {/* Tab 2: To-dos */}
          <button
            type="button"
            onClick={() => setActiveTab("todos")}
            className={cn(
              "flex items-center gap-2 rounded-full px-3.5 py-1.5 font-semibold transition-all cursor-pointer",
              activeTab === "todos"
                ? "bg-surface text-textPrimary shadow-sm font-bold"
                : "text-textSecondary hover:text-textPrimary"
            )}
          >
            <span>To-dos</span>
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[10px] font-bold",
                activeTab === "todos"
                  ? pastel.badgeBg + " " + pastel.badgeText
                  : "bg-pressed/80 text-textSecondary"
              )}
            >
              {courseItems.length}
            </span>
          </button>
        </div>
      </div>

      {/* Main Grid: Left Tab Content (Col 8) + Right Permanently Docked Materials Column (Col 4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Updates or To-dos */}
        <div className="space-y-6 lg:col-span-8">
          {/* Tab 1: Updates */}
          {activeTab === "updates" && (
            <CourseUpdatesFeed
              courseId={course.id}
              courseCode={course.code}
              courseName={course.name}
              provider={course.provider}
              sampleCourse={course.isDemo}
            />
          )}

          {/* Tab 2: To-dos */}
          {activeTab === "todos" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] font-bold text-textSecondary tracking-wider">
                <span>{course.isDemo ? "OPEN TO-DOS" : "COURSEWORK AND TASKS"} · {courseItems.length}</span>
              </div>

              {courseItems.length === 0 ? (
                <div className="rounded-2xl border border-border/70 bg-surface p-8 text-center space-y-2 shadow-2xs">
                  <p className="text-xs font-semibold text-textPrimary">No open to-dos</p>
                  <p className="text-[11px] text-muted">
                    {course.isDemo ? "All coursework in " + course.code + " is complete." : "No coursework has been saved for this course. Sync " + providerLabel + " to check for updates."}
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
                          disabled={pendingIds.includes(item.id)}
                          aria-pressed={item.personalProgress === "done"}
                          aria-label={item.personalProgress === "done" ? "Reopen " + item.title : "Mark " + item.title + " done"}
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
                            {course.isDemo ? "Assignment · Due Mon, Oct 26 · in 2 days" :
                              (item.source === "personal" ? "Personal task" : "Assignment") +
                              (item.dueAt ? " · Due " + academicDate(item.dueAt, { dateStyle: "medium" }) : "")}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <span className="rounded-full bg-button-secondary border border-border/60 px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">
                          Personal · {item.personalProgress === "done" ? "Done" : "To do"}
                        </span>
                        {!course.isDemo && item.source === "simulated_lms" ? (
                          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", item.simulated?.confirmedAt ? "bg-success-bg text-success font-bold" : "bg-button-secondary text-textSecondary")}>{observationLabel(item.simulated ?? null)}</span>
                        ) : !course.isDemo ? (item.source !== "personal" && (item.officialStatus === "submitted" && !item.stale ? (
                          <span className="rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-bold text-success">Official · Turned in</span>
                        ) : (
                          <span className="rounded-full bg-button-secondary px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">Official · Check assignment</span>
                        ))) : course.code === "IM201" || item.id === "demo-im-201" ? (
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
                  {course.isDemo ? "This is demo data. Connect " + providerLabel + " to bring in " + course.code + " coursework."
                    : "Kyu’s To do and Done controls update your personal checklist. Open the assignment to check its official status."}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Permanently Docked Course Materials Dashboard */}
        <div className="space-y-6 lg:col-span-4">
          <CourseMaterialsCard materials={courseMaterials} sourceUrl={course.isDemo ? undefined : course.sourceUrl} courseId={course.id} />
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
