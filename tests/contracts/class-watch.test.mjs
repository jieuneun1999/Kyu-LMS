import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { ClassWatcher, CLASS_WATCH_TICK_MS, MAX_CLASSES_PER_TICK, MIN_ACCOUNT_GAP_MS } from "../../src/server/sync/class-watch.ts";
import { checkClassroomCourse } from "../../src/server/integrations/google-classroom/class-check.ts";
import { classWatchStore } from "../../src/server/sync/class-watch-store.ts";
import { readCurrentGrant } from "../../src/server/integrations/google-classroom/connection.ts";

const COURSEWORK = "https://www.googleapis.com/auth/classroom.coursework.me.readonly";
const TEACHER_WORK = "https://www.googleapis.com/auth/classroom.coursework.students.readonly";
const MATERIALS = "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly";
const ANNOUNCEMENTS = "https://www.googleapis.com/auth/classroom.announcements.readonly";
const ALL = [COURSEWORK, MATERIALS, ANNOUNCEMENTS];

const account = (courseId, over = {}) => ({ accountId: randomUUID(), userId: randomUUID(), courseId, teacher: false, scopes: ALL, ...over });

/** A watcher whose clock, class list and Google answers the test controls. */
function harness(watched, answer = () => ({ feeds: { work: "a" } })) {
  const h = { clock: 1_000_000, watched, answer, checks: [], due: [], logs: [], active: 0, peak: 0 };
  h.watcher = new ClassWatcher({
    now: () => h.clock,
    log: (entry) => h.logs.push(entry),
    listWatched: async () => (typeof h.watched === "function" ? h.watched() : h.watched),
    check: async (a) => {
      h.active += 1;
      h.peak = Math.max(h.peak, h.active);
      await new Promise((resolve) => setImmediate(resolve));
      h.active -= 1;
      h.checks.push(a);
      return h.answer(a);
    },
    markDue: async (ids, before, now) => { h.due.push({ ids: [...ids].sort(), before, now }); },
  });
  h.tick = async (advance = CLASS_WATCH_TICK_MS) => { h.clock += advance; return h.watcher.tick(); };
  return h;
}

test("one account checks each watched class, and nothing syncs until a post changes", async () => {
  const a = account("11"), b = account("11"), c = account("22");
  const h = harness([a, b, c]);
  for (let i = 0; i < 5; i++) await h.tick();
  assert.equal(h.checks.length, 10, "two classes, five ticks");
  assert.equal(new Set(h.checks.filter((x) => x.courseId === "11").map((x) => x.accountId)).size, 1, "the same account keeps checking a class");
  assert.deepEqual(h.due, []);
});

test("a new post makes only people watching that class due, and stops asking after a minute", async () => {
  const a = account("11"), b = account("11"), other = account("22");
  let version = "old";
  const h = harness([a, b, other], (x) => ({ feeds: { work: x.courseId === "11" ? version : "same" } }));
  await h.tick();
  version = "new";
  await h.tick();
  assert.equal(h.due.length, 1);
  assert.deepEqual(h.due[0].ids, [a.accountId, b.accountId].sort());
  for (let i = 0; i < 10; i++) await h.tick();
  // A sync that was already running can overwrite the due time, so it asks again. The store skips accounts that have synced since.
  assert.ok(h.due.length >= 2 && h.due.length <= 5, `asked ${h.due.length} times`);
  assert.ok(h.due.every((d) => !d.ids.includes(other.accountId)));
  const total = h.due.length;
  for (let i = 0; i < 10; i++) await h.tick();
  assert.equal(h.due.length, total, "one change never becomes a loop");
});

test("an account is never asked to sync again within the minimum gap", async () => {
  let version = 0;
  const h = harness([account("11")], () => ({ feeds: { work: String(version++) } }));
  for (let i = 0; i < 8; i++) await h.tick();
  assert.ok(h.due.length >= 7, "every edit was noticed");
  for (const { before, now } of h.due) assert.ok(now - before >= MIN_ACCOUNT_GAP_MS, "only accounts whose last sync began before the gap are due");
});

