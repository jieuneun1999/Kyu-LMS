import test from "node:test";
import assert from "node:assert/strict";
import {
  filterTeacherSubmissions,
  managedClassrooms,
  manilaDayDiff,
  normalizeTeacherSubmissionStatus,
  paginateSlice,
  prioritizeTeacherActivitiesByDeadline,
  summarizeActivitySubmissions,
  teacherActivities,
  teacherAnnouncements,
  teacherAttentionQueue,
  teacherDueSoonActivities,
  teacherGreetingName,
  teacherHomeSummary,
  teacherLatestSubmissionsList,
} from "../../src/features/teaching/workspace-data.ts";
import { isStudentPath, safeReturnPath } from "../../src/lib/auth/redirect.ts";

const teacherCourse = {
  id: "33333333-3333-4333-8333-333333333311",
  name: "Life and Works of Rizal",
  code: "RIZAL",
  source: "google_classroom",
  provider: "google_classroom",
  itemCount: 1,
  upcomingCount: 1,
  isDemo: false,
  classroomRole: "teacher",
  lectureRole: "instructor",
  resourceFamilies: {
    student_submissions: { status: "skipped", errorCode: null },
  },
};

const syncedTeacherCourse = {
  ...teacherCourse,
  id: "33333333-3333-4333-8333-333333333312",
  code: "HCI302",
  name: "Human-Computer Interaction",
  resourceFamilies: {
    student_submissions: { status: "complete", errorCode: null },
  },
};

const studentCourse = {
  id: "33333333-3333-4333-8333-333333333301",
  name: "Networking Fundamentals",
  code: "NET101",
  source: "simulated_lms",
  provider: "simulated_lms",
  itemCount: 1,
  upcomingCount: 1,
  isDemo: false,
  classroomRole: "student",
  lectureRole: null,
};

test("teacherGreetingName handles honorific prefixes without trailing period artifacts", () => {
  assert.equal(teacherGreetingName("Prof. Jieun Wemix", "Prof."), "Prof. Jieun");
  assert.equal(teacherGreetingName("Dr. Elena Cruz", "Dr."), "Dr. Elena");
  assert.equal(teacherGreetingName("Lea Navarro", "Lea"), "Lea");
});

test("managed classrooms, activities, and announcements exclude student-only courses", () => {
  const courses = [teacherCourse, syncedTeacherCourse, studentCourse];
  const managed = managedClassrooms(courses);
  assert.deepEqual(
    managed.map((c) => c.id),
    [teacherCourse.id, syncedTeacherCourse.id]
  );

  const now = new Date("2026-11-28T10:00:00Z");
  const earlier = new Date("2026-11-27T10:00:00Z");
  const items = [
    {
      id: "a1",
      type: "assignment",
      title: "Teacher Essay",
      courseId: teacherCourse.id,
      courseName: teacherCourse.name,
      courseCode: teacherCourse.code,
      source: "google_classroom",
      createdAt: earlier,
      updatedAt: now,
      personalProgress: "todo",
      isDemo: false,
    },
    {
      id: "a2",
      type: "assignment",
      title: "Student Lab",
      courseId: studentCourse.id,
      courseName: studentCourse.name,
      courseCode: studentCourse.code,
      source: "simulated_lms",
      createdAt: earlier,
      updatedAt: now,
      personalProgress: "todo",
      isDemo: false,
    },
  ];
  assert.deepEqual(teacherActivities(items, courses).map((i) => i.id), ["a1"]);

  const events = [
    {
      id: "e1",
      title: "Teacher Announcement",
      courseCode: teacherCourse.code,
      courseName: teacherCourse.name,
      courseId: teacherCourse.id,
      source: "google_classroom",
      timestamp: now,
      isRead: false,
      isDemo: false,
    },
    {
      id: "e2",
      title: "Student Announcement",
      courseCode: studentCourse.code,
      courseName: studentCourse.name,
      courseId: studentCourse.id,
      source: "simulated_lms",
      timestamp: now,
      isRead: false,
      isDemo: false,
    },
  ];
  assert.deepEqual(teacherAnnouncements(events, courses).map((e) => e.id), ["e1"]);
});

