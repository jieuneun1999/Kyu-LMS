import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { db, world, inDays } from "./helpers.mjs";
import { docx, pdf, pptx } from "../scripts/fixtures.mjs";

const student = await import("../src/server/student.ts");
const teacher = await import("../src/server/teacher.ts");
const oauth = await import("../src/server/oauth.ts");
const api = await import("../src/server/api.ts");
const files = await import("../src/server/files.ts");

const w = await world();
const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const form = (assignmentId, file) => { const f = new FormData(); f.set("assignmentId", assignmentId); if (file) f.set("file", file); return f; };
const key = () => randomBytes(18).toString("base64url");
const code = async (p) => { try { await p; } catch (e) { return e.code; } return "OK"; };

test("unexpected provider errors do not expose credentials in diagnostics or HTTP responses", async () => {
  const original = console.error;
  const logged = [];
  console.error = (...values) => logged.push(values);
  try {
    const response = api.errorResponse(new Error("Cookie: PRIVATE_COOKIE; Authorization: Bearer PRIVATE_TOKEN", {
      cause: { session: { refresh_token: "PRIVATE_REFRESH" } },
    }));
    assert.equal(response.status, 503);
    assert.deepEqual(logged, [["[coursebridge] request failed (UNAVAILABLE)"]]);
    assert.deepEqual(await response.json(), { error: { code: "UNAVAILABLE", message: "Simulated Microsoft Teams could not complete the request." } });
    assert.equal(response.headers.get("cache-control"), "no-store");
  } finally { console.error = original; }
});

test("turn-in stores the file privately with a verified SHA-256 and reads back as turned_in", async () => {
  const bytes = docx("Static routing", ["R1 -> R2 via 10.0.12.2"]);
  const r = await student.createSubmission(w.alex, key(), form(w.published, new File([bytes], "routing.docx", { type: DOCX })));
  assert.equal(r.status, 201);
  const s = r.body.submission;
  assert.equal(s.status, "turned_in");
  assert.equal(s.simulated, true);
  assert.equal(s.attachment.sha256, createHash("sha256").update(bytes).digest("hex"));
  const back = await student.getSubmission(w.alex, s.id);
  assert.equal(back.status, "turned_in");
  assert.equal(back.attachment.sha256, s.attachment.sha256);
  const stored = await db.asService((tx) => db.one(tx, "select storage_path from cb_submission_files where submission_id = $1", [s.id]));
  assert.deepEqual(await files.readPrivate(stored.storage_path), bytes);
  await assert.rejects(student.getSubmission(w.bea, s.id), (e) => e.code === "NOT_FOUND");
});

test("concurrent requests and later replays return the original submission once", async () => {
  const k = key();
  const file = () => new File([pdf("Topology", ["star"])], "report.pdf", { type: "application/pdf" });
  const [bea, overlapping] = await Promise.all([
    student.createSubmission(w.bea, k, form(w.published, file())),
    student.createSubmission(w.bea, k, form(w.published, file())),
  ]);
  assert.deepEqual(overlapping, bea);
  const again = await student.createSubmission(w.bea, k, form(w.published, file()));
  assert.deepEqual(again, bea);
  const counts = await db.asService((tx) => db.one(tx, "select (select count(*)::int from cb_submissions where student_id = $1) s, (select count(*)::int from cb_submission_files f join cb_submissions s on s.id = f.submission_id where s.student_id = $1) f", [w.bea]));
  assert.deepEqual(counts, { s: 1, f: 1 });
  assert.equal(await code(student.createSubmission(w.bea, k, form(w.published, new File([pdf("Other", ["x"])], "other.pdf", { type: "application/pdf" })))), "IDEMPOTENCY_CONFLICT");
});

