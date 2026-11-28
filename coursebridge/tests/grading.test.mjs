import assert from "node:assert/strict";
import { test } from "node:test";
import { rows, world } from "./helpers.mjs";
import { listSubmissions } from "../src/server/student.ts";
import { returnSubmission } from "../src/server/teacher.ts";

test("teacher publishes a zero grade atomically with return and only the owning student can read it", async () => {
  const w = await world();
  await rows(w.t1, "update cb_assignments set max_points = 20 where id = $1", [w.published]);
  const [sub] = await rows(w.alex, `insert into cb_submissions (assignment_id, student_id,status,submitted_at)
    values ($1,$2,'turned_in',now()) returning id, version`, [w.published,w.alex]);
  const payload = { grade: 0, submissionVersion: sub.version, feedback: "Revisit the routing diagram." };
  assert.equal((await listSubmissions(w.alex, w.published))[0].grade, null);
  await assert.rejects(returnSubmission(w.t2, sub.id, payload), { code: "NOT_FOUND" });
  await assert.rejects(returnSubmission(w.alex, sub.id, payload), { code: "NOT_FOUND" });
  await assert.rejects(returnSubmission(w.t1, sub.id, { ...payload, grade: 21 }), { code: "VALIDATION_FAILED" });
  await assert.rejects(returnSubmission(w.t1, sub.id, { ...payload, submissionVersion: sub.version + 1 }), { code: "VALIDATION_FAILED" });
  await assert.rejects(rows(w.alex, "insert into cb_submission_grades (submission_id,teacher_id,score,max_points) values ($1,$2,1,20)", [sub.id,w.t1]), /row-level security/);

  const receipt = await returnSubmission(w.t1, sub.id, payload);
  assert.equal(receipt.status, "returned");
  assert.equal(receipt.grade.score, 0);
  assert.equal(receipt.grade.maxPoints, 20);
  assert.ok(receipt.grade.publishedAt);
  assert.deepEqual(await returnSubmission(w.t1, sub.id, payload), receipt);
  await assert.rejects(returnSubmission(w.t1, sub.id, { ...payload, grade: 1 }), { code: "ALREADY_RETURNED" });
  assert.deepEqual((await listSubmissions(w.alex, w.published))[0], receipt);
  assert.deepEqual(await listSubmissions(w.bea, w.published), []);
  assert.deepEqual(await rows(w.t2, "select * from cb_submission_grades"), []);
  assert.deepEqual(await rows(w.bea, "select * from cb_submission_grades"), []);
});