test("submission summary refuses to fabricate zeroes when backend submission sync is skipped", () => {
  const unsupported = summarizeActivitySubmissions(teacherCourse, []);
  assert.equal(unsupported.syncSupported, false);
  assert.equal(unsupported.familyStatus, "skipped");
  assert.equal(unsupported.submitted, null);
  assert.equal(unsupported.notSubmitted, null);
  assert.equal(unsupported.graded, null);
  assert.equal(unsupported.assigned, null);
});

test("submission taxonomy separates Submitted, Not submitted, and Graded without double counting", () => {
  assert.equal(normalizeTeacherSubmissionStatus("TURNED_IN", null), "submitted");
  assert.equal(normalizeTeacherSubmissionStatus("RETURNED", 95), "graded");
  assert.equal(normalizeTeacherSubmissionStatus("TURNED_IN", 88), "graded");
  assert.equal(normalizeTeacherSubmissionStatus("CREATED", null), "not_submitted");
  assert.equal(normalizeTeacherSubmissionStatus("RECLAIMED_BY_STUDENT", null), "not_submitted");
  // Returned work without an assigned score is not Graded (feedback-only return); a score of zero is.
  assert.equal(normalizeTeacherSubmissionStatus("RETURNED", null), "submitted");
  assert.equal(normalizeTeacherSubmissionStatus("RETURNED", 0), "graded");
  assert.equal(normalizeTeacherSubmissionStatus("returned", 0), "graded");

  const rows = [
    {
      id: "s1",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Heuristic Audit",
      studentName: "Alex Reyes",
      provider: "google_classroom",
      rawState: "TURNED_IN",
      status: "submitted",
      submittedAt: new Date("2026-11-28T08:00:00Z"),
      attachments: [],
    },
    {
      id: "s2",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Heuristic Audit",
      studentName: "Bea Santos",
      provider: "google_classroom",
      rawState: "RETURNED",
      status: "graded",
      assignedGrade: 94,
      maxPoints: 100,
      submittedAt: new Date("2026-11-28T07:00:00Z"),
      attachments: [],
    },
    {
      id: "s3",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Heuristic Audit",
      studentName: "Carlo Mendoza",
      provider: "google_classroom",
      rawState: "CREATED",
      status: "not_submitted",
      attachments: [],
    },
  ];

  const summary = summarizeActivitySubmissions(syncedTeacherCourse, rows);
  assert.equal(summary.syncSupported, true);
  assert.equal(summary.assigned, 3);
  assert.equal(summary.submitted, 1);
  assert.equal(summary.graded, 1);
  assert.equal(summary.notSubmitted, 1);
  assert.equal(summary.hasRecentTimestamps, true);

  assert.deepEqual(
    filterTeacherSubmissions(rows, { status: "submitted" }).map((r) => r.studentName),
    ["Alex Reyes"]
  );
  assert.deepEqual(
    filterTeacherSubmissions(rows, { status: "graded", query: "bea" }).map((r) => r.studentName),
    ["Bea Santos"]
  );
});

test("teacher paths require authentication in proxy redirects", () => {
  assert.equal(isStudentPath("/teacher"), true);
  assert.equal(isStudentPath("/teacher/classes/123"), true);
  assert.equal(isStudentPath("/teacher/calendar"), true);
  assert.equal(isStudentPath("/teaching"), true);
  assert.equal(safeReturnPath("/teacher/classes"), "/teacher/classes");
  assert.equal(safeReturnPath("/teacher/calendar"), "/teacher/calendar");
});

