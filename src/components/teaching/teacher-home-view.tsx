"use client";

import { useState } from "react";
import Link from "next/link";
import { PageContainer } from "@/components/layouts/page-container";
import { WorkspaceSyncChip } from "@/components/molecules/workspace-sync-chip";
import { TeacherAssignmentForm } from "@/components/organisms/teacher-assignment-card";
import { UniversalPagination } from "@/components/ui/UniversalPagination";
import { KyuEmptyState, KyuMascot } from "@/components/mascot/kyu-mascot";
import { useStudent, useStudentNow } from "@/components/auth/student-provider";
import { useAcademicStore } from "@/stores/academic-store";
import { academicDate } from "@/features/academic-items/schedule";
import { sourceLabel } from "@/features/academic-items/provider-label";
import {
  CalendarLeaf,
  CourseCode,
  SoftArrowRightIcon,
  SoftExternalLinkIcon,
  SoftPlusIcon,
  SourceBrandBadge,
} from "@/components/atoms";
import {
  managedClassrooms,
  paginateSlice,
  prioritizeTeacherActivitiesByDeadline,
  teacherActivities,
  teacherGreetingName,
  teacherHomeSummary,
  teacherLatestSubmissionsList,
  teacherProviderUrl,
  teacherReviewLabel,
} from "@/features/teaching/workspace-data";
import { StudentNamesNotice } from "@/components/teaching/student-names-notice";
import { useClassSubmissions } from "@/hooks/use-classroom-submissions";

const HOME_SECTION_PAGE_SIZE = 4;

