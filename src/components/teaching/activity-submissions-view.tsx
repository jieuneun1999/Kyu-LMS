"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import {
  CourseCode,
  SoftChevronLeftIcon,
  SoftExternalLinkIcon,
  SoftPaperclipIcon,
  SourceBrandIcon,
} from "@/components/atoms";
import {
  SubmissionDetailDrawer,
  SubmissionStatusBadge,
} from "@/components/teaching/submission-detail-drawer";
import { academicDate } from "@/features/academic-items/schedule";
import { sourceLabel } from "@/features/academic-items/provider-label";
import {
  filterTeacherSubmissions,
  isManagedClassroom,
  normalizeTeacherSubmissionStatus,
  summarizeActivitySubmissions,
  teacherProviderUrl,
  teacherReviewLabel,
  type TeacherSubmissionRecord,
  type TeacherSubmissionStatus,
} from "@/features/teaching/workspace-data";
import { useAcademicStore } from "@/stores/academic-store";
import { useStudent } from "@/components/auth/student-provider";
import { isObject } from "@/features/personal-tasks/contract";
import { workspaceApi } from "@/features/personal-tasks/client";
import { classroomSubmissionPage, returnedWithoutGrade, type ClassroomSubmissionPage } from "@/features/teaching/grades-client";
import { cn } from "@/lib/utils";

type StatusFilter = "all" | TeacherSubmissionStatus;
type LiveRoster =
  | { phase: "idle" | "loading" }
  | { phase: "error"; message: string }
  | ({ phase: "ready"; loadingMore: boolean } & ClassroomSubmissionPage);

type RosterState = { key: string; token: number; roster: LiveRoster };

async function fetchRosterPage(ownerId: string, key: string, pageToken: string | null) {
  const context = JSON.parse(key) as Parameters<typeof classroomSubmissionPage>[1];
  const query = new URLSearchParams({ itemId: context.itemId, ...(pageToken ? { pageToken } : {}) });
  return classroomSubmissionPage(await workspaceApi(ownerId, `/api/teaching/grades?${query}`, "GET", undefined, 30000), context);
}

/** Reads Google Classroom submissions live from the teacher's own grant, one page of 50 at a time. */
function useClassroomRoster(key: string, ownerId: string) {
  const [token, setToken] = useState(0);
  const [state, setState] = useState<RosterState>({ key: "", token: -1, roster: { phase: "idle" } });
  useEffect(() => {
    if (!key) return;
    let active = true;
    fetchRosterPage(ownerId, key, null).then(
      (page) => { if (active) setState({ key, token, roster: { phase: "ready", loadingMore: false, ...page } }); },
      (failure) => {
        if (active) setState({ key, token, roster: {
          phase: "error", message: failure instanceof Error ? failure.message : "Google Classroom submissions could not be loaded." } });
      },
    );
    return () => { active = false; };
  }, [key, ownerId, token]);

  const roster: LiveRoster = !key ? { phase: "idle" } : state.key === key && state.token === token ? state.roster : { phase: "loading" };
  async function loadMore() {
    if (roster.phase !== "ready" || !roster.nextPageToken || roster.loadingMore) return;
    setState({ key, token, roster: { ...roster, loadingMore: true } });
    try {
      const page = await fetchRosterPage(ownerId, key, roster.nextPageToken);
      setState({ key, token, roster: { ...page, phase: "ready", loadingMore: false, rows: [...roster.rows, ...page.rows] } });
    } catch (failure) {
      setState({ key, token, roster: { phase: "error", message: failure instanceof Error ? failure.message : "More submissions could not be loaded." } });
    }
  }
  return { roster, reload: () => setToken((value) => value + 1), loadMore };
}