test("a new checker, a restart or a feed that becomes readable sets a baseline instead of starting a sync", async () => {
  const student = account("11"), teacher = account("11", { teacher: true, scopes: [...ALL, TEACHER_WORK] });
  const h = harness([student], (x) => ({ feeds: x.teacher ? { work: "teacher view" } : { work: "student view" } }));
  await h.tick();
  h.watched = [teacher];
  await h.tick();
  assert.deepEqual(h.due, [], "two people can see different posts");
  h.answer = () => ({ feeds: { work: "teacher view", materials: "first look" } });
  await h.tick();
  assert.deepEqual(h.due, []);
  h.answer = () => ({ feeds: { work: "teacher view" } });
  await h.tick();
  assert.deepEqual(h.due, [], "a feed that could not be read is not a change");
});

test("a rate limit stops all checks, honors Google's wait time and backs off further each time", async () => {
  const h = harness(["1", "2", "3", "4", "5", "6"].map((id) => account(id)), () => ({ feeds: {}, problem: "rate_limited", retryAfterMs: 90_000 }));
  await h.tick();
  const first = h.checks.length;
  assert.ok(first <= 3, `in-flight checks only, got ${first}`);
  for (let i = 0; i < 5; i++) assert.equal((await h.tick()).paused, true);
  assert.equal(h.checks.length, first);
  await h.tick(30_000);
  const second = h.checks.length;
  assert.ok(second > first, "tries again after the wait");
  let quiet = 0;
  while (h.checks.length === second) { await h.tick(); quiet += CLASS_WATCH_TICK_MS; assert.ok(quiet <= 20 * 60_000, "never longer than about 15 minutes"); }
  assert.ok(quiet > 90_000, "the second pause is longer");
  assert.deepEqual(h.due, []);
});

test("repeated errors pause the check, and it recovers without starting a sync", async () => {
  const h = harness([account("1"), account("2"), account("3")], () => ({ feeds: {}, problem: "error" }));
  await h.tick();
  const n = h.checks.length;
  assert.equal((await h.tick()).paused, true);
  assert.equal(h.checks.length, n);
  h.answer = () => ({ feeds: { work: "ok" } });
  for (let i = 0; i < 8; i++) await h.tick();
  assert.ok(h.checks.length > n);
  assert.deepEqual(h.due, []);
});

test("an account that cannot check a class is replaced by someone else watching it", async () => {
  const broken = account("11", { teacher: true, scopes: [...ALL, TEACHER_WORK] }), ok = account("11");
  const h = harness([broken, ok], (x) => (x.accountId === broken.accountId ? { feeds: {}, problem: "denied" } : { feeds: { work: "a" } }));
  for (let i = 0; i < 4; i++) await h.tick();
  assert.equal(h.checks.filter((x) => x.accountId === broken.accountId).length, 1);
  assert.equal(h.checks.filter((x) => x.accountId === ok.accountId).length, 3);
});

test("many classes stay within the request limit, take turns, and never run more than three checks at once", async () => {
  const h = harness(Array.from({ length: 50 }, (_, i) => account(String(1000 + i))));
  await h.tick();
  assert.equal(h.checks.length, MAX_CLASSES_PER_TICK);
  // Three reads per class, four ticks a minute: well under Google's 3,000 a minute for the project.
  assert.ok(MAX_CLASSES_PER_TICK * 3 * (60_000 / CLASS_WATCH_TICK_MS) <= 240);
  await h.tick();
  await h.tick();
  assert.equal(new Set(h.checks.map((x) => x.courseId)).size, 50, "every class gets a turn");
  assert.ok(h.peak <= 3, `peak ${h.peak}`);
});

test("with nobody watching there are no Google requests, and a database error is contained", async () => {
  const h = harness([]);
  for (let i = 0; i < 4; i++) await h.tick();
  assert.equal(h.checks.length, 0);
  h.watched = () => { throw new Error("database down with secret-token"); };
  const result = await h.tick();
  assert.equal(result.failed, true);
  assert.ok(!JSON.stringify(h.logs).includes("secret-token"));
});

