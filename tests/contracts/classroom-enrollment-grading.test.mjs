import assert from "node:assert/strict";
import test from "node:test";
import { enrollClassroomStudent, classroomJoinCode } from "../../src/server/integrations/google-classroom/enrollment-provider.ts";
import { sendClassroomGrade } from "../../src/server/integrations/google-classroom/grading-provider.ts";
import { ProviderError } from "../../src/server/integrations/google-classroom/submission-provider.ts";
import { authorizationRequest, STUDENT_READ_SCOPES } from "../../src/server/integrations/google-classroom/oauth.ts";
import { CLASSROOM_ENROLL_SCOPE } from "../../src/server/integrations/google-classroom/scopes.ts";
import { parseObservation } from "../../src/features/simulated-lms/contract.ts";

test("only join consent asks for the roster scope on an existing student grant", () => {
  const config = { clientId: "test", clientSecret: "test", redirectUri: "http://127.0.0.1:3444/api/connections/google/callback" };
  const scopes = mode => new URL(authorizationRequest(config, mode, { existingScopes: STUDENT_READ_SCOPES }).url)
    .searchParams.get("scope").split(" ");
  assert.deepEqual(scopes("enroll"), ["openid", CLASSROOM_ENROLL_SCOPE]);
  for (const mode of ["read", "submission", "teacher", "assignments", "optional", "drive"]) {
    assert.ok(!scopes(mode).includes(CLASSROOM_ENROLL_SCOPE));
  }
});

test("self-enrollment checks real student membership and never treats a duplicate teacher as enrolled", async () => {
  assert.equal(classroomJoinCode(" aBc123Xy "), "aBc123Xy");
  assert.equal(classroomJoinCode("aBc-123"), null);
  const calls = [];
  let status = 403;
  const provider = {
    async request(service, path) {
      calls.push([service,path]);
      if (status) throw new ProviderError(status);
      return { courseId: "course-a", userId: "student-a" };
    },
    async post(path, body) {
      calls.push([path,body]);
      status = 0;
      throw new ProviderError(503);
    },
  };
  assert.equal(await enrollClassroomStudent(provider, "course-a", "student-a", "aBc123Xy"), "joined");
  assert.deepEqual(calls, [
    ["classroom","courses/course-a/students/me"],
    ["courses/course-a/students?enrollmentCode=aBc123Xy",{ userId: "me" }],
    ["classroom","courses/course-a/students/me"],
  ]);
  calls.length = 0;
  assert.equal(await enrollClassroomStudent(provider, "course-a", "student-a", "aBc123Xy"), "already_enrolled");
  assert.equal(calls.length, 1);

  status = 404;
  provider.post = async () => { throw new ProviderError(409); };
  assert.equal(await enrollClassroomStudent(provider, "course-a", "student-a", "aBc123Xy"), "declined");
  provider.post = async () => { throw new ProviderError(503); };
  assert.equal(await enrollClassroomStudent(provider, "course-a", "student-a", "aBc123Xy"), "unconfirmed");
});

const target = { courseId: "course-a", workId: "work-a", submissionId: "sub-a", studentId: "student-a" };
const submitted = "2026-11-29T00:00:00.000Z";
const updated = "2026-11-29T00:01:00.000Z";

test("Classroom grade is reported returned only after grade and state confirmation", async () => {
  let sub = { id: "sub-a", userId: "student-a", courseId: "course-a", courseWorkId: "work-a",
    associatedWithDeveloper: true, state: "TURNED_IN", updateTime: submitted };
  const writes = [];
  let failReturn = true;
  const provider = {
    async request(service, path, init) {
      assert.equal(service, "classroom");
      if (init) {
        writes.push(init.method);
        assert.match(path, /\?updateMask=draftGrade,assignedGrade$/);
        assert.deepEqual(JSON.parse(init.body), { draftGrade: 0, assignedGrade: 0 });
        sub = { ...sub, draftGrade: 0, assignedGrade: 0, updateTime: updated };
        throw new ProviderError(503);
      }
      return sub;
    },
    async post(path) {
      writes.push("return");
      assert.match(path, /:return$/);
      if (failReturn) throw new ProviderError(503);
      sub = { ...sub, state: "RETURNED" };
    },
  };
  assert.deepEqual(await sendClassroomGrade(provider, target, 0, submitted), { status: "return_pending" });
  assert.deepEqual(await sendClassroomGrade(provider, target, 0, submitted), { status: "changed" });
  assert.deepEqual(await sendClassroomGrade(provider, target, 1, updated), { status: "existing_grade" });
  failReturn = false;
  const receipt = await sendClassroomGrade(provider, target, 0, updated);
  assert.equal(receipt.status, "returned");
  assert.equal(receipt.submission.assignedGrade, 0);
  assert.deepEqual(await sendClassroomGrade(provider, target, 0, submitted), receipt);
  assert.deepEqual(writes, ["PATCH", "return", "return"]);
  await assert.rejects(sendClassroomGrade(provider, { ...target, studentId: "other" }, 0, updated), ProviderError);
});

test("a synced CourseBridge receipt preserves a published zero grade and independent feedback", () => {
  const grade = { score: 0, maxPoints: 20, publishedAt: updated };
  const feedback = { text: "Revisit the routing diagram.", at: updated };
  const observation = parseObservation({ state: "returned", feedback: { ...feedback, grade } });
  assert.deepEqual(observation.grade, grade);
  assert.deepEqual(observation.feedback, feedback);
  assert.equal(parseObservation({ state: "turned_in", grade }).grade, null);
  assert.equal(parseObservation({ state: "returned" }).grade, null);
});
