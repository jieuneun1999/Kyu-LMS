import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { PGlite } from "@electric-sql/pglite";

test("Classroom registry replaces complete snapshots and fails closed on stale or ambiguous access", async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema kyu_private;
      create table auth.users (id uuid primary key);
      create table connected_accounts (id uuid primary key, user_id uuid, provider text, connection_status text, provider_user_id text);
      create table courses (id uuid primary key, user_id uuid, connected_account_id uuid,
        provider text, external_course_id text, classroom_role text, course_state text, stale boolean, provider_metadata jsonb);`);
    const [teacher, second, student, account, otherAccount, course, otherCourse] = Array.from({ length: 7 }, randomUUID);
    await db.query("insert into auth.users values ($1),($2),($3)", [teacher, second, student]);
    await db.query("insert into connected_accounts values ($1,$2,'google_classroom','connected','teacher-a'),($3,$4,'google_classroom','read_only','teacher-b')",
      [account, teacher, otherAccount, second]);
    await db.query("insert into courses values ($1,$2,$3,'google_classroom','native-a','teacher','ACTIVE',false,jsonb_build_object('ownerId','teacher-a')),($4,$5,$6,'google_classroom','native-b','teacher','ACTIVE',false,jsonb_build_object('ownerId','teacher-b'))",
      [course, teacher, account, otherCourse, second, otherAccount]);
    await db.exec(await readFile(new URL("../../supabase/migrations/20261129100000_classroom_enrollment.sql", import.meta.url), "utf8"));

    const call = async (action, user, args = {}) => (await db.query("select public.kyu_classroom_enrollment($1,$2,$3) result",
      [action, user, JSON.stringify(args)])).rows[0].result;
    const digest = "a".repeat(64);
    const rotated = "b".repeat(64);
    const resolve = (value = digest) => call("resolve", student, { digest: value, keyVersion: "test" });
    async function replace(user, accountId, generation, courseId, value) {
      return call("replace", user, { accountId, generation, keyVersion: "test", mappings: [{ courseId, digest: value }] });
    }
    await db.exec("set role service_role");
    assert.equal(await resolve(), null);
    assert.equal(await call("enable", student, { accountId: account }), null);
    const a = await call("enable", teacher, { accountId: account });
    const b = await call("enable", second, { accountId: otherAccount });
    assert.equal(await replace(teacher, account, a.generation, "native-a", digest), true);
    assert.equal((await resolve()).courseId, "native-a");
    assert.equal(await replace(second, otherAccount, b.generation, "native-b", digest), true);
    assert.equal(await resolve(), null);
    assert.equal(await replace(second, otherAccount, b.generation, "native-b", rotated), true);
    assert.equal((await resolve()).courseId, "native-a");
    assert.equal((await resolve(rotated)).courseId, "native-b");

    await call("disable", teacher, { accountId: account });
    const fresh = await call("enable", teacher, { accountId: account });
    assert.notEqual(fresh.generation, a.generation);
    assert.equal(await replace(teacher, account, a.generation, "native-a", digest), null);
    assert.equal(await resolve(), null);
    assert.equal(await replace(teacher, account, fresh.generation, "native-a", digest), true);
    await db.exec("reset role; update courses set stale = true where external_course_id = 'native-a'; set role service_role");
    assert.equal(await resolve(), null);
    await db.exec("reset role; update connected_accounts set connection_status = 'expired' where id = '" + otherAccount + "'; set role service_role");
    assert.equal(await resolve(rotated), null);

    const first = await call("claim", student);
    assert.ok(first.lease);
    assert.deepEqual(await call("claim", student), { status: "busy" });
    await call("release", student, { lease: randomUUID() });
    assert.deepEqual(await call("claim", student), { status: "busy" });
    await call("release", student, { lease: first.lease });
    for (let i = 1; i < 8; i++) {
      const retry = await call("claim", student);
      assert.ok(retry.lease);
      await call("release", student, { lease: retry.lease });
    }
    assert.deepEqual(await call("claim", student), { status: "rate_limited" });
    const resumed = await call("resume", student);
    assert.ok(resumed.lease);
    await call("release", student, { lease: resumed.lease });
    assert.deepEqual(await call("claim", student), { status: "rate_limited" });
    await db.exec(await readFile(new URL("../../supabase/migrations/20261129120000_classroom_grade_leases.sql", import.meta.url), "utf8").then(sql => `reset role; ${sql}\nset role service_role;`));
    const claimGrade = async (lease) => (await db.query("select public.kyu_classroom_grade_lease($1,$2) lease",
      ["course-a:work-a:submission-a", lease ?? null])).rows[0].lease;
    const gradeLease = await claimGrade();
    assert.ok(gradeLease);
    assert.equal(await claimGrade(), null);
    await claimGrade(randomUUID());
    assert.equal(await claimGrade(), null);
    await claimGrade(gradeLease);
    assert.notEqual(await claimGrade(), gradeLease);
    await db.exec("reset role; set role authenticated");
    await assert.rejects(claimGrade(), /permission denied/);
    await assert.rejects(resolve(), /permission denied/);
    await assert.rejects(db.exec("select * from kyu_private.classroom_enrollment_codes"), /permission denied/);
  } finally {
    await db.close();
  }
});