test("submission failures are typed and store nothing", async () => {
  const pdfFile = () => new File([pdf("x", ["y"])], "a.pdf", { type: "application/pdf" });
  assert.equal(await code(student.createSubmission(w.bea, key(), form(w.published, pdfFile()))), "ALREADY_TURNED_IN");
  assert.equal(await code(student.createSubmission(w.carlo, key(), form(w.published, pdfFile()))), "NOT_ENROLLED");
  assert.equal(await code(student.createSubmission(w.alex, key(), form(w.draft, pdfFile()))), "NOT_PUBLISHED");
  assert.equal(await code(student.createSubmission(w.alex, key(), form(w.imPublished, pdfFile()))), "NOT_ENROLLED");
  assert.equal(await code(student.createSubmission(w.alex, key(), form("00000000-0000-4000-8000-000000000000", pdfFile()))), "NOT_FOUND");
  assert.equal(await code(student.createSubmission(w.alex, "short", form(w.published, pdfFile()))), "VALIDATION_FAILED");
  assert.equal(await code(student.createSubmission(w.carlo, key(), form(w.imPublished, new File([new Uint8Array(0)], "e.pdf", { type: "application/pdf" })))), "VALIDATION_FAILED");
  assert.equal(await code(student.createSubmission(w.carlo, key(), form(w.imPublished, new File([pdf("x", ["y"])], "fake.docx", { type: DOCX })))), "UNSUPPORTED_TYPE");
  assert.equal(await code(student.createSubmission(w.carlo, key(), form(w.imPublished, new File(["MZ binary"], "x.exe", { type: "application/octet-stream" })))), "UNSUPPORTED_TYPE");
  assert.equal(await code(student.createSubmission(w.carlo, key(), form(w.imPublished, new File([new Uint8Array(11 * 1024 * 1024)], "big.pdf", { type: "application/pdf" })))), "FILE_TOO_LARGE");
  const n = await db.asService((tx) => db.one(tx, "select count(*)::int c from cb_submissions where student_id = $1", [w.carlo]));
  assert.equal(n.c, 0);
});

test("unsubmit returns work to assigned; return with feedback blocks resubmission", async () => {
  const sub = (await student.listSubmissions(w.alex, w.published))[0];
  const undone = await student.unsubmit(w.alex, sub.id);
  assert.equal(undone.status, "assigned");
  assert.equal(undone.attachment, null);
  const again = await student.createSubmission(w.alex, key(), form(w.published, new File([pptx("Routing", ["slide"])], "deck.pptx", { type: "application/vnd.openxmlformats-officedocument.presentationml.presentation" })));
  assert.equal(again.body.submission.status, "turned_in");
  const returned = await teacher.returnSubmission(w.t1, sub.id, { feedback: "Good routing tables. Label interfaces next time." });
  assert.equal(returned.status, "returned");
  assert.equal(returned.feedback.text, "Good routing tables. Label interfaces next time.");
  assert.equal((await student.getSubmission(w.alex, sub.id)).status, "returned");
  assert.equal(await code(student.unsubmit(w.alex, sub.id)), "ALREADY_RETURNED");
  assert.equal(await code(teacher.returnSubmission(w.t2, sub.id, { feedback: "x" })), "NOT_FOUND");
  const cap = await student.getAssignment(w.alex, w.published);
  assert.deepEqual([cap.capability.canSubmit, cap.capability.reason], [false, "already_returned"]);
});

test("deadline edit updates the same record, bumps version and rejects stale edits", async () => {
  const before = await teacher.getAssignment(w.t1, w.published);
  const newDue = inDays(8);
  const after = await teacher.patchAssignment(w.t1, w.published, String(before.version), { dueAt: newDue });
  assert.equal(after.id, before.id);
  assert.equal(after.version, before.version + 1);
  assert.equal(after.dueAt, new Date(newDue).toISOString());
  assert.equal(await code(teacher.patchAssignment(w.t1, w.published, String(before.version), { title: "stale" })), "VERSION_CONFLICT");
  assert.equal(await code(teacher.patchAssignment(w.t2, w.published, String(after.version), { title: "x" })), "NOT_FOUND");
  const studentView = (await student.listAssignments(w.alex, w.net)).find((a) => a.id === w.published);
  assert.equal(studentView.dueAt, after.dueAt);
});

test("publish and archive transitions control student visibility", async () => {
  await teacher.transitionAssignment(w.t1, w.draft, "publish");
  assert.ok((await student.listAssignments(w.alex, w.net)).some((a) => a.id === w.draft));
  await teacher.transitionAssignment(w.t1, w.draft, "archive");
  assert.ok(!(await student.listAssignments(w.alex, w.net)).some((a) => a.id === w.draft));
  const past = await db.asService((tx) => db.one(tx, "insert into cb_assignments (class_id, title, due_at) values ($1, 'Old', now() - interval '1 day') returning id", [w.net]));
  assert.equal(await code(teacher.transitionAssignment(w.t1, past.id, "publish")), "VALIDATION_FAILED");
});

