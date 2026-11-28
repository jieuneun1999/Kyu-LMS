import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { db, rows, world } from "./helpers.mjs";

const oauth = await import("../src/server/oauth.ts");
const student = await import("../src/server/student.ts");
const nextUrl = await import("../src/server/next-url.ts");
const enrollRoute = await import("../src/app/api/v1/enrollments/route.ts");

const w = await world();
const redirect = "http://127.0.0.1:3444/api/connections/simulated-lms/callback";
const verifier = randomBytes(48).toString("base64url");
const challenge = createHash("sha256").update(verifier).digest("base64url");

async function tokenFor(studentId, scope) {
  const req = await oauth.validateAuthorize(new URLSearchParams({
    response_type: "code", client_id: "kyu-test", redirect_uri: redirect, scope, state: "s".repeat(40),
    code_challenge: challenge, code_challenge_method: "S256",
  }));
  assert.equal(req.scope, scope);
  const code = await oauth.issueCode(req, studentId);
  const tokens = await oauth.exchangeToken(new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: redirect, client_id: "kyu-test", code_verifier: verifier }));
  return tokens.access_token;
}

const enroll = (token, body) => enrollRoute.POST(new Request("http://cb/api/v1/enrollments", {
  method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(body),
}), { params: Promise.resolve({}) });

test("connect-flow detection only matches sanitized OAuth authorize paths", () => {
  assert.equal(nextUrl.isConnectFlow("/oauth/authorize?client_id=kyu&state=x"), true);
  assert.equal(nextUrl.isConnectFlow("/student"), false);
  assert.equal(nextUrl.isConnectFlow("//evil.test/oauth/authorize?x"), false);
  assert.equal(nextUrl.isConnectFlow(""), false);
});

test("joinClass enrolls once and reports a repeat join without a duplicate membership", async () => {
  const first = await student.joinClass(w.carlo, "NETAAA");
  assert.equal(first.course.code, "NET101");
  assert.equal(first.alreadyEnrolled, false);
  const again = await student.joinClass(w.carlo, "NETAAA");
  assert.equal(again.alreadyEnrolled, true);
  const memberships = await db.asService((tx) => db.many(tx, "select 1 from cb_enrollments where class_id = $1 and student_id = $2", [w.net, w.carlo]));
  assert.equal(memberships.length, 1);
  await assert.rejects(student.joinClass(w.carlo, "ZZZZZZ"), (e) => e.code === "NOT_FOUND");
  await assert.rejects(student.joinClass(w.carlo, "bad"), (e) => e.code === "VALIDATION_FAILED");
});

test("bearer enrollment needs enrollments.write and joins only the token's own student", async () => {
  const legacy = await tokenFor(w.bea, "coursework.read materials.read submissions.write");
  const denied = await enroll(legacy, { joinCode: "IMBBBB" });
  assert.equal(denied.status, 403);
  assert.equal((await denied.json()).error.code, "INSUFFICIENT_SCOPE");
  assert.equal((await rows(w.bea, "select class_id from cb_enrollments where class_id = $1", [w.im])).length, 0);

  const token = await tokenFor(w.bea, "coursework.read materials.read submissions.write enrollments.write");
  const joined = await enroll(token, { joinCode: "imbbbb", studentId: w.alex });
  assert.equal(joined.status, 201);
  const body = await joined.json();
  assert.equal(body.provider.mode, "simulation");
  assert.equal(body.course.code, "IM201");
  assert.equal(body.alreadyEnrolled, false);
  assert.equal((await rows(w.bea, "select class_id from cb_enrollments where class_id = $1", [w.im])).length, 1);
  assert.equal((await rows(w.alex, "select class_id from cb_enrollments where class_id = $1", [w.im])).length, 0, "studentId in the body is ignored");

  const repeat = await enroll(token, { joinCode: "IMBBBB" });
  assert.equal(repeat.status, 200);
  assert.equal((await repeat.json()).alreadyEnrolled, true);

  const invalid = await enroll(token, { joinCode: "ZZZZZZ" });
  assert.equal(invalid.status, 404);
  assert.equal((await enroll("x".repeat(40), { joinCode: "IMBBBB" })).status, 401);
});

test("class code guessing is throttled per student", async () => {
  const probe = await db.asService(async (tx) =>
    (await db.one(tx, "insert into cb_people (email, password_hash, role, display_name) values ('probe@cb.test', 'x', 'student', 'Probe') returning id")).id);
  for (let i = 0; i < 20; i++) await assert.rejects(student.joinClass(probe, "ZZZZZZ"), (e) => e.code === "NOT_FOUND");
  await assert.rejects(student.joinClass(probe, "NETAAA"), (e) => e.code === "RATE_LIMITED" && e.status === 429);
});
