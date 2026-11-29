import type { AcademicItem, ClassroomAttachment, ItemSource, Provider } from "@/features/academic-items/types";
import type { Course, ResourceFamilyStatusValue } from "@/features/courses/types";
import { sourceLabel } from "@/features/academic-items/provider-label";
import { SIMULATED_LABEL } from "@/features/simulated-lms/contract";
import { manilaDay } from "@/features/academic-items/schedule";
import type { ActivityEvent } from "@/features/updates/types";

export type TeacherSubmissionStatus = "submitted" | "not_submitted" | "graded";

export interface TeacherSubmissionRecord {
  id: string;
  itemId: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  activityTitle: string;
  studentName: string;
  studentEmail?: string;
  grading?: { studentId: string; expectedUpdatedAt: string };
  provider: Provider;
  rawState: string;
  status: TeacherSubmissionStatus;
  submittedAt?: Date;
  late?: boolean;
  assignedGrade?: number | null;
  maxPoints?: number;
  attachments: ClassroomAttachment[];
  reviewUrl?: string;
}

export interface SubmissionCountsSummary {
  syncSupported: boolean;
  familyStatus: ResourceFamilyStatusValue | "unavailable";
  assigned: number | null;
  submitted: number | null;
  notSubmitted: number | null;
  graded: number | null;
  /** True when timestamps allow "Recent Submissions"; otherwise render "Submission Overview". */
  hasRecentTimestamps: boolean;
}

const HONORIFIC_PREFIXES = new Set([
  "prof",
  "prof.",
  "dr",
  "dr.",
  "mr",
  "mr.",
  "mrs",
  "mrs.",
  "ms",
  "ms.",
  "engr",
  "engr.",
  "sir",
  "ma'am",
]);

/** Avoids truncated honorifics like "Good evening, Prof.." while keeping concise first-name greetings. */
export function teacherGreetingName(fullName: string, firstName?: string): string {
  const tokens = fullName.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return firstName?.trim() || "Professor";
  if (tokens.length >= 2 && HONORIFIC_PREFIXES.has(tokens[0].toLowerCase())) {
    return `${tokens[0]} ${tokens[1]}`;
  }
  return tokens[0];
}

export function isManagedClassroom(course: Pick<Course, "classroomRole" | "lectureRole">): boolean {
  return course.classroomRole === "teacher" || course.lectureRole === "instructor";
}

export function managedClassrooms(courses: readonly Course[]): Course[] {
  return courses.filter(isManagedClassroom);
}