export function TeacherHomeView() {
  const student = useStudent();
  const now = useStudentNow();
  const { courses, items, taskStatus } = useAcademicStore();
  const [postOpen, setPostOpen] = useState(false);
  const [submissionPage, setSubmissionPage] = useState(1);
  const [classworkPage, setClassworkPage] = useState(1);

  const classes = managedClassrooms(courses);
  const activities = teacherActivities(items, courses);
  const postableClasses = classes.filter(
    (c) => c.classroomRole === "teacher" && !c.stale && !c.isDemo
  );

  const hour = Number(academicDate(now, { hour: "numeric", hourCycle: "h23" }));
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const dayPose = hour < 12 ? "coffee" : hour < 18 ? "laptop" : hour < 22 ? "reading" : "sleep";
  const displayName = teacherGreetingName(student.fullName, student.firstName);

  const submissions = useClassSubmissions(classes, activities, student.id);
  const summary = teacherHomeSummary(classes, activities, now, submissions.rows, submissions.complete);
  const prioritizedActivities = prioritizeTeacherActivitiesByDeadline(activities, now);
  const courseById = new Map(classes.map((c) => [c.id, c]));
  const syncedSubmissions = teacherLatestSubmissionsList(classes, activities, submissions.rows);
  const hasSyncedSubmissions = syncedSubmissions.length > 0;
  const hiddenNames = [...submissions.byCourse.values()].find((overview) =>
    overview.status === "ready" && overview.names === "permission" && overview.rows.length > 0);
  const hiddenNamesRow = hiddenNames?.status === "ready" ? hiddenNames.rows[0] : undefined;
  const pagedSubmissions = paginateSlice(syncedSubmissions, submissionPage, HOME_SECTION_PAGE_SIZE);
  const pagedFallbackActivities = paginateSlice(prioritizedActivities, submissionPage, HOME_SECTION_PAGE_SIZE);
  const pagedClasswork = paginateSlice(prioritizedActivities, classworkPage, HOME_SECTION_PAGE_SIZE);

  return (
    <PageContainer className="space-y-6 sm:space-y-7 pb-12">
      {/* 1. Hero (8 cols) + Unified 3-Metric Teacher Summary Card (4 cols) matching Student Home schema */}
      <section aria-label="Teacher overview" className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
        {/* Left: Dotted Theme Hero Banner with Contextual + Assignment CTA */}
        <div className="lg:col-span-8 relative overflow-hidden rounded-3xl bg-hero text-hero-text p-5 sm:p-8 shadow-2xl shadow-hero/30 dark:shadow-black/60 border-[6px] border-surface ring-1 ring-border flex flex-col justify-between min-h-[220px] gap-6 transition-colors duration-300">
          <div
            className="absolute inset-0 pointer-events-none bg-hero-dot transition-colors duration-300"
            style={{
              maskImage: "radial-gradient(#000 1.5px, transparent 1.5px)",
              maskSize: "16px 16px",
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 flex items-center flex-wrap justify-between gap-2">
            <span className="inline-flex items-center rounded-md bg-hero-chip px-2.5 py-1 font-mono text-[11px] sm:text-xs font-semibold tracking-wide whitespace-nowrap text-hero-text md:font-bold md:tracking-wider">
              {academicDate(now, { weekday: "short", month: "short", day: "numeric" }).toUpperCase()}
            </span>
            <div className="flex items-center gap-2">
              <div className="hidden md:inline-flex items-center">
                <WorkspaceSyncChip variant="hero" />
              </div>
              <span className="inline-flex items-center rounded-full bg-hero-chip px-3 py-1 text-[11px] sm:text-xs font-semibold text-hero-text whitespace-nowrap">
                Teacher Workspace
              </span>
            </div>
          </div>

          <div className="relative z-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0 space-y-1.5">
              <h1 className="text-2xl sm:text-3xl font-black leading-[1.15] tracking-tight text-hero-text text-balance break-words">
                {greeting}, {displayName}.
              </h1>
              <p className="text-sm sm:text-base font-normal text-hero-text-soft leading-relaxed max-w-xl">
                {taskStatus === "loading" && !classes.length
                  ? "Loading your managed classrooms…"
                  : `Monitor ${summary.activeCount} published ${summary.activeCount === 1 ? "activity" : "activities"} across ${summary.classCount} ${summary.classCount === 1 ? "class" : "classes"} — review submissions directly in your LMS.`}
              </p>
            </div>

            {postableClasses.length > 0 ? (
              <button
                type="button"
                onClick={() => setPostOpen(true)}
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-full bg-surface px-5 py-2 text-xs sm:text-sm font-bold text-link shadow-lg shadow-black/15 ring-1 ring-white/25 transition-all hover:bg-canvas hover:-translate-y-0.5 cursor-pointer self-start sm:self-end"
              >
                <SoftPlusIcon className="h-3.5 w-3.5 shrink-0" />
                <span>Assignment</span>
              </button>
            ) : (
              <Link
                href="/teacher/classes"
                className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-surface px-5 py-2 text-xs sm:text-sm font-bold text-link shadow-lg shadow-black/15 ring-1 ring-white/25 transition-all hover:bg-canvas hover:-translate-y-0.5 self-start sm:self-end"
              >
                <span>My Classes</span>
                <SoftArrowRightIcon className="h-3.5 w-3.5 shrink-0" />
              </Link>
            )}
          </div>
        </div>

        {/* Right: Single Framed Summary Card combining Classes, To review, and Due soon */}
        <div
          aria-label="Classroom summary"
          className="lg:col-span-4 relative rounded-3xl bg-surface p-4 sm:p-6 shadow-2xl shadow-slate-200/80 dark:shadow-black/60 border-[6px] border-surface ring-1 ring-border flex flex-col justify-between h-full min-w-0 overflow-hidden transition-colors duration-300"
        >
          <div className="relative z-10 flex items-center justify-between gap-3 min-w-0">
            <div className="inline-flex items-center gap-3 min-w-0">
              <CalendarLeaf
                topLabel={academicDate(now, { weekday: "short" }).toUpperCase()}
                dayLabel={academicDate(now, { day: "numeric" })}
                size="md"
                ariaLabel={`Calendar: ${academicDate(now, { weekday: "short" }).toUpperCase()} ${academicDate(now, { day: "numeric" })}`}
              />
              <div className="min-w-0">
                <p className="text-sm sm:text-base font-black text-textPrimary tracking-tight leading-tight">
                  Teaching Overview
                </p>
                <p className="text-[11px] font-medium text-textSecondary truncate">
                  Classes · Review · Schedule
                </p>
              </div>
            </div>
            <KyuMascot pose={dayPose} size={62} className="kyu-peek -my-3 shrink-0" />
          </div>

          <div className="relative z-10 flex-1 flex flex-col justify-center divide-y divide-dashed divide-border py-1 mt-2 transition-colors duration-300">
            <Link
              href="/teacher/classes"
              className="group/item flex min-h-[44px] min-w-0 items-center justify-between gap-3 py-2.5 hover:bg-canvas/80 rounded-xl px-2 -mx-2 transition-colors duration-200"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-1 h-7 rounded-full bg-primary shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-textPrimary group-hover/item:text-primary transition-colors truncate leading-tight">
                    Classes
                  </p>
                  <p className="text-[11px] text-textTertiary truncate">Managed classrooms</p>
                </div>
              </div>
              <span className="text-lg sm:text-xl font-black text-textPrimary tabular-nums shrink-0">
                {summary.classCount}
              </span>
            </Link>

            <Link
              href="/teacher/classes"
              className="group/item flex min-h-[44px] min-w-0 items-center justify-between gap-3 py-2.5 hover:bg-canvas/80 rounded-xl px-2 -mx-2 transition-colors duration-200"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-1 h-7 rounded-full bg-course-2-dot shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-textPrimary group-hover/item:text-primary transition-colors truncate leading-tight">
                    Submissions
                  </p>
                  <p className="text-[11px] text-textTertiary truncate">
                    {summary.submittedCount !== null
                      ? "Turned in on Classroom"
                      : !submissions.available ? "No active Classroom classes"
                      : submissions.loading ? "Checking Classroom…" : "Couldn't load every class"}
                  </p>
                </div>
              </div>
              <span className="text-sm sm:text-base font-black text-textPrimary tabular-nums shrink-0">
                {summary.submittedCount ?? "—"}
              </span>
            </Link>

            <Link
              href="/teacher/calendar"
              className="group/item flex min-h-[44px] min-w-0 items-center justify-between gap-3 py-2.5 hover:bg-canvas/80 rounded-xl px-2 -mx-2 transition-colors duration-200"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-1 h-7 rounded-full bg-course-3-dot shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-bold text-textPrimary group-hover/item:text-primary transition-colors truncate leading-tight">
                    Due soon
                  </p>
                  <p className="text-[11px] text-textTertiary truncate">Next 7 days</p>
                </div>
              </div>
              <span className="text-lg sm:text-xl font-black text-textPrimary tabular-nums shrink-0">
                {summary.dueSoonCount}
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. Two-Column Section: Latest submission (8 cols) + Recent Classwork (4 cols), capped at 4 rows + pagination */}
      <section aria-label="Latest submissions and classwork" className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Left: Latest submission */}
        <div className="lg:col-span-8 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-textPrimary">Latest submission</h2>
            <Link
              href="/teacher/classes"
              className="group inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-link hover:underline shrink-0"
            >
              <span>All classes</span>
              <SoftArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          {hiddenNamesRow && (
            <StudentNamesNotice names="permission" ownerId={student.id} courseId={hiddenNamesRow.courseId} itemId={hiddenNamesRow.itemId} />
          )}

          {classes.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border bg-surface p-6 sm:p-8">
              <KyuEmptyState pose="reading" title="No managed classrooms synced yet.">
                <p>
                  Connect Google Classroom as a teacher and sync your account in{" "}
                  <Link href="/settings?tab=account-connections" className="font-semibold text-link hover:underline">
                    Settings
                  </Link>{" "}
                  to monitor submissions from Kyu.
                </p>
              </KyuEmptyState>
            </div>
          ) : hasSyncedSubmissions ? (
            <div className="rounded-2xl border border-border/80 bg-surface shadow-sm overflow-hidden">
              <div className="divide-y divide-border/60">
                {pagedSubmissions.items.map((record) => {
                  const course = courseById.get(record.courseId);
                  const reviewHref = record.reviewUrl ?? (course ? teacherProviderUrl(course) : null);

                  return (
                    <div
                      key={record.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-5 hover:bg-canvas/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SourceBrandBadge
                          source={record.provider}
                          size="xs"
                          className="h-6 w-6 rounded-md p-0.5"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/teacher/classes/${record.courseId}/activities/${record.itemId}`}
                            className="block font-bold text-sm text-textPrimary hover:text-link transition-colors line-clamp-1"
                          >
                            {record.studentName} · {record.activityTitle}
                          </Link>
                          <p className="mt-0.5 text-xs text-textSecondary truncate">
                            {record.courseCode} · {record.late ? "Submitted late" : "Submitted"}
                            {record.submittedAt
                              ? ` · ${academicDate(record.submittedAt, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}`
                              : ""}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/teacher/classes/${record.courseId}/activities/${record.itemId}`}
                          className="inline-flex min-h-[34px] items-center rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] font-semibold text-textPrimary hover:bg-hover transition-colors whitespace-nowrap"
                        >
                          View
                        </Link>
                        {reviewHref && (
                          <a
                            href={reviewHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${teacherReviewLabel(record.provider, "submission")}: ${record.activityTitle}`}
                            title={teacherReviewLabel(record.provider, "submission")}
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

              {pagedSubmissions.totalPages > 1 && (
                <UniversalPagination
                  variant="compact"
                  currentPage={pagedSubmissions.page}
                  totalPages={pagedSubmissions.totalPages}
                  totalItems={pagedSubmissions.totalItems}
                  itemsPerPage={pagedSubmissions.pageSize}
                  onPageChange={setSubmissionPage}
                  className="border-t border-border/60 bg-canvas/40 px-4 py-2.5"
                />
              )}
            </div>
          ) : pagedFallbackActivities.totalItems === 0 ? (
            <div className="rounded-2xl border border-border/80 bg-surface p-6 text-xs text-textSecondary">
              No classroom submissions or active assignments available yet. Post an assignment or sync your classes to begin tracking submissions.
            </div>
          ) : (
            <div className="rounded-2xl border border-border/80 bg-surface shadow-sm overflow-hidden">
              <div className="divide-y divide-border/60">
                {pagedFallbackActivities.items.map((activity) => {
                  const reviewUrl = teacherProviderUrl(activity);
                  const providerName = sourceLabel(activity.source, "Google Classroom");
                  const overview = submissions.byCourse.get(activity.courseId);
                  const status = overview?.status === "ready" && overview.complete
                    ? "No submissions yet"
                    : !overview && submissions.loading && activity.source === "google_classroom"
                      ? "Checking submissions…"
                      : `See submissions in ${providerName}`;

                  return (
                    <div
                      key={activity.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 sm:px-5 hover:bg-canvas/50 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <SourceBrandBadge
                          source={activity.source}
                          size="xs"
                          className="h-6 w-6 rounded-md p-0.5"
                        />
                        <div className="min-w-0">
                          <Link
                            href={`/teacher/classes/${activity.courseId}/activities/${activity.id}`}
                            className="block font-bold text-sm text-textPrimary hover:text-link transition-colors line-clamp-1"
                          >
                            {activity.title}
                          </Link>
                          <p className="mt-0.5 text-xs text-textSecondary truncate">
                            {activity.courseCode} · {status}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <Link
                          href={`/teacher/classes/${activity.courseId}/activities/${activity.id}`}
                          className="inline-flex min-h-[34px] items-center rounded-lg border border-border bg-canvas px-2.5 py-1 text-[11px] font-semibold text-textPrimary hover:bg-hover transition-colors whitespace-nowrap"
                        >
                          Submissions
                        </Link>
                        {reviewUrl && (
                          <a
                            href={reviewUrl}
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

              {pagedFallbackActivities.totalPages > 1 && (
                <UniversalPagination
                  variant="compact"
                  currentPage={pagedFallbackActivities.page}
                  totalPages={pagedFallbackActivities.totalPages}
                  totalItems={pagedFallbackActivities.totalItems}
                  itemsPerPage={pagedFallbackActivities.pageSize}
                  onPageChange={setSubmissionPage}
                  className="border-t border-border/60 bg-canvas/40 px-4 py-2.5"
                />
              )}
            </div>
          )}
        </div>

        {/* Right: Recent Classwork */}
        <div className="lg:col-span-4 space-y-3 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold tracking-tight text-textPrimary">Recent Classwork</h2>
            <Link
              href="/teacher/calendar"
              className="group inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-link hover:underline shrink-0"
            >
              <span>Open calendar</span>
              <SoftArrowRightIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>

          <div className="rounded-2xl border border-border/80 bg-surface shadow-sm overflow-hidden">
            {pagedClasswork.totalItems === 0 ? (
              <div className="p-5 flex items-center gap-3 text-xs text-textSecondary">
                <KyuMascot pose="coffee" size={44} className="shrink-0" />
                <p>No published classroom activities synced yet.</p>
              </div>
            ) : (
              <>
                <div className="divide-y divide-border/60">
                  {pagedClasswork.items.map((act) => {
                    const displayDate = act.dueAt ?? act.updatedAt;
                    return (
                      <Link
                        key={act.id}
                        href={`/teacher/classes/${act.courseId}/activities/${act.id}`}
                        className="group flex items-center gap-3 p-3.5 sm:px-4 hover:bg-canvas/60 transition-colors"
                      >
                        <CalendarLeaf
                          topLabel={academicDate(displayDate, { month: "short" })}
                          dayLabel={academicDate(displayDate, { day: "numeric" })}
                          size="sm"
                          tone={act.dueAt ? "accent" : "neutral"}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs sm:text-sm font-bold text-textPrimary group-hover:text-link transition-colors line-clamp-1">
                            {act.title}
                          </p>
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] text-textSecondary truncate">
                            <CourseCode code={act.courseCode} courseId={act.courseId} />
                            <span className="truncate">
                              {act.dueAt
                                ? `Due ${academicDate(act.dueAt, { month: "short", day: "numeric" })}`
                                : `Updated ${academicDate(act.updatedAt, { month: "short", day: "numeric" })}`}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {pagedClasswork.totalPages > 1 && (
                  <UniversalPagination
                    variant="compact"
                    currentPage={pagedClasswork.page}
                    totalPages={pagedClasswork.totalPages}
                    totalItems={pagedClasswork.totalItems}
                    itemsPerPage={pagedClasswork.pageSize}
                    onPageChange={setClassworkPage}
                    className="border-t border-border/60 bg-canvas/40 px-4 py-2.5"
                  />
                )}
              </>
            )}
          </div>
        </div>
      </section>

      {postOpen && postableClasses.length > 0 && (
        <TeacherAssignmentForm courses={postableClasses} onClose={() => setPostOpen(false)} />
      )}
    </PageContainer>
  );
}