test("material versions append with a stable id and stay private to enrolled students", async () => {
  const create = new FormData();
  create.set("courseId", w.net); create.set("title", "Routing Fundamentals.pdf"); create.set("category", "pdf");
  create.set("file", new File([pdf("Routing", ["v1"])], "routing.pdf", { type: "application/pdf" }));
  const m1 = await teacher.createMaterial(w.t1, new Request("http://cb/x", { method: "POST", body: create }));
  assert.equal(m1.version, 1);
  const update = new FormData();
  update.set("file", new File([pdf("Routing", ["v2 with OSPF"])], "routing.pdf", { type: "application/pdf" }));
  const m2 = await teacher.patchMaterial(w.t1, m1.id, new Request("http://cb/x", { method: "PATCH", body: update }));
  assert.equal(m2.id, m1.id);
  assert.equal(m2.version, 2);
  assert.notEqual(m2.sha256, m1.sha256);
  assert.equal(m2.sourceReference, `cb://materials/${m1.id}/v2`);
  const versions = await db.asService((tx) => db.one(tx, "select count(*)::int c from cb_material_versions where material_id = $1", [m1.id]));
  assert.equal(versions.c, 2);
  const content = await student.materialContent(w.alex, m1.id);
  assert.equal(content.version, 2);
  assert.equal(await code(student.materialContent(w.carlo, m1.id)), "NOT_FOUND");
  await teacher.deleteMaterial(w.t1, m1.id);
  assert.equal(await code(student.materialContent(w.alex, m1.id)), "NOT_FOUND");
});

test("OAuth-lite: PKCE, single-use codes, scoped tokens, refresh rotation and revocation", async () => {
  const verifier = randomBytes(48).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  const redirect = "http://127.0.0.1:3444/api/connections/simulated-lms/callback";
  const q = (o) => new URLSearchParams({ response_type: "code", client_id: "kyu-test", redirect_uri: redirect, scope: "coursework.read materials.read submissions.write", state: "s".repeat(40), code_challenge: challenge, code_challenge_method: "S256", ...o });
  assert.equal((await oauth.validateAuthorize(q({ redirect_uri: "http://evil.test/cb" }))).redirect, false);
  assert.equal((await oauth.validateAuthorize(q({ client_id: "nope" }))).error, "invalid_client");
  assert.equal((await oauth.validateAuthorize(q({ scope: "admin" }))).error, "invalid_scope");
  assert.equal((await oauth.validateAuthorize(q({ code_challenge_method: "plain" }))).error, "invalid_request");
  const req = await oauth.validateAuthorize(q({}));
  assert.equal(req.clientId, "kyu-test");

  const c = await oauth.issueCode(req, w.alex);
  const tokenForm = (o) => new URLSearchParams({ grant_type: "authorization_code", code: c, redirect_uri: redirect, client_id: "kyu-test", code_verifier: verifier, ...o });
  assert.equal((await oauth.exchangeToken(tokenForm({ code_verifier: "w".repeat(43) }))).error, "invalid_grant");
  const c2 = await oauth.issueCode(req, w.alex);
  const tokens = await oauth.exchangeToken(tokenForm({ code: c2 }));
  assert.equal(tokens.token_type, "Bearer");
  assert.equal((await oauth.exchangeToken(tokenForm({ code: c2 }))).error, "invalid_grant", "code replay rejected");

  const bearer = (t, path = "/api/v1/courses") => new Request(`http://cb${path}`, { headers: { authorization: `Bearer ${t}` } });
  const ctx = await api.resolveToken(bearer(tokens.access_token), "coursework.read");
  assert.equal(ctx.studentId, w.alex);

  const narrow = await oauth.exchangeToken(new URLSearchParams({ grant_type: "authorization_code", code: await oauth.issueCode({ ...req, scope: "coursework.read" }, w.bea), redirect_uri: redirect, client_id: "kyu-test", code_verifier: verifier }));
  await assert.rejects(api.resolveToken(bearer(narrow.access_token), "submissions.write"), (e) => e.code === "INSUFFICIENT_SCOPE");

  const rotated = await oauth.exchangeToken(new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: "kyu-test" }));
  assert.ok(rotated.access_token);
  assert.equal((await oauth.exchangeToken(new URLSearchParams({ grant_type: "refresh_token", refresh_token: tokens.refresh_token, client_id: "kyu-test" }))).error, "invalid_grant");

  await oauth.revoke(new URLSearchParams({ token: rotated.refresh_token, client_id: "kyu-test" }));
  for (const t of [tokens.access_token, rotated.access_token]) {
    await assert.rejects(api.resolveToken(bearer(t), "coursework.read"), (e) => e.code === "INVALID_TOKEN");
  }
  await assert.rejects(api.resolveToken(bearer("garbage"), "coursework.read"), (e) => e.code === "INVALID_TOKEN");
});

test("UI writes from the browser's own host pass the same-origin check; other origins do not", () => {
  // Next dev reports req.url as localhost even when the browser used 127.0.0.1.
  const req = new Request("http://localhost:3555/api/v1/teacher/assignments/x", { headers: { host: "127.0.0.1:3555" } });
  assert.equal(api.sameHost("http://127.0.0.1:3555", req), true);
  assert.equal(api.sameHost("http://evil.test", req), false);
  assert.equal(api.sameHost("not a url", req), false);
});
