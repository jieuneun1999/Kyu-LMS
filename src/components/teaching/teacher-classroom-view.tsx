"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { format } from "date-fns";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuEmptyState, KyuMascot } from "@/components/mascot/kyu-mascot";
import { LectureList } from "@/components/lectures/lecture-list";
import { TeacherAssignmentForm } from "@/components/organisms/teacher-assignment-card";
import {
  CourseCode,
  SoftAlertCircleIcon,
  SoftChevronLeftIcon,
  SoftExternalLinkIcon,
  SoftPaperclipIcon,
  SoftPlusIcon,
  SoftSearchIcon,
  SourceBrandIcon,
} from "@/components/atoms";
import { useAcademicStore } from "@/stores/academic-store";
import { useThemeStore } from "@/stores/theme-store";
import { resolveCourseVisuals, useResolvedDarkMode } from "@/lib/course-pastels";
import { academicDate } from "@/features/academic-items/schedule";
import { sourceLabel, workKindLabel } from "@/features/academic-items/provider-label";
import { workspaceApi } from "@/features/personal-tasks/client";
import type { LectureListData } from "@/features/lectures/domain";
import { cn } from "@/lib/utils";
import {
  isManagedClassroom,
  teacherProviderUrl,
  teacherReviewLabel,
} from "@/features/teaching/workspace-data";
import { submittedSummary } from "@/features/teaching/submissions-client";
import { StudentNamesNotice } from "@/components/teaching/student-names-notice";
import { readsClassroomSubmissions, useClassSubmissions } from "@/hooks/use-classroom-submissions";

type ClassroomTab = "announcements" | "activities" | "lectures";

function parseClassroomTab(value: string | null | undefined): ClassroomTab {
  if (value === "activities" || value === "todos") return "activities";
  if (value === "lectures") return "lectures";
  return "announcements";
}