test("logs never name people, classes or accounts", async () => {
  const a = account("9876543210");
  let v = 0;
  const h = harness([a], () => ({ feeds: { work: String(v++) } }));
  await h.tick();
  await h.tick();
  const text = JSON.stringify(h.logs);
  assert.ok(h.logs.some((l) => l.event === "class_watch_changed"));
  for (const secret of [a.accountId, a.userId, a.courseId]) assert.ok(!text.includes(secret));
});

test("the Classroom check makes three small read-only requests and reads only IDs and update times", async () => {
  const seen = [];
  const respond = async (url, init) => {
    seen.push({ url: new URL(url), init });
    return Response.json({ [/courseWorkMaterials/.test(url) ? "courseWorkMaterial" : /announcements/.test(url) ? "announcements" : "courseWork"]: [{ id: "1", updateTime: "2026-12-01T00:00:00Z" }] });
  };
  const result = await checkClassroomCourse({ courseId: "11", teacher: false, scopes: ALL, accessToken: "token" }, { transport: respond });
  assert.deepEqual(Object.keys(result.feeds).sort(), ["announcements", "materials", "work"]);
  assert.equal(result.problem, undefined);
  assert.equal(seen.length, 3);
  for (const { url, init } of seen) {
    assert.equal(url.origin, "https://classroom.googleapis.com");
    assert.equal(init.method, "GET");
    assert.equal(init.redirect, "error");
    assert.ok(Number(url.searchParams.get("pageSize")) <= 10);
    assert.equal(url.searchParams.get("orderBy"), "updateTime desc");
    assert.match(url.searchParams.get("fields"), /^\w+\(id,updateTime\)$/);
  }
  const again = await checkClassroomCourse({ courseId: "11", teacher: false, scopes: ALL, accessToken: "token" }, { transport: respond });
  assert.deepEqual(again.feeds, result.feeds, "the same posts give the same answer");
});

test("new, edited and removed posts each change the answer, and only permitted feeds are read", async () => {
  const posts = { value: [{ id: "2", updateTime: "t2" }, { id: "1", updateTime: "t1" }] };
  const run = async (scopes = [COURSEWORK], teacher = false) => {
    const urls = [];
    const r = await checkClassroomCourse({ courseId: "11", teacher, scopes, accessToken: "x" }, { transport: async (u) => { urls.push(String(u)); return Response.json({ courseWork: posts.value }); } });
    return { feeds: r.feeds, urls };
  };
  const base = (await run()).feeds.work;
  posts.value = [{ id: "3", updateTime: "t3" }, ...posts.value];
  const added = (await run()).feeds.work;
  posts.value = [{ id: "3", updateTime: "t4" }, ...posts.value.slice(1)];
  const edited = (await run()).feeds.work;
  posts.value = posts.value.slice(1);
  const removed = (await run()).feeds.work;
  assert.equal(new Set([base, added, edited]).size, 3);
  assert.notEqual(edited, removed);
  assert.equal((await run()).urls.length, 1, "materials and announcements need their own permission");
  assert.equal((await run([MATERIALS], true)).urls.filter((u) => /\/courseWork\?/.test(u)).length, 0, "a teacher needs the teacher coursework permission");
});

test("Google errors are reported without retrying or ending anyone's sign-in", async () => {
  const run = async (status, headers = {}) => {
    let calls = 0;
    const r = await checkClassroomCourse({ courseId: "11", teacher: false, scopes: ALL, accessToken: "x" }, { transport: async () => { calls += 1; return new Response("{}", { status, headers }); } });
    return { ...r, calls };
  };
  assert.deepEqual(await run(429, { "retry-after": "40" }), { feeds: {}, problem: "rate_limited", retryAfterMs: 40_000, calls: 3 });
  for (const status of [401, 403, 404]) assert.equal((await run(status)).problem, "denied");
  assert.equal((await run(503)).problem, "error");
  const thrown = await checkClassroomCourse({ courseId: "11", teacher: false, scopes: ALL, accessToken: "x" }, { transport: async () => { throw new Error("network"); } });
  assert.equal(thrown.problem, "error");
  const bad = await checkClassroomCourse({ courseId: "../../x", teacher: false, scopes: ALL, accessToken: "x" }, { transport: async () => assert.fail("must not be called") });
  assert.equal(bad.problem, "denied");
});

