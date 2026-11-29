"use client";

import { use, Suspense, useEffect, useState } from "react";
import { workspaceApi } from "@/features/personal-tasks/client";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import Link from "next/link";
import { academicDate } from "@/features/academic-items/schedule";
import { currentWorkItems } from "@/features/academic-items/current-work";
import { useRouter, useSearchParams } from "next/navigation";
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
import { KyuMascot } from "@/components/mascot/kyu-mascot";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { CourseUpdatesFeed } from "@/components/organisms/course-updates-feed";
import { LectureList } from "@/components/lectures/lecture-list";
import type { LectureListData } from "@/features/lectures/domain";
import { presentLecture } from "@/features/lectures/presentation";
import { UniversalPagination } from "@/components/ui/UniversalPagination";
import { sourceLabel, workKindLabel, workSubmissionStatus } from "@/features/academic-items/provider-label";
import { isPersonalTask, isWorkItemDone } from "@/features/academic-items/work-status";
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
  url?: string;
  knowledgeLabel?: string;
  files?: { title: string; url?: string | null; studyUrl?: string; status?: string }[];
}

function simulatedMaterial(item: AcademicItem): MaterialItem {
  const m = item.material;
  const category = m?.category ?? "file";
  return { id: item.id, itemId: item.id, title: item.title, fileName: m?.fileName ?? item.title,
    description: `${category.toUpperCase()} · version ${m?.version ?? 1}${m?.assignmentId ? " · linked to an assignment" : ""}${item.stale ? " · stale" : ""}`,
    size: "", type: category === "pptx" ? "lab" : category === "pdf" ? "syllabus" : "topology" };
}

const knowledgeLabels: Record<string, string> = {
  discovered: "Waiting to be indexed",
  queued: "Waiting to be indexed",
  processing: "Indexing",
  indexed: "Indexed",
  failed: "Indexing failed",
  awaiting_permission: "Allow PDF access in Settings",
  permission_required: "Allow PDF access in Settings",
  retryable_failure: "Indexing failed · sync to try again",
  unsupported: "Unsupported for study",
  inaccessible: "File access unavailable",
  superseded: "An updated file is available",
  removed: "Removed from index",
};