export function TeacherClassroomView({ courseId }: { courseId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryTab = parseClassroomTab(searchParams?.get("tab"));
  const [prevQueryTab, setPrevQueryTab] = useState<ClassroomTab>(queryTab);
  const [activeTab, setActiveTabState] = useState<ClassroomTab>(queryTab);
  if (prevQueryTab !== queryTab) {
    setPrevQueryTab(queryTab);
    setActiveTabState(queryTab);
  }

  const [postOpen, setPostOpen] = useState(false);
  const [addLectureOpen, setAddLectureOpen] = useState(false);
  const [activityQuery, setActivityQuery] = useState("");
  const [lectureRefresh, setLectureRefresh] = useState(0);
  const [lectureResult, setLectureResult] = useState<{
    courseId: string;
    owner: string;
    data?: LectureListData;
    error?: string;
  }>();

  const {
    ownerId,
    courses,
    items,
    events,
    classroomMaterials,
    materials,
    taskStatus,
  } = useAcademicStore();
  const { courseColors, customCourseColors, workspaceTheme, workspaceFrame } = useThemeStore();
  const isDark = useResolvedDarkMode();

  const course = courses.find((c) => c.id === courseId && isManagedClassroom(c));
  const resolvedCourseId = course?.id;
  const submissions = useClassSubmissions(course && activeTab === "activities" ? [course] : [], items, ownerId);

  useEffect(() => {
    if (!ownerId || !resolvedCourseId) return;
    let active = true;
    const scope = { courseId: resolvedCourseId, owner: ownerId };
    void workspaceApi(ownerId, `/api/lectures/${resolvedCourseId}`).then(
      (data) => {
        if (active) setLectureResult({ ...scope, data: data as LectureListData });
      },
      (failure) => {
        if (active) {
          setLectureResult({
            ...scope,
            error: failure instanceof Error ? failure.message : "Lectures are unavailable.",
          });
        }
      }
    );
    return () => {
      active = false;
    };
  }, [resolvedCourseId, ownerId, activeTab, lectureRefresh]);

  const lectureView =
    lectureResult?.courseId === resolvedCourseId && lectureResult?.owner === ownerId
      ? lectureResult
      : undefined;

  const setActiveTab = (tab: ClassroomTab) => {
    setActiveTabState(tab);
    router.replace(`/teacher/classes/${courseId}?tab=${tab}`, { scroll: false });
  };

  if (!course) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <h1 className="text-base font-bold text-ink">
          {taskStatus === "loading" ? "Loading classroom…" : "Managed classroom unavailable"}
        </h1>
        <p className="text-xs text-muted">
          {taskStatus === "loading"
            ? "Retrieving synchronized classroom information."
            : "This classroom is not among your authorized teacher courses in Kyu."}
        </p>
        <Link
          href="/teacher/classes"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-link hover:underline"
        >
          <SoftChevronLeftIcon className="h-3.5 w-3.5" />
          <span>Return to My Classes</span>
        </Link>
      </PageContainer>
    );
  }

  const classActivities = items
    .filter(
      (item) =>
        item.courseId === course.id &&
        (item.type === "assignment" || item.type === "activity")
    )
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());

  const q = activityQuery.trim().toLowerCase();
  const filteredActivities = q
    ? classActivities.filter(
        (act) =>
          act.title.toLowerCase().includes(q) ||
          (act.topicName ?? "").toLowerCase().includes(q)
      )
    : classActivities;

  const classAnnouncements = events
    .filter((event) => event.courseId === course.id)
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  const classMaterials = [
    ...classroomMaterials.filter((m) => m.courseId === course.id),
    ...materials.filter((m) => m.courseId === course.id),
  ];

  const visuals = resolveCourseVisuals({
    course,
    courseColors,
    customCourseColors,
    workspaceTheme,
    workspaceFrame,
    isDark,
  });

  const providerLabel = sourceLabel(course.provider, "Google Classroom");
  const providerHref = teacherProviderUrl(course);
  const canPost = course.classroomRole === "teacher" && !course.stale && !course.isDemo;
  const readsSubmissions = readsClassroomSubmissions(course);
  const overview = submissions.byCourse.get(course.id);
  const lectureCount = lectureView?.data?.lectures.length ?? null;

  const tabOrder: ClassroomTab[] = ["announcements", "activities", "lectures"];
  const handleTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") nextIdx = (idx + 1) % tabOrder.length;
    else if (event.key === "ArrowLeft") nextIdx = (idx - 1 + tabOrder.length) % tabOrder.length;
    else if (event.key === "Home") nextIdx = 0;
    else if (event.key === "End") nextIdx = tabOrder.length - 1;
    if (nextIdx === null) return;
    event.preventDefault();
    setActiveTab(tabOrder[nextIdx]);
    const siblings = event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]');
    siblings?.[nextIdx]?.focus();
  };

  return (
    <PageContainer className="space-y-6">
      {/* Classroom Folder Hero Header */}
      <div
        className="relative"
        style={{
          ["--hero-folder-back" as string]: visuals.folderBackBg,
          ["--hero-folder-pocket" as string]: visuals.folderPocketBg,
          ["--f-title" as string]: visuals.titleHex,
          ["--f-copy" as string]: visuals.copyHex,
        }}
      >
        <div className="w-40 sm:w-48 h-8 sm:h-9 rounded-t-2xl transition-colors bg-[var(--hero-folder-back)]" />
        <KyuMascot
          pose="perch"
          size={60}
          className="kyu-peek absolute left-[170px] top-0 z-20 -mt-5 sm:left-[210px] sm:-mt-4"
        />

        <div className="relative z-10 w-full rounded-b-2xl rounded-tr-2xl rounded-tl-none px-4 sm:px-7 pt-5 pb-5 sm:pt-6 sm:pb-6 space-y-4 shadow-xl shadow-slate-200/70 dark:shadow-black/40 transition-colors -mt-px bg-[var(--hero-folder-pocket)] text-[var(--f-title)]">
          <div className="flex flex-wrap items-center justify-between gap-2.5 min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs min-w-0">
              <span
                style={{
                  backgroundColor: visuals.badgeBgHex,
                  color: visuals.badgeTextHex,
                  borderColor: visuals.badgeBorderHex,
                }}
                className="inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-bold tracking-tight shadow-2xs"
              >
                {course.code}
              </span>
              {course.section && course.section !== course.code && (
                <span
                  style={{
                    backgroundColor: visuals.badgeBgHex,
                    color: visuals.badgeTextHex,
                    borderColor: visuals.badgeBorderHex,
                  }}
                  className="inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-medium shadow-2xs"
                >
                  {course.section}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2.5 py-0.5 text-xs font-bold text-slate-700 shadow-2xs dark:border-white/15 dark:bg-white/95">
                <SourceBrandIcon source={course.source} className="h-4 w-4 shrink-0" />
                <span>{providerLabel}</span>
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

          <div className="space-y-1 min-w-0">
            <h1 className="text-2xl font-black tracking-tight sm:text-3xl break-words text-[var(--f-title)]">
              {course.name}
            </h1>
            <p className="text-xs font-semibold text-[var(--f-copy)] break-words">
              {classAnnouncements.length} {classAnnouncements.length === 1 ? "announcement" : "announcements"} ·{" "}
              {classActivities.length} {classActivities.length === 1 ? "activity" : "activities"} ·{" "}
              {classMaterials.length} {classMaterials.length === 1 ? "material" : "materials"}
            </p>
          </div>

          <div
            style={{ borderColor: visuals.dividerHex }}
            className="flex flex-wrap items-center gap-2 sm:gap-2.5 pt-3 border-t"
          >
            {providerHref && (
              <a
                href={providerHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-xl bg-surface px-4 py-2 text-xs font-bold text-textPrimary shadow-2xs hover:bg-canvas transition-colors border border-border/80"
              >
                <span>{teacherReviewLabel(course.provider, "classroom")}</span>
                <SoftExternalLinkIcon className="h-3 w-3 shrink-0 text-textSecondary" />
              </a>
            )}

            {canPost && (
              <button
                type="button"
                onClick={() => setPostOpen(true)}
                className="group inline-flex min-h-[44px] md:min-h-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors cursor-pointer"
              >
                <SoftPlusIcon className="h-3.5 w-3.5 shrink-0" />
                <span>New assignment</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Strictly 3 Class Folder Tabs: 1. Announcements, 2. Activities, 3. Lectures */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/70 pb-3">
        <div
          role="tablist"
          aria-label="Classroom sections"
          className="flex w-full items-center rounded-full border border-border/60 bg-segment p-1 text-xs sm:inline-flex sm:w-auto max-w-full"
        >
          {(
            [
              { id: "announcements", label: "Announcements", count: classAnnouncements.length },
              { id: "activities", label: "Activities", count: classActivities.length },
              { id: "lectures", label: "Lectures", count: lectureCount },
            ] as const
          ).map((tab, idx) => {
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
                  "flex flex-1 min-w-0 min-h-[44px] md:min-h-0 sm:flex-initial items-center justify-center gap-1.5 rounded-full px-3 sm:px-4 py-1.5 font-semibold transition-all cursor-pointer whitespace-nowrap focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-focus-ring",
                  isSelected
                    ? "bg-segment-on text-textPrimary shadow-sm font-bold"
                    : "text-textSecondary hover:text-textPrimary"
                )}
              >
                <span className="truncate">{tab.label}</span>
                {tab.count !== null && (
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
                      isSelected ? "" : "border-transparent bg-pressed/80 text-textSecondary"
                    )}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {activeTab === "lectures" && ownerId && lectureView?.data?.canPublish && (
          <button
            type="button"
            onClick={() => setAddLectureOpen((prev) => !prev)}
            aria-expanded={addLectureOpen}
            className="inline-flex min-h-[38px] w-full sm:w-auto items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-2xs transition-colors hover:bg-primary-hover cursor-pointer"
          >
            <SoftPlusIcon className="h-3.5 w-3.5 shrink-0" />
            <span>Add Lecture</span>
          </button>
        )}
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8 min-w-0">
          {/* Tab 1: Announcements */}
          {activeTab === "announcements" && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-textSecondary tracking-wider uppercase">
                  Announcements · {classAnnouncements.length}
                </span>
              </div>

              {classAnnouncements.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-6">
                  <KyuEmptyState pose="bell" title="No announcements in this classroom">
                    <p>Synced announcements posted in {providerLabel} will appear here chronologically.</p>
                  </KyuEmptyState>
                </div>
              ) : (
                <div className="space-y-3">
                  {classAnnouncements.map((ann) => {
                    const href = ann.sourceUrl ?? providerHref;
                    return (
                      <article
                        key={ann.id}
                        className="flex flex-col gap-3 rounded-2xl border border-border/80 bg-surface p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-5 shadow-2xs"
                      >
                        <div className="min-w-0 flex-1 space-y-2">
                          <h2 className="text-sm font-bold text-textPrimary break-words">
                            {ann.title}
                          </h2>
                          {ann.content && (
                            <p className="text-xs text-textSecondary leading-relaxed whitespace-pre-line break-words">
                              {ann.content}
                            </p>
                          )}
                          {ann.attachments && ann.attachments.length > 0 && (
                            <div className="flex flex-wrap gap-2 pt-1">
                              {ann.attachments.map((att, idx) =>
                                att.url ? (
                                  <a
                                    key={`${ann.id}-att-${idx}`}
                                    href={att.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-link hover:bg-hover"
                                  >
                                    <SoftPaperclipIcon className="h-3 w-3 shrink-0" />
                                    <span className="truncate max-w-[220px]">{att.title}</span>
                                  </a>
                                ) : (
                                  <span
                                    key={`${ann.id}-att-${idx}`}
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] text-textSecondary"
                                  >
                                    <SoftPaperclipIcon className="h-3 w-3 shrink-0" />
                                    <span className="truncate max-w-[220px]">{att.title}</span>
                                  </span>
                                )
                              )}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center justify-between gap-2 sm:flex-col sm:items-end">
                          <span className="text-[11px] text-textTertiary whitespace-nowrap">
                            {format(ann.timestamp, "MMM d, yyyy · h:mm a")}
                          </span>
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`Open announcement in ${providerLabel}`}
                              title={`Open announcement in ${providerLabel}`}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-text shadow-2xs transition-colors hover:bg-primary-hover"
                            >
                              <SoftExternalLinkIcon className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Activities/To-dos + Integrated Submission Review Links */}
          {activeTab === "activities" && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[11px] font-bold text-textSecondary tracking-wider uppercase">
                  Activities & Submissions · {classActivities.length}
                </span>
                {classActivities.length > 0 && (
                  <label className="relative flex items-center">
                    <SoftSearchIcon className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-textTertiary" />
                    <input
                      type="search"
                      value={activityQuery}
                      onChange={(e) => setActivityQuery(e.target.value)}
                      placeholder="Filter activities…"
                      aria-label="Filter classroom activities"
                      className="w-full sm:w-56 min-h-[34px] rounded-xl border border-border bg-surface pl-8 pr-2.5 py-1 text-xs text-textPrimary placeholder:text-textTertiary focus:border-primary focus:outline-hidden"
                    />
                  </label>
                )}
              </div>

              {(!readsSubmissions || overview?.status === "error") && (
                <div className="flex items-start gap-2.5 rounded-xl border border-border bg-surface p-3.5 text-xs text-textSecondary shadow-2xs">
                  <SoftAlertCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-textTertiary" />
                  {overview?.status === "error" ? (
                    <div className="space-y-2 leading-relaxed">
                      <p role="alert">{overview.message}</p>
                      <button type="button" onClick={submissions.refresh}
                        className="inline-flex min-h-[38px] cursor-pointer items-center rounded-lg border border-border bg-canvas px-3 py-1.5 font-semibold text-textPrimary hover:bg-hover">
                        Try again
                      </button>
                    </div>
                  ) : (
                    <p className="leading-relaxed">Open an activity in {providerLabel} to see who submitted.</p>
                  )}
                </div>
              )}

              {ownerId && overview?.status === "ready" && overview.rows.length > 0 && (
                <StudentNamesNotice names={overview.names} ownerId={ownerId} courseId={course.id} itemId={overview.rows[0].itemId} />
              )}

              {filteredActivities.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface p-6">
                  <KyuEmptyState
                    pose="clipboard"
                    title={
                      classActivities.length === 0
                        ? "No published activities in this classroom"
                        : "No matching activities"
                    }
                  >
                    <p>
                      {classActivities.length === 0
                        ? canPost
                          ? "Post an assignment above or sync Google Classroom to refresh published coursework."
                          : `Sync ${providerLabel} to load published coursework.`
                        : "Try clearing your activity filter."}
                    </p>
                  </KyuEmptyState>
                </div>
              ) : (
                <div className="divide-y divide-border/70 rounded-2xl border border-border/80 bg-surface overflow-hidden shadow-2xs">
                  {filteredActivities.map((activity) => {
                    const reviewHref = teacherProviderUrl(activity) ?? providerHref;
                    const actProvider = sourceLabel(activity.source, providerLabel);
                    return (
                      <div
                        key={activity.id}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-canvas/60 transition-colors"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/teacher/classes/${course.id}/activities/${activity.id}`}
                              className="text-sm font-bold text-textPrimary hover:text-link transition-colors break-words"
                            >
                              {activity.title}
                            </Link>
                            {activity.topicName && (
                              <span className="rounded-md bg-button-secondary px-2 py-0.5 text-[10px] font-semibold text-textSecondary">
                                {activity.topicName}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-textSecondary">
                            {workKindLabel(activity)}
                            {activity.dueAt
                              ? ` · Due ${academicDate(activity.dueAt, { dateStyle: "medium" })}`
                              : " · No due date"}
                            {typeof activity.maxPoints === "number" ? ` · ${activity.maxPoints} pts` : ""}
                            {" · "}
                            {!readsSubmissions || overview?.status === "error"
                              ? `Submissions in ${actProvider}`
                              : !overview
                                ? "Checking submissions…"
                                : overview.complete
                                  ? submittedSummary(overview.rows.filter((row) => row.itemId === activity.id))
                                  : "Open to see submissions"}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Link
                            href={`/teacher/classes/${course.id}/activities/${activity.id}`}
                            className="inline-flex min-h-[34px] items-center justify-center rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] font-semibold text-textPrimary hover:bg-hover transition-colors whitespace-nowrap"
                          >
                            View submissions
                          </Link>
                          {reviewHref && (
                            <a
                              href={reviewHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              aria-label={`${teacherReviewLabel(activity.source, "submission")}: ${activity.title}`}
                              title={teacherReviewLabel(activity.source, "submission")}
                              className="inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-border bg-surface text-textSecondary hover:bg-canvas hover:text-textPrimary transition-colors"
                            >
                              <SoftExternalLinkIcon className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 3: Lectures (Publish Google Meet link + Review Transcription on Finished Lectures) */}
          {activeTab === "lectures" && (
            <div className="space-y-4">
              {ownerId && lectureView?.data ? (
                <LectureList
                  key={ownerId + course.id}
                  owner={ownerId}
                  courseId={course.id}
                  courseCode={course.code}
                  courseBaseHref="/teacher/classes"
                  data={lectureView.data}
                  onChange={() => setLectureRefresh((rev) => rev + 1)}
                  hideAddButton
                  addOpen={addLectureOpen}
                  onAddOpenChange={setAddLectureOpen}
                />
              ) : (
                <div
                  role="status"
                  className="rounded-2xl border border-border/80 bg-surface p-6 text-xs text-textSecondary"
                >
                  {lectureView?.error || "Loading lectures…"}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Docked Column: Classroom Materials */}
        <aside className="space-y-4 lg:col-span-4 min-w-0">
          <div className="rounded-2xl border border-border/80 bg-surface p-4 sm:p-5 space-y-3 text-xs shadow-2xs">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-bold text-textPrimary text-sm">Classroom Materials</h2>
                <p className="text-[11px] text-textSecondary">
                  Synced course files and teacher-shared knowledge
                </p>
              </div>
              <CourseCode code={course.code} courseId={course.id} />
            </div>

            {classMaterials.length === 0 ? (
              <p className="rounded-xl border border-border/60 bg-canvas/50 p-3.5 text-textSecondary">
                No synced materials for this class yet.
              </p>
            ) : (
              <ul className="divide-y divide-border/60 rounded-xl border border-border/60 overflow-hidden">
                {classMaterials.slice(0, 6).map((mat) => {
                  const link = mat.sourceUrl ?? providerHref;
                  return (
                    <li key={mat.id} className="flex items-center justify-between gap-2 p-3 hover:bg-canvas/60">
                      <div className="min-w-0">
                        <p className="font-semibold text-textPrimary truncate">{mat.title}</p>
                        {mat.topicName && (
                          <p className="text-[11px] text-textTertiary truncate">{mat.topicName}</p>
                        )}
                      </div>
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label={`Open ${mat.title}`}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border text-textSecondary hover:bg-canvas hover:text-textPrimary"
                        >
                          <SoftExternalLinkIcon className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {postOpen && canPost && (
        <TeacherAssignmentForm
          courses={[course]}
          defaultCourseId={course.id}
          onClose={() => setPostOpen(false)}
        />
      )}
    </PageContainer>
  );
}