test("the check uses a saved access token only while it is fresh, and never refreshes or expires it", async () => {
  const expiries = { soon: Date.now() + 20_000, later: Date.now() + 10 * 60_000 };
  for (const [name, usable] of [["soon", false], ["later", true]]) {
    let reads = 0;
    // Reading and decrypting are all it is given, so it has no way to refresh, lock or expire the connection.
    const grant = await readCurrentGrant({
      read: async () => { reads += 1; return { sub: "s", account_id: "a", version: "v", ciphertext: "c", status: "read_only" }; },
      decrypt: () => ({ accessToken: "fresh", refreshToken: "refresh", expiresAt: expiries[name], scopes: ["openid", "https://www.googleapis.com/auth/classroom.courses.readonly", ...ALL] }),
    }, randomUUID());
    assert.equal(grant?.accessToken ?? null, usable ? "fresh" : null);
    assert.equal(reads, 1);
  }
  for (const row of [null, { sub: "s", account_id: "a", ciphertext: "c", status: "expired" }, { sub: "s", account_id: "a", ciphertext: null, status: "read_only" }]) {
    assert.equal(await readCurrentGrant({ read: async () => row, decrypt: () => assert.fail("must not be read") }, randomUUID()), null);
  }
});

test("the store watches only open, healthy connections and makes due only accounts that have not synced since", async (t) => {
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY };
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://db.example.com", SUPABASE_SECRET_KEY: "service" });
  t.after(() => {
    for (const [name, value] of [["NEXT_PUBLIC_SUPABASE_URL", saved.url], ["SUPABASE_SECRET_KEY", saved.key]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  const user = randomUUID(), id = randomUUID(), calls = [];
  t.mock.method(globalThis, "fetch", async (url, init = {}) => {
    const u = new URL(url);
    calls.push({ u, init });
    if (u.pathname.endsWith("/profiles")) return Response.json([{ user_id: user }]);
    if (u.pathname.endsWith("/connected_accounts") && init.method !== "PATCH") return Response.json([{ id, user_id: user, scopes: ALL }]);
    if (u.pathname.endsWith("/courses")) return Response.json([{ external_course_id: "11", connected_account_id: id, classroom_role: "teacher" }, { external_course_id: "22", connected_account_id: id, classroom_role: "student" }]);
    return new Response(null, { status: 204 });
  });
  const now = Date.UTC(2026, 11, 1, 4, 0, 0);
  assert.deepEqual(await classWatchStore({ only: ["11"] }).listWatched(now), [{ accountId: id, userId: user, courseId: "11", teacher: true, scopes: ALL }]);
  const [profiles, accounts, courses] = calls.map((c) => c.u.searchParams);
  assert.equal(profiles.get("last_seen_at"), `gt.${new Date(now - 150_000).toISOString()}`);
  assert.equal(accounts.get("provider"), "eq.google_classroom");
  assert.equal(accounts.get("connection_status"), "in.(connected,read_only)");
  assert.equal(accounts.get("consecutive_failures"), "eq.0");
  assert.equal(accounts.get("next_sync_at"), "not.is.null");
  assert.equal(courses.get("stale"), "is.false");
  assert.equal((await classWatchStore().listWatched(now)).length, 2, "without a list, every open class is watched");

  calls.length = 0;
  const before = now - 20_000;
  await classWatchStore().markDue([id], before, now);
  const { u, init } = calls[0];
  assert.equal(init.method, "PATCH");
  assert.deepEqual(JSON.parse(init.body), { next_sync_at: new Date(now).toISOString() });
  assert.equal(u.searchParams.get("id"), `in.(${id})`);
  // Waiting accounts only. Accounts already due, backing off or expired are left alone.
  assert.equal(u.searchParams.get("next_sync_at"), `gt.${new Date(now).toISOString()}`);
  assert.equal(u.searchParams.get("consecutive_failures"), "eq.0");
  assert.equal(u.searchParams.get("or"), `(last_attempt_at.is.null,last_attempt_at.lt.${new Date(before).toISOString()})`);

  t.mock.method(globalThis, "fetch", async () => new Response("no", { status: 500 }));
  await assert.rejects(classWatchStore().listWatched(now), /CLASS_WATCH_LIST_UNAVAILABLE/);
});