function useCourseMaterialKnowledge(ownerId: string | null, courseId: string, materialCount: number) {
  const [knowledge, setKnowledge] = useState<{ courseId: string; ownerId: string; rows: Record<string, string>;
    google: { id: string; title: string; url?: string; label: string; driveFileId?: string; studyUrl?: string }[] }>();
  useEffect(() => {
    if (!ownerId || !isUuid(courseId)) return;
    let active = true;
    let pending = false;
    const refresh = () => {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      void workspaceApi(ownerId, `/api/ai/knowledge?courseId=${courseId}`).then(value => {
        if (!active || !Array.isArray(value)) return;
        const rows = Object.fromEntries(value.flatMap((row: unknown) =>
          isObject(row) && isUuid(row.itemId) && typeof row.status === "string" && Object.hasOwn(knowledgeLabels, row.status)
            ? [[row.itemId, knowledgeLabels[row.status]]] : []));
        const google = value.flatMap((row: unknown) => {
          if (!isObject(row) || row.provider !== "google_classroom" || typeof row.sourceId !== "string" || typeof row.title !== "string") return [];
          const studyUrl = row.status === "indexed" && isUuid(row.itemId) ? `/api/ai/citations/${row.itemId}` : undefined;
          const url = typeof row.url === "string" && /^https:\/\/(drive|docs|classroom)\.google\.com\//.test(row.url)
            ? row.url : undefined;
          const label = typeof row.status === "string" && Object.hasOwn(knowledgeLabels, row.status)
            ? knowledgeLabels[row.status] : "Study availability unknown";
          return [{ id: row.sourceId, title: row.title, url, label, studyUrl,
            driveFileId: typeof row.driveFileId === "string" ? row.driveFileId : undefined }];
        });
        setKnowledge({ courseId, ownerId, rows, google });
      }).catch(() => {}).finally(() => { pending = false; });
    };
    refresh();
    const interval = window.setInterval(refresh, 30_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [courseId, ownerId, materialCount]);
  return knowledge?.courseId === courseId && knowledge.ownerId === ownerId ? knowledge : undefined;
}

function classroomMaterialRows(
  items: AcademicItem[],
  knowledge: ReturnType<typeof useCourseMaterialKnowledge>,
  sourceUrl: string | undefined,
): MaterialItem[] {
  const matched = new Set<string>();
  const rows = items.map<MaterialItem>(item => {
    const files = item.attachments?.map(attachment => {
      const observations = attachment.kind === "drive_file" && attachment.externalId
        ? knowledge?.google.filter(file => file.driveFileId === attachment.externalId) ?? [] : [];
      observations.forEach(file => matched.add(file.id));
      const observed = observations.find(file => file.studyUrl) ?? observations[0];
      return { title: attachment.title, url: attachment.url, studyUrl: observed?.studyUrl, status: observed?.label };
    });
    return {
      id: item.id, title: item.title, type: "syllabus", size: "",
      description: [item.topicName, "Google Classroom", item.stale ? "Saved · may be stale" : null].filter(Boolean).join(" · "),
      url: item.sourceUrl ?? sourceUrl,
      files,
    };
  });
  for (const file of knowledge?.google ?? []) {
    if (matched.has(file.id)) continue;
    matched.add(file.id);
    rows.push({
      id: file.id, title: file.title, description: "Google Classroom", type: "syllabus", size: "",
      url: file.studyUrl ?? file.url ?? sourceUrl, knowledgeLabel: file.label,
    });
  }
  return rows;
}

function CourseMaterialsCard({ materials, sourceUrl, knowledge }: { materials: MaterialItem[]; sourceUrl?: string;
  knowledge: ReturnType<typeof useCourseMaterialKnowledge> }) {
  const [downloading, setDownloading] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string | null>(null);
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
  const totalPages = Math.ceil(materials.length / ITEMS_PER_PAGE);
  const page = Math.min(currentPage, Math.max(1, totalPages));
  const paginatedMaterials = materials.slice(
    (page - 1) * ITEMS_PER_PAGE,
    page * ITEMS_PER_PAGE
  );

  return (
    <div className="rounded-2xl border border-border/70 bg-surface p-4 sm:p-5 space-y-4 text-xs shadow-2xs min-w-0">
      {/* Prominent Header */}
      <div className="flex items-center justify-between gap-2 min-w-0">
        <div className="space-y-0.5 min-w-0">
          <h3 className="font-bold text-textPrimary text-sm tracking-tight">
            Course Materials
          </h3>
          <p className="text-[11px] text-muted">
            Reference files, lab guides & syllabi
          </p>
        </div>
        <span className="rounded-full bg-button-secondary border border-border/60 px-2 py-0.5 text-[10px] font-bold text-textSecondary shrink-0">
          {materials.length} {materials.length === 1 ? "file" : "files"}
        </span>
      </div>

      {/* Phase 2: Render the Constrained List with Stable Minimum Height */}
      <div
        className={cn(
          "divide-y divide-border/60 rounded-xl border border-border/60 bg-surface overflow-hidden transition-[min-height] duration-200",
          materials.length > ITEMS_PER_PAGE ? "min-h-[345px]" : "min-h-0"
        )}
      >
        {!materials.length && <p className="p-3.5 text-muted">
          {sourceUrl ? <a className="font-semibold text-link hover:underline" href={sourceUrl} target="_blank" rel="noopener noreferrer">View materials in Google Classroom</a>
            : <KyuEmptyState pose="magnifier" title="No materials are saved for this course.">Files your teacher shares will show up here.</KyuEmptyState>}
        </p>}
        {paginatedMaterials.map((mat) => (
          <div
            key={mat.id}
            className="group flex items-center justify-between p-3 sm:p-3.5 hover:bg-canvas/70 transition-colors gap-2.5 min-w-0"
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
                {mat.itemId && <p className="text-[10px] text-textSecondary truncate">
                  {knowledge?.rows[mat.itemId] ?? "Not indexed"}
                </p>}
                {mat.knowledgeLabel && <p className="text-[10px] text-textSecondary">{mat.knowledgeLabel}</p>}
                {mat.files?.map((file, index) => (
                  <div key={index} className="mt-1 flex min-w-0 flex-wrap items-baseline gap-x-2 text-[10px] text-textSecondary">
                    {file.url ? <a href={file.url} target="_blank" rel="noopener noreferrer" className="max-w-full truncate text-link hover:underline">{file.title}</a>
                      : <span className="max-w-full truncate">{file.title}</span>}
                    {file.studyUrl ? <a href={file.studyUrl} target="_blank" rel="noopener noreferrer" className="text-link hover:underline">Read indexed PDF</a>
                      : file.status}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] font-medium text-faint hidden sm:inline">
                {mat.size}
              </span>
              {mat.url && <a
                href={mat.url} target="_blank" rel="noopener noreferrer"
                className="flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-border p-1.5 hover:bg-button-secondary text-textSecondary hover:text-textPrimary transition-colors shadow-2xs"
                title={`Open ${mat.title}`} aria-label={`Open ${mat.title}`}
              ><SoftExternalLinkIcon className="h-3.5 w-3.5" /></a>}
              {mat.itemId && <button
                type="button"
                onClick={() => void download(mat)}
                disabled={downloading === mat.id}
                className="flex min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 items-center justify-center rounded-lg border border-border p-1.5 hover:bg-button-secondary text-textSecondary hover:text-textPrimary transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-wait"
                title={`Download ${mat.title}`}
                aria-label={`Download ${mat.title}`}
              >
                <SoftDownloadIcon className="h-3.5 w-3.5" />
              </button>}
            </div>
          </div>
        ))}
      </div>

      {downloadError && <p role="alert" className="text-[11px] text-danger">{downloadError}</p>}

      {/* Unified Universal Pagination (Compact Variant) */}
      {materials.length > ITEMS_PER_PAGE && (
        <UniversalPagination
          currentPage={page}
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

type CourseTab = "updates" | "todos" | "lectures";

function parseCourseTab(value: string | null | undefined): CourseTab {
  if (value === "todos") return "todos";
  if (value === "lectures") return "lectures";
  return "updates";
}

function CourseWorkspaceContent({ params }: CourseWorkspacePageProps) {
  const resolvedParams = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTab = parseCourseTab(searchParams?.get("tab"));

  const { courses, items, updatePersonalProgress, events, pendingIds, materials, classroomMaterials } = useAcademicStore();
  const { courseColors, customCourseColors, workspaceTheme, workspaceFrame } = useThemeStore();
  const isDark = useResolvedDarkMode();
  const { openAIWithContext } = useUIStore();
  const assistantEnabled = useUIStore(state => state.assistantEnabled);

  const [prevQueryTab, setPrevQueryTab] = useState<CourseTab>(queryTab);
  const [activeTab, setActiveTabState] = useState<CourseTab>(queryTab);
  if (prevQueryTab !== queryTab) {
    setPrevQueryTab(queryTab);
    setActiveTabState(queryTab);
  }

  const course = courses.find((c) => c.id === resolvedParams.courseId);
  const lectureOwner = useAcademicStore(state => state.ownerId);
  const courseBridgeMaterials = materials.filter(material => material.courseId === resolvedParams.courseId);
  const nativeMaterials = classroomMaterials.filter(material => material.courseId === resolvedParams.courseId);
  const materialKnowledge = useCourseMaterialKnowledge(lectureOwner, resolvedParams.courseId, courseBridgeMaterials.length + nativeMaterials.length);
  const courseMaterials = [
    ...courseBridgeMaterials.map(simulatedMaterial),
    ...classroomMaterialRows(nativeMaterials, materialKnowledge, course?.sourceUrl),
  ];
  const materialCount = courseMaterials.length;
  const [lectureResult, setLectureResult] = useState<{ courseId: string; owner: string; data?: LectureListData; error?: string }>();
  const lectureCourseId = course?.id;
  const [lectureRefresh, setLectureRefresh] = useState(0);
  useEffect(() => {
    if (!lectureOwner || !lectureCourseId) return;
    let current = true;
    const scope = { courseId: lectureCourseId, owner: lectureOwner };
    void workspaceApi(lectureOwner, "/api/lectures/" + lectureCourseId).then(data => {
      if (current) setLectureResult({ ...scope, data: data as LectureListData });
    }, failure => {
      if (current) setLectureResult({ ...scope, error: failure instanceof Error ? failure.message : "Lectures are unavailable." });
    });
    return () => { current = false; };
  }, [lectureCourseId, lectureOwner, activeTab, lectureRefresh]);

  const setActiveTab = (tab: CourseTab) => {
    setActiveTabState(tab);
    if (course) {
      router.replace(`/courses/${course.id}?tab=${tab}`, { scroll: false });
    }
  };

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

  const courseItems = currentWorkItems(items.filter((item) => item.courseId === course.id), [course]);
  const courseEvents = events.filter(
    (e) => e.courseId === course.id
  );
  const lectureView = lectureResult?.courseId === course.id && lectureResult?.owner === lectureOwner ? lectureResult : undefined;
  const courseLectures = lectureView?.data?.lectures.map(row => presentLecture(row, course.id)) ?? [];
  const upcomingLecturesCount = courseLectures.filter((l) => l.phase === "scheduled").length;
  const openTasks = courseItems.filter((item) => !isWorkItemDone(item)).length;
  const visuals = resolveCourseVisuals({
    course,
    courseColors,
    customCourseColors,
    workspaceTheme,
    workspaceFrame,
    isDark,
  });
  const tabOrder: CourseTab[] = ["updates", "todos", "lectures"];

  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % tabOrder.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + tabOrder.length) % tabOrder.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = tabOrder.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    const nextTab = tabOrder[nextIndex];
    setActiveTab(nextTab);
    const siblings = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    siblings?.[nextIndex]?.focus();
  };

  const handleCycleStatus = (itemId: string, current: string) => {
    const next: Record<string, "todo" | "done"> = {
      todo: "done",
      done: "todo",
    };
    updatePersonalProgress(itemId, next[current] || "todo");
  };

  const providerLabel = sourceLabel(course.provider, "Google Classroom");

  return (
    <PageContainer className="space-y-6">
      {/* ═══ HERO: Streamlined Folder with Tab (Paperless) ═══ */}
      <div
        className="relative"
        style={{
          ["--hero-folder-back" as string]: visuals.folderBackBg,
          ["--hero-folder-pocket" as string]: visuals.folderPocketBg,
          ["--f-title" as string]: visuals.titleHex,
          ["--f-copy" as string]: visuals.copyHex,
        }}
      >
        {/* Solid pastel folder tab: flush left-0, seamlessly fused with body */}
        <div className="w-40 sm:w-48 h-8 sm:h-9 rounded-t-2xl transition-colors bg-[var(--hero-folder-back)]" />
        <KyuMascot pose="perch" size={64} className="kyu-peek absolute left-[172px] top-0 z-20 -mt-5 sm:left-[212px] sm:-mt-4" />

        {/* Main solid front pocket hero container: seamlessly fused to tab (-mt-px), rounded-tl-none, with diffused drop shadow */}
        <div className="relative z-10 w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none px-4 sm:px-7 pt-5 pb-5 sm:pt-6 sm:pb-6 space-y-4 shadow-xl shadow-slate-200/70 dark:shadow-black/40 transition-colors -mt-px bg-[var(--hero-folder-pocket)] text-[var(--f-title)]">
            {/* Course code badge + Provider badge */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 min-w-0">
              <div className="flex items-center gap-1.5 text-xs min-w-0">
                <span
                  style={{
                    backgroundColor: visuals.badgeBgHex,
                    color: visuals.badgeTextHex,
                    borderColor: visuals.badgeBorderHex,
                  }}
                  className="inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-bold tracking-tight shadow-2xs truncate max-w-full"
                >
                  {course.code}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 min-w-0">
                <span
                  style={{
                    backgroundColor: visuals.badgeBgHex,
                    color: visuals.badgeTextHex,
                    borderColor: visuals.badgeBorderHex,
                  }}
                  className="rounded-md border px-2.5 py-0.5 text-xs font-bold transition-colors shadow-2xs"
                >
                  {providerLabel}
                </span>
                <span
                  style={{
                    backgroundColor: visuals.badgeBgHex,
                    color: visuals.badgeTextHex,
                    borderColor: visuals.badgeBorderHex,
                  }}
                  className="rounded-md border px-2 py-0.5 text-[11px] font-medium shadow-2xs"
                >
                  {course.stale ? "Saved source · sync needed" : "Connected source"}
                </span>
              </div>
            </div>

            {/* Title + metadata */}
            <div className="space-y-1 min-w-0">
              <h1 className="text-2xl font-black tracking-tight sm:text-3xl break-words text-[var(--f-title)]">
                {course.name}
              </h1>
              <p className="text-xs font-semibold text-[var(--f-copy)] break-words">
                {course.section && course.section !== course.code && <>{course.section} · </>}
                {course.subject && <>{course.subject} · </>}
                {course.room && <>{course.room} · </>}
                {openTasks} open to-do{openTasks === 1 ? "" : "s"} · {materialCount} material{materialCount === 1 ? "" : "s"} · {courseEvents.length} update{courseEvents.length === 1 ? "" : "s"} · {upcomingLecturesCount} upcoming lecture{upcomingLecturesCount === 1 ? "" : "s"}
              </p>
            </div>

            {/* Action buttons */}
            <div
              style={{ borderColor: visuals.dividerHex }}
              className="flex flex-wrap items-center gap-2 sm:gap-2.5 pt-3 border-t"
            >
              <a
                href={
                  course.providerLink ?? course.sourceUrl ?? (course.provider === "google_classroom"
                    ? "https://classroom.google.com"
                    : "https://teams.microsoft.com")
                }
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-xl bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs hover:bg-canvas transition-colors border border-border/80 hover:border-divider-dash"
              >
                <span>Open in {providerLabel}</span>
                <SoftExternalLinkIcon className="h-3 w-3 shrink-0 text-textSecondary" />
              </a>

              <Link
                href="/work"
                className="inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-xl border border-border/80 bg-surface px-4 py-2 text-xs font-bold text-textSecondary hover:text-textPrimary hover:bg-canvas transition-colors shadow-2xs hover:border-divider-dash"
              >
                <span>View in My Work</span>
              </Link>

              {assistantEnabled && (
              <button
                type="button"
                onClick={() =>
                  openAIWithContext({
                    title: `${course.code}: ${course.name}`,
                    courseCode: course.code,
                    url: `/courses/${course.id}`,
                  })
                }
                className="inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors cursor-pointer"
              >
                <SoftSparkleIcon className="h-3.5 w-3.5 shrink-0 text-primary-text" />
                <span>Ask AI about {course.code}</span>
              </button>
              )}
            </div>
          </div>
        </div>

      {/* Tabbed Navigation Menu (Updates, To-dos, Lectures) */}
      <div className="flex items-center justify-between border-b border-border/70 pb-3">
        <div
          role="tablist"
          aria-label="Course content"
          className="flex w-full items-center rounded-full border border-border/60 bg-segment p-1 text-xs sm:inline-flex sm:w-auto max-w-full"
        >
          {[
            { id: "updates" as const, label: "Updates", count: courseEvents.length },
            { id: "todos" as const, label: "To-dos", count: courseItems.length },
            { id: "lectures" as const, label: "Lectures", count: courseLectures.length },
          ].map((tab, idx) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => handleTabKeyDown(e, idx)}
                className={cn(
                  "flex flex-1 min-w-0 min-h-[44px] md:min-h-0 sm:flex-initial items-center justify-center gap-1 sm:gap-2 rounded-full px-2 sm:px-3.5 py-1.5 font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected
                    ? "bg-segment-on text-textPrimary shadow-sm font-bold"
                    : "text-textSecondary hover:text-textPrimary"
                )}
              >
                <span className="truncate">{tab.label}</span>
                <span
                  style={
                    isSelected
                      ? {
                          backgroundColor: visuals.cardBgHex,
                          color: visuals.textHex,
                          borderColor: visuals.borderHex,
                        }
                      : undefined
                  }
                  className={cn(
                    "shrink-0 rounded-full border px-1.5 sm:px-2 py-0.5 text-[10px] font-bold transition-colors",
                    isSelected
                      ? ""
                      : "border-transparent bg-pressed/80 text-textSecondary"
                  )}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Grid: Left Tab Content (Col 8) + Right Permanently Docked Materials Column (Col 4) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Updates, To-dos, or Lectures */}
        <div className="space-y-6 lg:col-span-8 min-w-0">
          {/* Tab 1: Updates */}
          {activeTab === "updates" && (
            <CourseUpdatesFeed
              courseId={course.id}
              courseCode={course.code}
              courseName={course.name}
              provider={course.provider}
            />
          )}

          {/* Tab 3: Lectures */}
          {activeTab === "lectures" && (
            lectureOwner && lectureView?.data ? (
              <LectureList key={lectureOwner + course.id} owner={lectureOwner} courseId={course.id} courseCode={course.code}
                data={lectureView.data} onChange={() => setLectureRefresh(revision => revision + 1)} />
            ) : <p role="status" className="py-4 text-sm text-textSecondary">{lectureView?.error || "Loading lectures…"}</p>
          )}

          {/* Tab 2: To-dos */}
          {activeTab === "todos" && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-[11px] font-bold text-textSecondary tracking-wider">
                <span>COURSEWORK AND TASKS · {courseItems.length}</span>
              </div>

              {courseItems.length === 0 ? (
                <div className="rounded-2xl border border-border/70 bg-surface p-8 text-center space-y-2 shadow-2xs">
                  <p className="text-xs font-semibold text-textPrimary">No open to-dos</p>
                  <p className="text-[11px] text-muted">
                    {"No coursework has been saved for this course. Sync " + providerLabel + " to check for updates."}
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-border rounded-2xl border border-border/70 bg-surface overflow-hidden shadow-2xs">
                  {courseItems.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between text-xs hover:bg-canvas/60 transition-colors"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {isPersonalTask(item) && (
                          <button
                            type="button"
                            disabled={pendingIds.includes(item.id)}
                            aria-pressed={item.personalProgress === "done"}
                            aria-label={item.personalProgress === "done" ? "Reopen " + item.title : "Mark " + item.title + " done"}
                            onClick={() => handleCycleStatus(item.id, item.personalProgress)}
                            className="relative -m-3.5 sm:m-0 flex h-11 w-11 sm:h-4 sm:w-4 sm:mt-0.5 shrink-0 items-center justify-center cursor-pointer"
                            title="Click to toggle personal progress: To do <-> Done"
                          >
                            <span
                              className={cn(
                                "flex h-4 w-4 items-center justify-center rounded-full border-2 transition-colors",
                                item.personalProgress === "done"
                                  ? "border-done-border bg-done text-surface"
                                  : "border-divider-dash hover:border-textSecondary"
                              )}
                            >
                              {item.personalProgress === "done" && <SoftCheckIcon className="h-2.5 w-2.5 text-surface" />}
                            </span>
                          </button>
                        )}
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/work/${item.id}`}
                            className="font-bold text-textPrimary hover:text-link text-sm break-words transition-colors"
                          >
                            {item.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted break-words">
                            {workKindLabel(item) +
                              (item.dueAt ? " · Due " + academicDate(item.dueAt, { dateStyle: "medium" }) : "")}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
                        {isPersonalTask(item) ? (
                          <span className="rounded-full bg-button-secondary border border-border/60 px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">
                            Personal · {item.personalProgress === "done" ? "Done" : "To do"}
                          </span>
                        ) : (
                          <span className="rounded-full bg-button-secondary border border-border/60 px-2.5 py-0.5 text-[11px] font-semibold text-textSecondary">
                            {sourceLabel(item.source)} · {workSubmissionStatus(item).label}
                          </span>
                        )}
                        {item.source === "simulated_lms" ? (
                          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", item.simulated?.confirmedAt ? "bg-success-bg text-success font-bold" : "bg-button-secondary text-textSecondary")}>{observationLabel(item.simulated ?? null)}</span>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {courseItems.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-border bg-canvas p-3.5 text-xs text-muted shadow-2xs">
                  <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-textTertiary" />
                  <p className="text-[11px] leading-relaxed">
                    {courseItems.some(isPersonalTask) && "Checking off a personal task updates your Kyu checklist. "}
                    {courseItems.some(item => !isPersonalTask(item)) && "Open coursework to view its submission status."}
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Column: Permanently Docked Course Materials Dashboard */}
        <div className="space-y-6 lg:col-span-4 min-w-0">
          <CourseMaterialsCard key={course.id} materials={courseMaterials} sourceUrl={course.sourceUrl} knowledge={materialKnowledge} />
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