export function teacherActivities(items: readonly AcademicItem[], courses: readonly Course[]): AcademicItem[] {
  const managedIds = new Set(managedClassrooms(courses).map((c) => c.id));
  return items
    .filter(
      (item) =>
        managedIds.has(item.courseId) &&
        (item.type === "assignment" || item.type === "activity")
    )
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export function teacherAnnouncements(events: readonly ActivityEvent[], courses: readonly Course[]): ActivityEvent[] {
  const managedIds = new Set(managedClassrooms(courses).map((c) => c.id));
  return events
    .filter((event) => Boolean(event.courseId && managedIds.has(event.courseId)))
    .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
}

export function studentSubmissionsSyncState(course: Course | undefined): ResourceFamilyStatusValue | "unavailable" {
  return course?.resourceFamilies?.student_submissions?.status ?? "unavailable";
}

/**
 * Normalizes provider submission state into Kyu's strict 3-bucket taxonomy:
 * Submitted, Graded or Not submitted. Graded needs an assigned score (zero counts); a returned submission
 * without one stays Submitted and is labelled "Returned without grade" where it is shown.
 */
export function normalizeTeacherSubmissionStatus(
  rawState: string,
  assignedGrade?: number | null
): TeacherSubmissionStatus {
  const state = rawState.toUpperCase();
  const hasGrade = typeof assignedGrade === "number" && Number.isFinite(assignedGrade);
  if (state === "RETURNED" || state === "TURNED_IN") return hasGrade ? "graded" : "submitted";
  return "not_submitted";
}

export function summarizeActivitySubmissions(
  course: Course | undefined,
  submissions: readonly TeacherSubmissionRecord[],
  rosterComplete = false,
): SubmissionCountsSummary {
  const familyStatus = rosterComplete ? "complete" : studentSubmissionsSyncState(course);
  const syncSupported = rosterComplete || (familyStatus === "complete" && submissions.length > 0);
  if (!syncSupported) {
    return {
      syncSupported: false,
      familyStatus,
      assigned: null,
      submitted: null,
      notSubmitted: null,
      graded: null,
      hasRecentTimestamps: false,
    };
  }

  let submitted = 0;
  let notSubmitted = 0;
  let graded = 0;
  let hasRecentTimestamps = false;

  for (const row of submissions) {
    if (row.submittedAt) hasRecentTimestamps = true;
    if (row.status === "graded") {
      graded += 1;
    } else if (row.status === "submitted") {
      submitted += 1;
    } else {
      notSubmitted += 1;
    }
  }

  return {
    syncSupported: true,
    familyStatus,
    assigned: submissions.length,
    submitted,
    notSubmitted,
    graded,
    hasRecentTimestamps,
  };
}

export function filterTeacherSubmissions(
  records: readonly TeacherSubmissionRecord[],
  filters: { courseId?: string; activityId?: string; status?: TeacherSubmissionStatus | "all"; query?: string }
): TeacherSubmissionRecord[] {
  const q = filters.query?.trim().toLowerCase() ?? "";
  return records.filter((row) => {
    if (filters.courseId && filters.courseId !== "all" && row.courseId !== filters.courseId) return false;
    if (filters.activityId && filters.activityId !== "all" && row.itemId !== filters.activityId) return false;
    if (filters.status && filters.status !== "all" && row.status !== filters.status) return false;
    if (q) {
      const matches =
        row.studentName.toLowerCase().includes(q) ||
        row.activityTitle.toLowerCase().includes(q) ||
        row.courseCode.toLowerCase().includes(q) ||
        row.courseName.toLowerCase().includes(q);
      if (!matches) return false;
    }
    return true;
  });
}

export function teacherProviderUrl(
  target: Pick<Course, "provider" | "providerLink" | "sourceUrl"> | Pick<AcademicItem, "source" | "providerLink" | "sourceUrl">
): string | null {
  const provider = "provider" in target ? target.provider : "source" in target ? target.source : undefined;
  if (provider === "simulated_lms") {
    return target.providerLink ?? null;
  }
  return target.sourceUrl ?? null;
}

export function teacherReviewLabel(source: ItemSource | Provider | undefined, scope: "classroom" | "assignment" | "submission" = "assignment"): string {
  const label = source === "simulated_lms"
    ? SIMULATED_LABEL
    : sourceLabel(source, "Google Classroom");
  if (scope === "classroom") return `Open in ${label}`;
  if (scope === "submission") return `Review in ${label}`;
  return `Review assignment in ${label}`;
}

const MS_PER_DAY = 86_400_000;

export interface TeacherHomeSummary {
  classCount: number;
  activeCount: number;
  dueSoonCount: number;
  /** Real count of ungraded submitted work when student_submissions sync is supported; null otherwise (never fabricated). */
  toReviewCount: number | null;
}

export interface TeacherAttentionItem {
  activity: AcademicItem;
  course: Course | undefined;
  reviewUrl: string | null;
  pendingReviewCount: number | null;
  statusHint: string;
}

export function teacherDueSoonActivities(
  activities: readonly AcademicItem[],
  now: Date,
  windowDays = 7
): AcademicItem[] {
  const start = now.getTime();
  const end = start + windowDays * MS_PER_DAY;
  return activities
    .filter((item) => {
      if (!item.dueAt) return false;
      const dueMs = item.dueAt.getTime();
      return dueMs >= start && dueMs <= end;
    })
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime());
}

export function teacherHomeSummary(
  classes: readonly Course[],
  activities: readonly AcademicItem[],
  now: Date,
  submissions: readonly TeacherSubmissionRecord[] = []
): TeacherHomeSummary {
  const hasCompleteSubmissionSync =
    submissions.length > 0 &&
    classes.some((cls) => studentSubmissionsSyncState(cls) === "complete");

  return {
    classCount: classes.length,
    activeCount: activities.length,
    dueSoonCount: teacherDueSoonActivities(activities, now, 7).length,
    toReviewCount: hasCompleteSubmissionSync
      ? submissions.filter((row) => row.status === "submitted").length
      : null,
  };
}

export interface PaginatedResult<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
}

export function paginateSlice<T>(
  rows: readonly T[],
  requestedPage: number,
  pageSize = 4
): PaginatedResult<T> {
  const safeSize = Math.max(1, pageSize);
  const totalItems = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const page = Math.max(1, Math.min(requestedPage, totalPages));
  const start = (page - 1) * safeSize;
  return {
    items: rows.slice(start, start + safeSize),
    page,
    totalPages,
    totalItems,
    pageSize: safeSize,
  };
}

export function teacherLatestSubmissionsList(
  classes: readonly Course[],
  activities: readonly AcademicItem[],
  submissions: readonly TeacherSubmissionRecord[] = []
): TeacherSubmissionRecord[] {
  const managedIds = new Set(classes.map((c) => c.id));
  const validItems = new Set(activities.map((a) => a.id));
  return submissions
    .filter(
      (row) =>
        managedIds.has(row.courseId) &&
        validItems.has(row.itemId) &&
        (row.status === "submitted" || row.status === "graded")
    )
    .sort((a, b) => {
      const aTime = a.submittedAt ? a.submittedAt.getTime() : 0;
      const bTime = b.submittedAt ? b.submittedAt.getTime() : 0;
      return bTime - aTime;
    });
}

