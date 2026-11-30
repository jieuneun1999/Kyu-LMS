import assert from "node:assert/strict";
import test from "node:test";
import {
  classroomCourseSubmissions,
  classroomStudentNames,
  classroomTeacherSubmission,
} from "../../src/server/integrations/google-classroom/teacher-submission-reader.ts";
import { ProviderError } from "../../src/server/integrations/google-classroom/submission-provider.ts";
import { authorizationRequest } from "../../src/server/integrations/google-classroom/oauth.ts";
import { CLASSROOM_ENROLL_SCOPE, CLASSROOM_ROSTER_READ_SCOPE } from "../../src/server/integrations/google-classroom/scopes.ts";
import { activityReturnPath, activityReturnValue } from "../../src/server/integrations/google-classroom/activity-return.ts";
import { classroomOverview, classroomSubmissionPage, submittedSummary } from "../../src/features/teaching/submissions-client.ts";
import { normalizeTeacherSubmissionStatus, teacherHomeSummary } from "../../src/features/teaching/workspace-data.ts";

const activity = { itemId: "i1", courseId: "c1", courseName: "OOP", courseCode: "OOP", activityTitle: "Classwork 67" };
const sub = (over) => ({ id: "s1", studentId: "u1", state: "TURNED_IN", submittedAt: "2026-11-29T00:59:00.000Z",
  late: false, attachments: [], studentName: "Brian Reyes", ...over });

test("a professor asks Google only for view access to the class list", () => {
  const config = { clientId: "test", clientSecret: "test", redirectUri: "http://127.0.0.1:3444/api/connections/google/callback" };
  const url = new URL(authorizationRequest(config, "roster", { existingScopes: ["openid"] }).url);
  const scopes = url.searchParams.get("scope").split(" ");
  assert.deepEqual(scopes, ["openid", CLASSROOM_ROSTER_READ_SCOPE]);
  assert.ok(!scopes.includes(CLASSROOM_ENROLL_SCOPE));
  assert.equal(url.searchParams.get("include_granted_scopes"), "true");
});

test("Google consent returns only to a well-formed activity page", () => {
  const course = "33333333-3333-4333-8333-333333333311", item = "33333333-3333-4333-8333-333333333312";
  const value = activityReturnValue(course, item);
  assert.equal(activityReturnPath(value), `/teacher/classes/${course}/activities/${item}`);
  assert.equal(activityReturnValue("../evil", item), null);
  for (const bad of [undefined, "settings", "activity:", `activity:${course}`, `activity:${course}:https://evil.example`, `${value}:x`]) {
    assert.equal(activityReturnPath(bad), null);
  }
});

const student = (id, name, courseId = "course-a") => ({ courseId, userId: id, profile: { id, name: { fullName: name } } });

test("student names are read past the first page and never taken from another class", async () => {
  const paths = [];
  const provider = { async request(_service, path) {
    paths.push(path);
    return path.includes("pageToken=next")
      ? { students: [student("u2", " Lea Cruz "), student("u3", "Wrong class", "course-b")] }
      : { students: [student("u1", "Brian Reyes")], nextPageToken: "next" };
  } };
  const names = await classroomStudentNames(provider, "course-a");
  assert.deepEqual([...names], [["u1", "Brian Reyes"], ["u2", "Lea Cruz"]]);
  assert.equal(paths.length, 2);
});

test("a class list Google refuses is reported as unavailable, not as an empty class", async () => {
  assert.equal(await classroomStudentNames({ async request() { throw new ProviderError(403); } }, "course-a"), null);
});

const raw = (id, workId, over = {}) => ({ id, userId: `user-${id}`, courseId: "course-a", courseWorkId: workId, state: "TURNED_IN", ...over });

test("one class read covers every assignment, follows pages and skips work Kyu does not show", async () => {
  const paths = [];
  const provider = { async request(_service, path) {
    paths.push(path);
    return path.includes("pageToken=p2")
      ? { studentSubmissions: [raw("s3", "work-b", { state: "RETURNED", assignedGrade: 90, draftGrade: 80 })] }
      : { studentSubmissions: [raw("s1", "work-a"), raw("s2", "hidden-work")], nextPageToken: "p2" };
  } };
  const result = await classroomCourseSubmissions(provider, "course-a", new Set(["work-a", "work-b"]));
  assert.ok(paths.every((path) => path.startsWith("courses/course-a/courseWork/-/studentSubmissions?")));
  assert.deepEqual(result.submissions.map((row) => [row.id, row.workId, row.state]), [["s1", "work-a", "TURNED_IN"], ["s3", "work-b", "RETURNED"]]);
  assert.equal(result.complete, true);
});

test("a class too large to finish reading is marked incomplete, and other classes' work is rejected", async () => {
  let calls = 0;
  const endless = { async request() { calls += 1; return { studentSubmissions: [raw(`s${calls}`, "work-a")], nextPageToken: `p${calls}` }; } };
  const result = await classroomCourseSubmissions(endless, "course-a", new Set(["work-a"]));
  assert.equal(result.complete, false);
  assert.ok(calls <= 20);
  const foreign = { async request() { return { studentSubmissions: [{ ...raw("s1", "work-a"), courseId: "course-b" }] }; } };
  await assert.rejects(classroomCourseSubmissions(foreign, "course-a", new Set(["work-a"])), ProviderError);
});

