import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { db, rows, world } from "./helpers.mjs";

const auth = await import("../src/server/auth.ts");
const student = await import("../src/server/student.ts");
const nextUrl = await import("../src/server/next-url.ts");
const registerRoute = await import("../src/app/api/auth/register/route.ts");

const w = await world();

test("sanitizeNext and withNext preserve OAuth returnTo paths and block open redirects", () => {
  const oauthPath = "/oauth/authorize?client_id=kyu-local&state=abc123";
  assert.equal(nextUrl.sanitizeNext(oauthPath), oauthPath);
  assert.equal(nextUrl.withNext("/register", oauthPath), `/register?next=${encodeURIComponent(oauthPath)}`);
  assert.equal(nextUrl.withNext("/login", oauthPath), `/login?next=${encodeURIComponent(oauthPath)}`);

  for (const bad of ["https://evil.example/oauth", "//evil.example/a", "/\\evil.example", "javascript:alert(1)", "", null, undefined]) {
    assert.equal(nextUrl.sanitizeNext(bad), "");
  }
});

test("POST /api/auth/register rejects non-student roles, cross-site requests, and malformed bodies", async () => {
  const crossSite = await registerRoute.POST(
    new Request("http://127.0.0.1:3555/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", "sec-fetch-site": "cross-site", Host: "127.0.0.1:3555" },
      body: JSON.stringify({ displayName: "Eve", email: "eve@cb.test", password: "password123" }),
    }),
  );
  assert.equal(crossSite.status, 403);

  const badOrigin = await registerRoute.POST(
    new Request("http://127.0.0.1:3555/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://evil.test", Host: "127.0.0.1:3555" },
      body: JSON.stringify({ displayName: "Eve", email: "eve@cb.test", password: "password123" }),
    }),
  );
  assert.equal(badOrigin.status, 403);

  const teacherAttempt = await registerRoute.POST(
    new Request("http://127.0.0.1:3555/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:3555", Host: "127.0.0.1:3555" },
      body: JSON.stringify({ displayName: "Fake Teacher", email: "faketeacher@cb.test", password: "password123", role: "teacher" }),
    }),
  );
  assert.equal(teacherAttempt.status, 403);
  assert.equal((await teacherAttempt.json()).error.code, "FORBIDDEN");

  const badJson = await registerRoute.POST(
    new Request("http://127.0.0.1:3555/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "http://127.0.0.1:3555", Host: "127.0.0.1:3555" },
      body: "not-json",
    }),
  );
  assert.equal(badJson.status, 400);
});

test("registerStudent creates a student-only account, handles duplicate emails, and rolls back on invalid joinCode", async () => {
  await assert.rejects(
    auth.registerStudent({
      displayName: "Bad Code Student",
      email: "badcode@cb.test",
      password: "password123",
      joinCode: "ZZZZZZ",
      rateKey: "10.0.0.1",
    }),
    (err) => err.code === "INVALID_JOIN_CODE" && err.status === 404,
  );
  const rolledBack = await db.asService((tx) => db.one(tx, "select id from cb_people where email = 'badcode@cb.test'"));
  assert.equal(rolledBack, null, "invalid joinCode rolls back cb_people insert cleanly");

  const created = await auth.registerStudent({
    displayName: "Fresh Student",
    email: "Fresh.Student@CB.Test",
    password: "password1234",
    joinCode: "NETAAA",
    rateKey: "10.0.0.1",
  });
  assert.equal(created.person.role, "student");
  assert.equal(created.person.email, "fresh.student@cb.test");
  assert.equal(created.enrolledCourseCount, 1);

  const authed = await auth.authenticate("fresh.student@cb.test", "password1234");
  assert.equal(authed?.id, created.person.id);
  assert.equal(authed?.role, "student");
  assert.deepEqual((await student.listCourses(created.person.id)).map((c) => c.code), ["NET101"]);

  await assert.rejects(
    auth.registerStudent({
      displayName: "Dup",
      email: "fresh.student@cb.test",
      password: "password1234",
      rateKey: "10.0.0.2",
    }),
    (err) => err.code === "EMAIL_TAKEN" && err.status === 409,
  );
});