export function manilaDayDiff(target: Date, base: Date): number {
  const targetMs = Date.parse(`${manilaDay(target)}T00:00:00Z`);
  const baseMs = Date.parse(`${manilaDay(base)}T00:00:00Z`);
  return Math.round((targetMs - baseMs) / MS_PER_DAY);
}

/**
 * Orders teacher activities strictly in priority order by earliest upcoming deadline first,
 * followed by overdue items (most recently due first) and undated activities (newest first).
 */
export function prioritizeTeacherActivitiesByDeadline(
  activities: readonly AcademicItem[],
  now: Date
): AcademicItem[] {
  const todayKey = manilaDay(now);
  return [...activities].sort((a, b) => {
    const aUpcoming = a.dueAt ? manilaDay(a.dueAt) >= todayKey : false;
    const bUpcoming = b.dueAt ? manilaDay(b.dueAt) >= todayKey : false;
    if (aUpcoming !== bUpcoming) return aUpcoming ? -1 : 1;

    if (aUpcoming && bUpcoming && a.dueAt && b.dueAt) {
      const dueDiff = a.dueAt.getTime() - b.dueAt.getTime();
      if (dueDiff !== 0) return dueDiff;
      return a.title.localeCompare(b.title);
    }

    if (a.dueAt && b.dueAt) {
      const pastDiff = b.dueAt.getTime() - a.dueAt.getTime();
      if (pastDiff !== 0) return pastDiff;
    } else if (a.dueAt || b.dueAt) {
      return a.dueAt ? -1 : 1;
    }

    return b.updatedAt.getTime() - a.updatedAt.getTime() || a.title.localeCompare(b.title);
  });
}

/**
 * Returns true when the current navigation context belongs to the Teacher Workspace,
 * either via `/teacher` routes or for pure teacher accounts without student courses.
 */
export function isInTeacherWorkspace(
  pathname: string,
  canTeach: boolean,
  hasStudentCourses = true
): boolean {
  return (
    canTeach &&
    (pathname === "/teacher" || pathname.startsWith("/teacher/") || !hasStudentCourses)
  );
}

export function teacherAttentionQueue(
  classes: readonly Course[],
  activities: readonly AcademicItem[],
  now: Date,
  submissions: readonly TeacherSubmissionRecord[] = [],
  limit = 4
): TeacherAttentionItem[] {
  const courseById = new Map(classes.map((cls) => [cls.id, cls]));
  const pendingByItem = new Map<string, number>();

  for (const row of submissions) {
    if (row.status === "submitted") {
      pendingByItem.set(row.itemId, (pendingByItem.get(row.itemId) ?? 0) + 1);
    }
  }

  const nowMs = now.getTime();
  const sorted = [...activities].sort((a, b) => {
    const aPending = pendingByItem.get(a.id) ?? 0;
    const bPending = pendingByItem.get(b.id) ?? 0;
    if (aPending !== bPending) return bPending - aPending;

    const aUpcoming = a.dueAt && a.dueAt.getTime() >= nowMs ? a.dueAt.getTime() : Number.POSITIVE_INFINITY;
    const bUpcoming = b.dueAt && b.dueAt.getTime() >= nowMs ? b.dueAt.getTime() : Number.POSITIVE_INFINITY;
    if (aUpcoming !== bUpcoming) return aUpcoming - bUpcoming;

    return b.updatedAt.getTime() - a.updatedAt.getTime();
  });

  return sorted.slice(0, limit).map((activity) => {
    const course = courseById.get(activity.courseId);
    const syncState = studentSubmissionsSyncState(course);
    const pendingReviewCount =
      syncState === "complete" && submissions.length > 0 ? pendingByItem.get(activity.id) ?? 0 : null;
    const provider = sourceLabel(activity.source, "Google Classroom");

    let statusHint = `${activity.courseCode} · Review in ${provider}`;
    if (pendingReviewCount !== null && pendingReviewCount > 0) {
      statusHint = `${activity.courseCode} · ${pendingReviewCount} ${pendingReviewCount === 1 ? "submission" : "submissions"} to review`;
    } else if (activity.dueAt && activity.dueAt.getTime() >= nowMs && activity.dueAt.getTime() <= nowMs + 3 * MS_PER_DAY) {
      statusHint = `${activity.courseCode} · Due soon · Review in ${provider}`;
    }

    return {
      activity,
      course,
      reviewUrl: teacherProviderUrl(activity),
      pendingReviewCount,
      statusHint,
    };
  });
}