test("the teacher reader reports the submission and never its grade", () => {
  const row = classroomTeacherSubmission(raw("s1", "work-a", { state: "RETURNED", assignedGrade: 90, draftGrade: 80,
    submissionHistory: [{ stateHistory: { state: "TURNED_IN", stateTimestamp: "2026-11-29T00:59:00Z" } }] }), "course-a", "work-a");
  assert.ok(row.submittedAt, "returned work keeps the time it was turned in");
  assert.ok(!Object.keys(row).some((key) => /grade/i.test(key)));
});

test("returned or graded work still counts as submitted, and work taken back does not", () => {
  for (const state of ["TURNED_IN", "RETURNED", "returned"]) assert.equal(normalizeTeacherSubmissionStatus(state), "submitted");
  for (const state of ["NEW", "CREATED", "RECLAIMED_BY_STUDENT", ""]) assert.equal(normalizeTeacherSubmissionStatus(state), "not_submitted");
});

test("an activity lists who submitted without exposing grades", () => {
  const page = classroomSubmissionPage({ names: "shared", classroomUrl: "https://classroom.google.com/c/x/a/y", nextPageToken: "next",
    submissions: [sub({ assignedGrade: 90 }), sub({ id: "s2", state: "RETURNED", studentName: "Lea Cruz" }),
      sub({ id: "s3", state: "CREATED", submittedAt: null, studentName: null }), { junk: true }] }, activity);
  assert.deepEqual(page.rows.map((row) => [row.studentName, row.status]), [
    ["Brian Reyes", "submitted"], ["Lea Cruz", "submitted"], ["Name not shared by Classroom", "not_submitted"]]);
  assert.equal(page.rows[0].submittedAt.toISOString(), "2026-11-29T00:59:00.000Z");
  assert.equal(page.nextPageToken, "next");
  assert.ok(!page.rows.some((row) => Object.keys(row).some((key) => /grad/i.test(key))));
});

test("late is shown only for work that was submitted", () => {
  const { rows } = classroomSubmissionPage({ submissions: [sub({ late: true }), sub({ id: "s2", state: "CREATED", late: true })] }, activity);
  assert.deepEqual(rows.map((row) => row.late), [true, false]);
});

test("review links are limited to classroom.google.com and malformed lists are rejected", () => {
  const page = classroomSubmissionPage({ submissions: [sub({})], classroomUrl: "https://evil.example/" }, activity);
  assert.equal(page.rows[0].reviewUrl, undefined);
  assert.throws(() => classroomSubmissionPage({ submissions: "x" }, activity));
});

test("missing names say whether the professor can fix it", () => {
  const names = (value) => classroomSubmissionPage({ submissions: [], names: value }, activity).names;
  assert.equal(names("shared"), "shared");
  assert.equal(names("permission"), "permission");
  assert.equal(names("anything else"), "unavailable");
});

const course = { id: "c1", name: "OOP", code: "OOP", provider: "google_classroom", classroomRole: "teacher" };
const items = [{ id: "i1", courseId: "c1", title: "Classwork 67" }];

test("a class overview names who submitted and drops unknown assignments", () => {
  const overview = classroomOverview({ names: "shared", complete: true, submissions: [
    sub({ itemId: "i1" }),
    sub({ id: "s2", itemId: "i1", studentName: "Lea Cruz", state: "CREATED" }),
    sub({ id: "s3", itemId: "unknown" }),
  ] }, course, items);
  assert.deepEqual(overview.rows.map((row) => [row.studentName, row.status, row.activityTitle]), [
    ["Brian Reyes", "submitted", "Classwork 67"], ["Lea Cruz", "not_submitted", "Classwork 67"]]);
  assert.equal(overview.complete, true);
  assert.throws(() => classroomOverview({ submissions: null }, course, items));
});

test("an activity summary gives the count and names, and never repeats the missing-name label", () => {
  const rows = (names) => names.map((studentName, index) => ({ studentName, status: "submitted", id: String(index) }));
  assert.equal(submittedSummary([]), "No one is assigned yet");
  assert.equal(submittedSummary([{ studentName: "A", status: "not_submitted" }]), "0 of 1 submitted");
  assert.equal(submittedSummary(rows(["Brian Reyes", "Lea Cruz"])), "2 of 2 submitted: Brian Reyes, Lea Cruz");
  assert.equal(submittedSummary(rows(["A", "B", "C", "D", "E"])), "5 of 5 submitted: A, B, C and 2 more");
  assert.equal(submittedSummary(rows(["Name not shared by Classroom", "Name not shared by Classroom"])), "2 of 2 submitted");
});

test("Home counts submitted work, and the count stays unknown until every class loads", () => {
  const { rows } = classroomOverview({ names: "shared", complete: true, submissions: [
    sub({ itemId: "i1" }), sub({ id: "s2", itemId: "i1", state: "RETURNED" }), sub({ id: "s3", itemId: "i1", state: "NEW" }),
  ] }, course, items);
  const now = new Date("2026-11-30T10:00:00Z");
  assert.equal(teacherHomeSummary([course], [], now, rows, true).submittedCount, 2);
  assert.equal(teacherHomeSummary([course], [], now, rows, false).submittedCount, null);
  assert.equal(teacherHomeSummary([course], [], now, [], true).submittedCount, 0);
});