export function ActivitySubmissionsView({
  courseId,
  itemId,
  initialSubmissions = [],
}: {
  courseId: string;
  itemId: string;
  initialSubmissions?: TeacherSubmissionRecord[];
}) {
  const { courses, items, taskStatus } = useAcademicStore();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [selectedSubmission, setSelectedSubmission] = useState<TeacherSubmissionRecord | null>(null);
  const student = useStudent();

  const course = courses.find((c) => c.id === courseId && isManagedClassroom(c));
  const activity = items.find(
    (item) =>
      item.id === itemId &&
      item.courseId === courseId &&
      (item.type === "assignment" || item.type === "activity")
  );
  const liveSource = activity?.source === "google_classroom" && course ? {
    itemId, courseId, courseName: course.name, courseCode: course.code, activityTitle: activity.title,
  } : null;
  const { roster, reload, loadMore } = useClassroomRoster(liveSource ? JSON.stringify(liveSource) : "", student.id);

  async function sendGrade(row: TeacherSubmissionRecord, grade: number) {
    if (!row.grading) throw new Error("This submission cannot be graded from Kyu.");
    const result = await workspaceApi(student.id, "/api/teaching/grades", "POST", {
      itemId, submissionId: row.id, studentId: row.grading.studentId, grade, expectedUpdatedAt: row.grading.expectedUpdatedAt,
    }, 45000);
    // The drawer shows Google's own readback; the list refreshes from Classroom separately.
    const confirmed = isObject(result) && isObject(result.submission) ? result.submission : null;
    if (confirmed && typeof confirmed.assignedGrade === "number" && typeof confirmed.state === "string") {
      setSelectedSubmission({ ...row, rawState: confirmed.state, assignedGrade: confirmed.assignedGrade,
        status: normalizeTeacherSubmissionStatus(confirmed.state, confirmed.assignedGrade), grading: undefined });
    }
    reload();
  }

  if (!course || !activity) {
    return (
      <PageContainer className="py-16 text-center space-y-3">
        <h1 className="text-base font-bold text-ink">
          {taskStatus === "loading" ? "Loading activity submissions…" : "Activity unavailable"}
        </h1>
        <p className="text-xs text-muted">
          {taskStatus === "loading"
            ? "Checking your managed classroom directory."
            : "This activity is not available in your managed classrooms."}
        </p>
        <Link
          href={`/teacher/classes/${courseId}?tab=activities`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-link hover:underline"
        >
          <SoftChevronLeftIcon className="h-3.5 w-3.5" />
          <span>Return to Classroom Activities</span>
        </Link>
      </PageContainer>
    );
  }

  const providerName = sourceLabel(activity.source, "Google Classroom");
  const activityHref = teacherProviderUrl(activity) ?? teacherProviderUrl(course);
  const rows = roster.phase === "ready" ? roster.rows : initialSubmissions;
  const summary = summarizeActivitySubmissions(course, rows, roster.phase === "ready");
  const filteredRows = filterTeacherSubmissions(rows, {
    courseId: course.id,
    activityId: activity.id,
    status: statusFilter,
  });

  const filters: { id: StatusFilter; label: string }[] = [
    { id: "all", label: "All" },
    { id: "submitted", label: "Submitted" },
    { id: "not_submitted", label: "Not submitted" },
    { id: "graded", label: "Graded" },
  ];

  return (
    <PageContainer className="space-y-6 pb-12">
      {/* Header */}
      <section className="rounded-2xl border border-border/80 bg-surface p-5 sm:p-6 space-y-4 shadow-2xs">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <Link
            href={`/teacher/classes/${course.id}?tab=activities`}
            className="inline-flex items-center gap-1 font-semibold text-textSecondary hover:text-textPrimary"
          >
            <SoftChevronLeftIcon className="h-3.5 w-3.5" />
            <span>Back to {course.code}</span>
          </Link>
          <Link href="/teacher/classes" className="font-semibold text-link hover:underline">
            All Classes
          </Link>
        </div>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CourseCode code={course.code} courseId={course.id} />
              <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/80 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 shadow-2xs dark:border-white/15 dark:bg-white/95">
                <SourceBrandIcon source={activity.source} className="h-4 w-4 shrink-0" />
                <span>{providerName}</span>
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-textPrimary break-words">
              {activity.title}
            </h1>
            <p className="text-xs text-textSecondary">
              {activity.dueAt
                ? `Due ${academicDate(activity.dueAt, { dateStyle: "medium", timeStyle: "short" })}`
                : "No due date"}
              {typeof activity.maxPoints === "number" ? ` · ${activity.maxPoints} points` : ""}
            </p>
          </div>

          {activityHref && (
            <a
              href={activityHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-bold text-primary-text shadow-xs hover:bg-primary-hover transition-colors"
            >
              <span>{teacherReviewLabel(activity.source, "assignment")}</span>
              <SoftExternalLinkIcon className="h-3.5 w-3.5 shrink-0" />
            </a>
          )}
        </div>

        {/* Inline Summary Row */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/70 pt-3 text-xs text-textSecondary">
          <span>
            Submitted:{" "}
            <strong className="text-textPrimary">
              {summary.submitted === null ? "—" : summary.submitted}
            </strong>
          </span>
          <span>
            Not submitted:{" "}
            <strong className="text-textPrimary">
              {summary.notSubmitted === null ? "—" : summary.notSubmitted}
            </strong>
          </span>
          <span>
            Graded:{" "}
            <strong className="text-textPrimary">
              {summary.graded === null ? "—" : summary.graded}
            </strong>
          </span>
          <span>
            Assigned:{" "}
            <strong className="text-textPrimary">
              {summary.assigned === null ? "—" : summary.assigned}
            </strong>
          </span>
        </div>
      </section>

      {/* Segmented Status Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Filter submissions by status"
          className="inline-flex flex-wrap items-center rounded-full border border-border/60 bg-segment p-1 text-xs gap-1"
        >
          {filters.map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(f.id)}
                className={cn(
                  "min-h-[36px] rounded-full px-3.5 py-1 font-semibold transition-all cursor-pointer whitespace-nowrap",
                  active
                    ? "bg-segment-on text-textPrimary shadow-sm font-bold"
                    : "text-textSecondary hover:text-textPrimary"
                )}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Submissions Table / Honest Sync Boundary */}
      {liveSource && (roster.phase === "loading" || roster.phase === "idle") ? (
        <div role="status" className="rounded-2xl border border-border/80 bg-surface p-6 text-xs text-textSecondary shadow-2xs">
          Loading student submissions from {providerName}…
        </div>
      ) : liveSource && roster.phase === "error" ? (
        <div role="alert" className="rounded-2xl border border-warning-border bg-warning-bg p-5 space-y-3 text-xs text-warning">
          <p>{roster.message}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={reload}
              className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold text-textPrimary hover:bg-canvas cursor-pointer">
              Try again
            </button>
            {activityHref && (
              <a href={activityHref} target="_blank" rel="noopener noreferrer"
                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 font-semibold text-link hover:bg-canvas">
                <span>{teacherReviewLabel(activity.source, "assignment")}</span>
                <SoftExternalLinkIcon className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      ) : !summary.syncSupported ? (
        <div className="rounded-2xl border border-border/80 bg-surface p-6 space-y-4 shadow-2xs">
          <KyuEmptyState
            pose="clipboard"
            title={`Student submissions are reviewed in ${providerName}`}
          >
            <p>
              Kyu currently syncs teacher-owned activities without downloading individual student
              submission rows (sync family status:{" "}
              <code className="font-mono text-[11px]">{summary.familyStatus}</code>). Open the
              assignment in {providerName} to inspect turned-in work and record official grades.
            </p>
          </KyuEmptyState>
          {activityHref && (
            <div>
              <a
                href={activityHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-border bg-canvas px-4 py-2 text-xs font-bold text-textPrimary hover:bg-hover transition-colors"
              >
                <span>{teacherReviewLabel(activity.source, "assignment")}</span>
                <SoftExternalLinkIcon className="h-3.5 w-3.5 shrink-0" />
              </a>
            </div>
          )}
        </div>
      ) : filteredRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-xs text-textSecondary">
          No student submissions match the selected status filter.
        </div>
      ) : (
        <div className="rounded-2xl border border-border/80 bg-surface overflow-hidden shadow-2xs">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border/70 bg-canvas/50 text-[11px] font-semibold text-textSecondary">
                <tr>
                  <th className="py-3 px-4">Student</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Attachments</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/60">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-canvas/60 transition-colors">
                    <td className="py-3 px-4 font-semibold text-textPrimary">{row.studentName}</td>
                    <td className="py-3 px-4 text-textSecondary whitespace-nowrap">
                      {row.submittedAt ? format(row.submittedAt, "MMM d · h:mm a") : "—"}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <SubmissionStatusBadge status={row.status} />
                      <SubmissionGradeNote row={row} />
                    </td>
                    <td className="py-3 px-4 text-textSecondary whitespace-nowrap">
                      {row.attachments.length > 0 ? (
                        <span className="inline-flex items-center gap-1">
                          <SoftPaperclipIcon className="h-3 w-3" />
                          <span>{row.attachments.length}</span>
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSubmission(row)}
                          className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-textPrimary hover:bg-canvas cursor-pointer"
                        >
                          Details
                        </button>
                        {row.reviewUrl && (
                          <a
                            href={row.reviewUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-link hover:bg-canvas"
                          >
                            <span>Review</span>
                            <SoftExternalLinkIcon className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="divide-y divide-border/60 md:hidden">
            {filteredRows.map((row) => (
              <div key={row.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-textPrimary truncate">{row.studentName}</p>
                    <p className="text-[11px] text-textSecondary">
                      {row.submittedAt ? `Submitted ${format(row.submittedAt, "MMM d · h:mm a")}` : "Submission date: —"}
                    </p>
                  </div>
                  <div className="text-right">
                    <SubmissionStatusBadge status={row.status} />
                    <SubmissionGradeNote row={row} />
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSubmission(row)}
                    className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary"
                  >
                    Details
                  </button>
                  {row.reviewUrl && (
                    <a
                      href={row.reviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-link"
                    >
                      <span>{teacherReviewLabel(row.provider, "submission")}</span>
                      <SoftExternalLinkIcon className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {roster.phase === "ready" && roster.nextPageToken && (
        <div className="flex justify-center">
          <button type="button" onClick={() => void loadMore()} disabled={roster.loadingMore}
            className="inline-flex min-h-[40px] items-center rounded-xl border border-border bg-surface px-4 py-2 text-xs font-semibold text-textPrimary hover:bg-canvas disabled:opacity-50 cursor-pointer">
            {roster.loadingMore ? "Loading…" : `Load more submissions (${roster.rows.length} shown)`}
          </button>
        </div>
      )}

      <SubmissionDetailDrawer
        submission={selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
        maxPoints={roster.phase === "ready" ? roster.maxPoints : null}
        onSendGrade={selectedSubmission?.grading ? (grade) => sendGrade(selectedSubmission, grade) : undefined}
      />
    </PageContainer>
  );
}

function SubmissionGradeNote({ row }: { row: TeacherSubmissionRecord }) {
  if (typeof row.assignedGrade === "number") {
    return (
      <p className="mt-1 text-[11px] font-semibold text-textPrimary">
        {row.assignedGrade}
        {typeof row.maxPoints === "number" ? ` / ${row.maxPoints}` : ""}
      </p>
    );
  }
  if (returnedWithoutGrade(row)) return <p className="mt-1 text-[11px] text-textTertiary">Returned without grade</p>;
  return null;
}
