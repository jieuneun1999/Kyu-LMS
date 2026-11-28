"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { PageContainer } from "@/components/layouts/page-container";
import { KyuEmptyState } from "@/components/mascot/kyu-mascot";
import { SoftDropdown, type DropdownOption } from "@/components/molecules/soft-dropdown";
import {
  CourseCode,
  SoftExternalLinkIcon,
  SoftSearchIcon,
  SourceBrandBadge,
} from "@/components/atoms";
import {
  SubmissionDetailDrawer,
  SubmissionStatusBadge,
} from "@/components/teaching/submission-detail-drawer";
import { academicDate } from "@/features/academic-items/schedule";
import { sourceLabel } from "@/features/academic-items/provider-label";
import {
  filterTeacherSubmissions,
  managedClassrooms,
  studentSubmissionsSyncState,
  teacherActivities,
  teacherProviderUrl,
  teacherReviewLabel,
  type TeacherSubmissionRecord,
  type TeacherSubmissionStatus,
} from "@/features/teaching/workspace-data";
import { useAcademicStore } from "@/stores/academic-store";

export function TeacherSubmissionsView({
  initialSubmissions = [],
}: {
  initialSubmissions?: TeacherSubmissionRecord[];
}) {
  const { courses, items } = useAcademicStore();
  const [courseFilter, setCourseFilter] = useState("all");
  const [activityFilter, setActivityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | TeacherSubmissionStatus>("all");
  const [query, setQuery] = useState("");
  const [selectedSubmission, setSelectedSubmission] = useState<TeacherSubmissionRecord | null>(null);

  const classes = managedClassrooms(courses);
  const allActivities = teacherActivities(items, courses);
  const scopedActivities =
    courseFilter === "all"
      ? allActivities
      : allActivities.filter((item) => item.courseId === courseFilter);

  const effectiveActivityFilter =
    activityFilter === "all" || scopedActivities.some((a) => a.id === activityFilter)
      ? activityFilter
      : "all";

  const courseOptions: DropdownOption[] = [
    { value: "all", label: "All classrooms" },
    ...classes.map((c) => ({ value: c.id, label: `${c.code} · ${c.name}` })),
  ];

  const activityOptions: DropdownOption[] = [
    { value: "all", label: "All activities" },
    ...scopedActivities.map((a) => ({ value: a.id, label: a.title })),
  ];

  const statusOptions: DropdownOption[] = [
    { value: "all", label: "All statuses" },
    { value: "submitted", label: "Submitted" },
    { value: "not_submitted", label: "Not submitted" },
    { value: "graded", label: "Graded" },
  ];

  const filteredSubmissions = filterTeacherSubmissions(initialSubmissions, {
    courseId: courseFilter,
    activityId: effectiveActivityFilter,
    status: statusFilter,
    query,
  });

  const matchingActivities = scopedActivities.filter((a) => {
    if (effectiveActivityFilter !== "all" && a.id !== effectiveActivityFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      a.title.toLowerCase().includes(q) ||
      a.courseCode.toLowerCase().includes(q) ||
      a.courseName.toLowerCase().includes(q)
    );
  });

  const courseById = new Map(classes.map((c) => [c.id, c]));
  const hasSyncedSubmissions = initialSubmissions.length > 0;

  return (
    <PageContainer className="space-y-6 pb-12">
      <div className="space-y-1 border-b border-hairline pb-4">
        <h1 className="text-2xl font-black tracking-tight text-ink md:text-3xl">Submissions</h1>
        <p className="text-xs text-muted font-medium">
          Monitor student submission progress across all managed classrooms and open work in your LMS.
        </p>
      </div>

      {/* Filters Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <SoftDropdown
            label="Classroom"
            prefix="Class:"
            value={courseFilter}
            options={courseOptions}
            onChange={(val) => {
              setCourseFilter(val);
              setActivityFilter("all");
            }}
          />
          <SoftDropdown
            label="Activity"
            prefix="Activity:"
            value={effectiveActivityFilter}
            options={activityOptions}
            onChange={setActivityFilter}
          />
          <SoftDropdown
            label="Status"
            prefix="Status:"
            value={statusFilter}
            options={statusOptions}
            onChange={(val) => setStatusFilter(val as "all" | TeacherSubmissionStatus)}
          />
        </div>

        <label className="relative flex w-full items-center lg:w-64">
          <SoftSearchIcon className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-textTertiary" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={hasSyncedSubmissions ? "Search student or activity…" : "Filter activities…"}
            aria-label="Filter submissions"
            className="w-full min-h-[38px] rounded-xl border border-border bg-surface pl-8 pr-3 py-1.5 text-xs text-textPrimary placeholder:text-textTertiary focus:border-primary focus:outline-hidden"
          />
        </label>
      </div>

      {/* Synced Student Submissions Table vs Truthful Activity-Level Monitoring Fallback */}
      {hasSyncedSubmissions ? (
        filteredSubmissions.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-xs text-textSecondary">
            No student submissions match your current filters.
          </div>
        ) : (
          <div className="rounded-2xl border border-border/80 bg-surface overflow-hidden shadow-2xs">
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border/70 bg-canvas/50 text-[11px] font-semibold text-textSecondary">
                  <tr>
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Activity</th>
                    <th className="py-3 px-4">Classroom</th>
                    <th className="py-3 px-4">Submitted</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {filteredSubmissions.map((row) => (
                    <tr key={row.id} className="hover:bg-canvas/60 transition-colors">
                      <td className="py-3 px-4 font-semibold text-textPrimary">{row.studentName}</td>
                      <td className="py-3 px-4 text-textPrimary max-w-[260px] truncate">{row.activityTitle}</td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <CourseCode code={row.courseCode} courseId={row.courseId} />
                      </td>
                      <td className="py-3 px-4 text-textSecondary whitespace-nowrap">
                        {row.submittedAt ? format(row.submittedAt, "MMM d · h:mm a") : "—"}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <SubmissionStatusBadge status={row.status} />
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
              {filteredSubmissions.map((row) => (
                <div key={row.id} className="p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-textPrimary truncate">{row.studentName}</p>
                      <p className="text-xs text-textSecondary truncate">{row.activityTitle}</p>
                      <p className="text-[11px] text-textTertiary">
                        {row.submittedAt ? `Submitted ${format(row.submittedAt, "MMM d · h:mm a")}` : "Submitted: —"}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <CourseCode code={row.courseCode} courseId={row.courseId} />
                      <SubmissionStatusBadge status={row.status} />
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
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
        )
      ) : (
        <div className="space-y-4">
          <div className="rounded-2xl border border-border/80 bg-surface p-5 shadow-2xs">
            <KyuEmptyState
              pose="clipboard"
              title="Per-student submissions are checked in Google Classroom"
            >
              <p>
                Kyu does not yet sync student rosters or teacher-side{" "}
                <code className="font-mono text-[11px]">studentSubmissions</code> records into its
                snapshot. Select any published activity below to view its monitoring details or open
                it directly in Google Classroom to review student work.
              </p>
            </KyuEmptyState>
          </div>

          {matchingActivities.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-6 text-xs text-textSecondary">
              No published classroom activities match your filter.
            </div>
          ) : (
            <div className="rounded-2xl border border-border/80 bg-surface overflow-hidden shadow-2xs">
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border/70 bg-canvas/50 text-[11px] font-semibold text-textSecondary">
                    <tr>
                      <th className="py-3 px-4">Activity</th>
                      <th className="py-3 px-4">Classroom</th>
                      <th className="py-3 px-4">Due</th>
                      <th className="py-3 px-4">Sync Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/60">
                    {matchingActivities.map((activity) => {
                      const cls = courseById.get(activity.courseId);
                      const subState = studentSubmissionsSyncState(cls);
                      const reviewHref = teacherProviderUrl(activity) ?? (cls ? teacherProviderUrl(cls) : null);
                      return (
                        <tr key={activity.id} className="hover:bg-canvas/60 transition-colors">
                          <td className="py-3 px-4 max-w-[320px]">
                            <Link
                              href={`/teacher/classes/${activity.courseId}/activities/${activity.id}`}
                              className="font-semibold text-textPrimary hover:text-link line-clamp-1"
                            >
                              {activity.title}
                            </Link>
                            <p className="text-[11px] text-textTertiary">{sourceLabel(activity.source)}</p>
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <CourseCode code={activity.courseCode} courseId={activity.courseId} />
                          </td>
                          <td className="py-3 px-4 text-textSecondary whitespace-nowrap">
                            {activity.dueAt
                              ? academicDate(activity.dueAt, { month: "short", day: "numeric", year: "numeric" })
                              : "No due date"}
                          </td>
                          <td className="py-3 px-4 text-textSecondary whitespace-nowrap">
                            {subState === "complete" ? "Synced" : "Tracked in Classroom"}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                href={`/teacher/classes/${activity.courseId}/activities/${activity.id}`}
                                className="rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-textPrimary hover:bg-canvas"
                              >
                                View activity
                              </Link>
                              {reviewHref && (
                                <a
                                  href={reviewHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-link hover:bg-canvas"
                                >
                                  <span>Review in Classroom</span>
                                  <SoftExternalLinkIcon className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="divide-y divide-border/60 md:hidden">
                {matchingActivities.map((activity) => {
                  const cls = courseById.get(activity.courseId);
                  const reviewHref = teacherProviderUrl(activity) ?? (cls ? teacherProviderUrl(cls) : null);
                  return (
                    <div key={activity.id} className="p-4 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 min-w-0">
                          <SourceBrandBadge
                            source={activity.source}
                            size="sm"
                            className="mt-0.5 h-5 w-5 rounded-md p-0.5 shrink-0"
                          />
                          <div className="min-w-0">
                            <Link
                              href={`/teacher/classes/${activity.courseId}/activities/${activity.id}`}
                              className="font-bold text-sm text-textPrimary leading-snug line-clamp-2 hover:text-link"
                            >
                              {activity.title}
                            </Link>
                            <p className="mt-0.5 text-[11px] text-textSecondary">
                              {activity.dueAt
                                ? `Due ${academicDate(activity.dueAt, { month: "short", day: "numeric" })}`
                                : "No due date"}
                              {" · "}Tracked in {sourceLabel(activity.source)}
                            </p>
                          </div>
                        </div>
                        <CourseCode code={activity.courseCode} courseId={activity.courseId} className="shrink-0" />
                      </div>
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <Link
                          href={`/teacher/classes/${activity.courseId}/activities/${activity.id}`}
                          className="inline-flex min-h-[38px] items-center rounded-lg border border-border bg-canvas px-3 py-1.5 text-xs font-semibold text-textPrimary"
                        >
                          View activity
                        </Link>
                        {reviewHref && (
                          <a
                            href={reviewHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-xs font-semibold text-link"
                          >
                            <span>Review in {sourceLabel(activity.source)}</span>
                            <SoftExternalLinkIcon className="h-3 w-3 shrink-0" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <SubmissionDetailDrawer
        submission={selectedSubmission}
        onClose={() => setSelectedSubmission(null)}
      />
    </PageContainer>
  );
}
