import { test } from "node:test";
import assert from "node:assert/strict";
import { db, rows, world } from "./helpers.mjs";
import { listMaterials, materialContent, readStudentClass, readStudentOverview } from "../src/server/student.ts";
import { readTeacherClass } from "../src/server/teacher.ts";

const w = await world();

test("teacher sees only owned classes", async () => {
  assert.deepEqual((await rows(w.t1, "select code from cb_classes")).map((r) => r.code), ["NET101"]);
  assert.deepEqual((await rows(w.t2, "select code from cb_classes")).map((r) => r.code), ["IM201"]);
});

test("teacher cannot read or edit another teacher's assignments", async () => {
  assert.equal((await rows(w.t2, "select id from cb_assignments where class_id = $1", [w.net])).length, 0);
  const updated = await rows(w.t2, "update cb_assignments set title = 'hijack' where id = $1 returning id", [w.published]);
  assert.equal(updated.length, 0);
  await assert.rejects(rows(w.t2, "insert into cb_assignments (class_id, title, due_at) values ($1, 'x', now())", [w.net]), /row-level security/);
});

test("student sees enrolled classes and published work only", async () => {
  assert.deepEqual((await rows(w.alex, "select code from cb_classes")).map((r) => r.code), ["NET101"]);
  const titles = (await rows(w.alex, "select title from cb_assignments")).map((r) => r.title);
  assert.deepEqual(titles, ["Static Routing Laboratory"]);
  assert.equal((await rows(w.alex, "select 1 from cb_assignments where id = $1", [w.draft])).length, 0);
  assert.equal((await rows(w.alex, "select 1 from cb_assignments where id = $1", [w.imPublished])).length, 0);
});

test("batched student overview returns enrolled courses and their published coursework", async () => {
  const alex = await readStudentOverview(w.alex);
  const carlo = await readStudentOverview(w.carlo);
  assert.deepEqual(alex.courses.map((course) => course.id), [w.net]);
  assert.deepEqual(alex.assignments.map((assignment) => assignment.id), [w.published]);
  assert.deepEqual(carlo.courses.map((course) => course.id), [w.im]);
  assert.deepEqual(carlo.assignments.map((assignment) => assignment.id), [w.imPublished]);
  assert.deepEqual(alex.submissions, []);
});

test("batched class views enforce role-specific visibility", async () => {
  const student = await readStudentClass(w.alex, w.net);
  const teacher = await readTeacherClass(w.t1, w.net);
  assert.deepEqual(student.assignments.map((assignment) => assignment.id), [w.published]);
  assert.deepEqual(new Set(teacher.assignments.map((assignment) => assignment.id)), new Set([w.published, w.draft]));
  assert.deepEqual(teacher.enrollments.map((row) => row.student.id), [w.alex, w.bea]);
  assert.equal(await readStudentClass(w.carlo, w.net), null);
  await assert.rejects(readTeacherClass(w.t2, w.net), { code: "NOT_FOUND" });
});

test("teacher materials attached to draft or archived coursework stay out of student discovery and downloads", async () => {
  const addMaterial = async (title, assignmentId) => db.asService(async (tx) => {
    const material = await db.one(tx, "insert into cb_materials (class_id, assignment_id, title, category) values ($1, $2, $3, 'pdf') returning id", [w.net, assignmentId, title]);
    await tx.query("insert into cb_material_versions (material_id, version, mime_type, source_reference, link_url) values ($1, 1, 'application/pdf', 'fixture', 'https://materials.example.test/lesson.pdf')", [material.id]);
    return material.id;
  });
  const courseWide = await addMaterial("Course reference", null);
  const draft = await addMaterial("Draft activity guide", w.draft);
  const visible = async () => (await listMaterials(w.alex, w.net)).map((material) => material.id);
  assert.deepEqual(await visible(), [courseWide]);
  await assert.rejects(materialContent(w.alex, draft), { code: "NOT_FOUND" });
  await rows(w.t1, "update cb_assignments set state = 'published' where id = $1", [w.draft]);
  assert.ok((await visible()).includes(draft));
  assert.equal((await materialContent(w.alex, draft)).kind, "link");
  await rows(w.t1, "update cb_assignments set state = 'archived' where id = $1", [w.draft]);
  assert.deepEqual(await visible(), [courseWide]);
  await assert.rejects(materialContent(w.alex, draft), { code: "NOT_FOUND" });
});

test("student cannot change assignments or classes", async () => {
  assert.equal((await rows(w.alex, "update cb_assignments set title = 'x' where id = $1 returning id", [w.published])).length, 0);
  const title = await db.asService((tx) => db.one(tx, "select title from cb_assignments where id = $1", [w.published]));
  assert.equal(title.title, "Static Routing Laboratory");
  assert.equal((await rows(w.alex, "update cb_classes set title = 'x' where id = $1 returning id", [w.net])).length, 0);
});

test("student submissions are private to that student and visible to the owning teacher", async () => {
  await rows(w.alex, "insert into cb_submissions (assignment_id, student_id, status, submitted_at) values ($1, $2, 'turned_in', now())", [w.published, w.alex]);
  assert.equal((await rows(w.alex, "select 1 from cb_submissions")).length, 1);
  assert.equal((await rows(w.bea, "select 1 from cb_submissions")).length, 0);
  assert.equal((await rows(w.t1, "select 1 from cb_submissions")).length, 1);
  assert.equal((await rows(w.t2, "select 1 from cb_submissions")).length, 0);
  assert.deepEqual((await readStudentOverview(w.alex)).submissions.map((submission) => submission.assignmentId), [w.published]);
  assert.deepEqual((await readStudentOverview(w.bea)).submissions, []);
});

test("student cannot submit as someone else, to drafts, or to classes they are not in", async () => {
  await assert.rejects(rows(w.bea, "insert into cb_submissions (assignment_id, student_id) values ($1, $2)", [w.published, w.alex]), /row-level security/);
  await assert.rejects(rows(w.bea, "insert into cb_submissions (assignment_id, student_id) values ($1, $2)", [w.draft, w.bea]), /row-level security/);
  await assert.rejects(rows(w.bea, "insert into cb_submissions (assignment_id, student_id) values ($1, $2)", [w.imPublished, w.bea]), /row-level security/);
});

test("auth, OAuth and idempotency tables are unreachable from user context", async () => {
  for (const t of ["cb_sessions", "cb_oauth_codes", "cb_access_tokens", "cb_idempotency", "cb_api_clients"]) {
    await assert.rejects(rows(w.alex, `select * from ${t}`), /permission denied/, t);
  }
});

test("join by code enrolls only the caller and never reveals other classes", async () => {
  const before = (await rows(w.carlo, "select code from cb_classes")).map((r) => r.code);
  assert.deepEqual(before, ["IM201"]);
  const r = await rows(w.carlo, "select cb_join_class('NETAAA') as id");
  assert.equal(r[0].id, w.net);
  assert.deepEqual((await rows(w.carlo, "select code from cb_classes order by code")).map((x) => x.code), ["IM201", "NET101"]);
  assert.equal((await rows(w.carlo, "select cb_join_class('ZZZZZZ') as id"))[0].id, null);
  await assert.rejects(rows(w.t1, "select cb_join_class('IMBBBB')"), /NOT_STUDENT/);
});

test("archived class disappears for students", async () => {
  await db.asService((tx) => tx.query("update cb_classes set status = 'archived' where id = $1", [w.im]));
  assert.deepEqual((await rows(w.carlo, "select code from cb_classes")).map((r) => r.code), ["NET101"]);
  await db.asService((tx) => tx.query("update cb_classes set status = 'active' where id = $1", [w.im]));
});