test("registerStudent enforces DB-backed rate limits per email and IP", async () => {
  for (let i = 0; i < 5; i++) {
    await assert.rejects(
      auth.registerStudent({
        displayName: "Rate Probe",
        email: "ratelimit@cb.test",
        password: "password1234",
        joinCode: "ZZZZZZ",
        rateKey: `10.0.1.${i}`,
      }),
      (err) => err.code === "INVALID_JOIN_CODE",
    );
  }
  await assert.rejects(
    auth.registerStudent({
      displayName: "Rate Probe",
      email: "ratelimit@cb.test",
      password: "password1234",
      rateKey: "10.0.1.99",
    }),
    (err) => err.code === "RATE_LIMITED" && err.status === 429,
  );
});

test("fresh student submissions remain strictly isolated from existing demo students (briautomates & jieunwemix1313)", async () => {
  const { bri, jieun, fresh } = await db.asService(async (tx) => {
    const insertDemo = async (email, name) =>
      (await db.one(tx, "insert into cb_people (email, password_hash, role, display_name) values ($1, 'x', 'student', $2) returning id", [email, name])).id;
    const briId = await insertDemo("briautomates@gmail.com", "Bri Demo");
    const jieunId = await insertDemo("jieunwemix1313@gmail.com", "Jieun Demo");
    await tx.query("insert into cb_enrollments (class_id, student_id) values ($1, $2), ($1, $3) on conflict do nothing", [w.net, briId, jieunId]);
    return { bri: briId, jieun: jieunId, fresh: (await db.one(tx, "select id from cb_people where email = 'fresh.student@cb.test'")).id };
  });

  const makeFile = (label) => {
    const f = new FormData();
    f.set("assignmentId", w.published);
    f.set("file", new File([Buffer.from(`%PDF-1.4 ${label}`)], `${label}.pdf`, { type: "application/pdf" }));
    return f;
  };
  const briSub = await student.createSubmission(bri, "bri-idem-key-1234567890", makeFile("bri"));
  const freshSub = await student.createSubmission(fresh, "fresh-idem-key-1234567890", makeFile("fresh"));

  assert.deepEqual((await student.listSubmissions(bri)).map((s) => s.id), [briSub.body.submission.id]);
  assert.deepEqual((await student.listSubmissions(jieun)), []);
  assert.deepEqual((await student.listSubmissions(fresh)).map((s) => s.id), [freshSub.body.submission.id]);
  await assert.rejects(student.getSubmission(fresh, briSub.body.submission.id), { code: "NOT_FOUND" });
  await assert.rejects(student.getSubmission(bri, freshSub.body.submission.id), { code: "NOT_FOUND" });
  assert.equal((await rows(jieun, "select id from cb_submissions")).length, 0);
});

test("Supabase migration grants cb_runtime student-only insert on cb_people and isolates cb_auth_rate_limits", async () => {
  const pg = new PGlite();
  try {
    await pg.exec("create role anon nologin; create role authenticated nologin; create role cb_test_login noinherit;");
    await pg.transaction(async (tx) =>
      tx.exec(await readFile(new URL("../supabase/migrations/20261114090000_coursebridge.sql", import.meta.url), "utf8")),
    );
    await pg.transaction(async (tx) =>
      tx.exec(await readFile(new URL("../supabase/migrations/20261128120000_student_self_registration.sql", import.meta.url), "utf8")),
    );
    await pg.exec("grant cb_app, cb_runtime to cb_test_login;");

    await pg.transaction(async (tx) => {
      await tx.exec("set local session authorization cb_test_login; set local role cb_runtime;");
      const { rows: created } = await tx.query(
        "insert into coursebridge.cb_people (email, password_hash, role, display_name) values ('new@cb.test', 'scrypt$a$b', 'student', 'New') returning role",
      );
      assert.equal(created[0].role, "student");
      await tx.query("insert into coursebridge.cb_auth_rate_limits (key, attempts) values ('reg:ip:test', 1)");
    });

    await assert.rejects(
      pg.transaction(async (tx) => {
        await tx.exec("set local session authorization cb_test_login; set local role cb_runtime;");
        await tx.query("insert into coursebridge.cb_people (email, password_hash, role, display_name) values ('bad@cb.test', 'scrypt$a$b', 'teacher', 'Bad')");
      }),
      /row-level security/,
    );

    const deniedApp = async (sql) =>
      assert.rejects(
        pg.transaction(async (tx) => {
          await tx.exec("set local session authorization cb_test_login; set local role cb_app;");
          await tx.query(sql);
        }),
        /permission denied/,
      );
    await deniedApp("select * from coursebridge.cb_auth_rate_limits");
    await deniedApp("insert into coursebridge.cb_people (email, password_hash, role, display_name) values ('app@cb.test', 'x', 'student', 'App')");
  } finally {
    await pg.close();
  }
});