test("teacherHomeSummary and teacherAttentionQueue stay truthful and prioritize urgent items", () => {
  const now = new Date("2026-11-28T10:00:00Z");
  const dueInTwoDays = new Date("2026-11-30T10:00:00Z");
  const dueInTenDays = new Date("2026-12-08T10:00:00Z");

  const items = [
    {
      id: "a1",
      type: "assignment",
      title: "Essay Later",
      courseId: teacherCourse.id,
      courseName: teacherCourse.name,
      courseCode: teacherCourse.code,
      source: "google_classroom",
      sourceUrl: "https://classroom.google.com/c/rizal/a/1",
      dueAt: dueInTenDays,
      createdAt: now,
      updatedAt: now,
      personalProgress: "todo",
      isDemo: false,
    },
    {
      id: "a2",
      type: "assignment",
      title: "Urgent Audit",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      source: "google_classroom",
      sourceUrl: "https://classroom.google.com/c/hci/a/2",
      dueAt: dueInTwoDays,
      createdAt: now,
      updatedAt: new Date("2026-11-28T09:00:00Z"),
      personalProgress: "todo",
      isDemo: false,
    },
  ];

  // When student_submissions sync is skipped and no rows exist, toReviewCount must be null (never fabricated 0)
  const skippedSummary = teacherHomeSummary([teacherCourse], [items[0]], now, []);
  assert.equal(skippedSummary.classCount, 1);
  assert.equal(skippedSummary.dueSoonCount, 0);
  assert.equal(skippedSummary.toReviewCount, null);

  // When synced submissions are provided, toReviewCount matches actual ungraded 'submitted' rows
  const syncedSummary = teacherHomeSummary([teacherCourse, syncedTeacherCourse], items, now, [
    {
      id: "s1",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Urgent Audit",
      studentName: "Alex Reyes",
      provider: "google_classroom",
      rawState: "TURNED_IN",
      status: "submitted",
      attachments: [],
    },
    {
      id: "s2",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Urgent Audit",
      studentName: "Bea Santos",
      provider: "google_classroom",
      rawState: "RETURNED",
      status: "graded",
      assignedGrade: 95,
      attachments: [],
    },
  ]);
  assert.equal(syncedSummary.classCount, 2);
  assert.equal(syncedSummary.dueSoonCount, 1);
  assert.equal(syncedSummary.toReviewCount, 1);

  assert.deepEqual(
    teacherDueSoonActivities(items, now, 7).map((i) => i.id),
    ["a2"]
  );

  const queue = teacherAttentionQueue([teacherCourse, syncedTeacherCourse], items, now);
  assert.deepEqual(queue.map((q) => q.activity.id), ["a2", "a1"]);

  const page1 = paginateSlice(["r1", "r2", "r3", "r4", "r5"], 1, 4);
  assert.deepEqual(page1.items, ["r1", "r2", "r3", "r4"]);
  assert.equal(page1.totalPages, 2);
  const page2 = paginateSlice(["r1", "r2", "r3", "r4", "r5"], 2, 4);
  assert.deepEqual(page2.items, ["r5"]);

  const latest = teacherLatestSubmissionsList([syncedTeacherCourse], items, [
    {
      id: "s-old",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Urgent Audit",
      studentName: "Alex Reyes",
      provider: "google_classroom",
      rawState: "TURNED_IN",
      status: "submitted",
      submittedAt: new Date("2026-11-28T07:00:00Z"),
      attachments: [],
    },
    {
      id: "s-new",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Urgent Audit",
      studentName: "Bea Santos",
      provider: "google_classroom",
      rawState: "RETURNED",
      status: "graded",
      assignedGrade: 95,
      submittedAt: new Date("2026-11-28T09:00:00Z"),
      attachments: [],
    },
    {
      id: "s-missing",
      itemId: "a2",
      courseId: syncedTeacherCourse.id,
      courseName: syncedTeacherCourse.name,
      courseCode: syncedTeacherCourse.code,
      activityTitle: "Urgent Audit",
      studentName: "Carlo Mendoza",
      provider: "google_classroom",
      rawState: "CREATED",
      status: "not_submitted",
      attachments: [],
    },
  ]);
  assert.deepEqual(latest.map((l) => l.id), ["s-new", "s-old"]);

  // Upcoming items with earliest dueAt must precede newer updatedAt items that are due later
  assert.equal(manilaDayDiff(dueInTwoDays, now), 2);
  const laterUpdatedButEarlierDue = { ...items[0], id: "a-later-due", dueAt: dueInTenDays, updatedAt: new Date("2026-11-28T12:00:00Z") };
  const olderUpdatedButSoonerDue = { ...items[1], id: "a-sooner-due", dueAt: dueInTwoDays, updatedAt: new Date("2026-11-28T06:00:00Z") };
  const undatedItem = { ...items[0], id: "a-undated", dueAt: undefined, updatedAt: new Date("2026-11-28T12:30:00Z") };
  assert.deepEqual(
    prioritizeTeacherActivitiesByDeadline([laterUpdatedButEarlierDue, undatedItem, olderUpdatedButSoonerDue], now).map((i) => i.id),
    ["a-sooner-due", "a-later-due", "a-undated"]
  );
});
