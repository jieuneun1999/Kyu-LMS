import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { snapshotFingerprint, syncConnectedAccount } from "../../src/server/sync/service.ts";

const snapshot = (over = {}) => ({
  courses: [{ externalId: "11", name: "Discrete Mathematics" }],
  items: [{ externalId: "1", title: "Quiz", submission: { state: "CREATED", observedAt: "2026-12-01T00:00:00Z" } }],
  ...over,
});

/** Runs scheduled syncs through the real service and counts page refreshes. */
function setup(t) {
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY };
  Object.assign(process.env, { NEXT_PUBLIC_SUPABASE_URL: "https://db.example.com", SUPABASE_SECRET_KEY: "service" });
  t.after(() => {
    for (const [name, value] of [["NEXT_PUBLIC_SUPABASE_URL", saved.url], ["SUPABASE_SECRET_KEY", saved.key]]) {
      if (value === undefined) delete process.env[name]; else process.env[name] = value;
    }
  });
  const h = { refreshes: 0 };
  t.mock.method(globalThis, "fetch", async (url) => {
    if (String(url).endsWith("/rpc/kyu_workspace_notify")) h.refreshes += 1;
    return new Response(null, { status: 204 });
  });
  const userId = randomUUID(), accountId = randomUUID();
  const supabase = { failClaim: async () => {}, scheduleAccountBackoff: async () => {}, lastSeenAt: async () => null };
  h.sync = (data, { scheduled = true, status = "succeeded", error } = {}) => syncConnectedAccount({
    userId, provider: "simulated_lms", supabase,
    ...(scheduled ? { trigger: "scheduled", claim: { accountId, runId: randomUUID(), leaseId: randomUUID() } } : { trigger: "manual" }),
    runners: { simulated_lms: async (_owner, options) => { if (error) throw error; options.onSnapshot?.(data); return { status }; } },
  });
  return h;
}

test("open pages refresh only when a scheduled sync finds something new", async (t) => {
  const h = setup(t);
  await h.sync(snapshot());
  assert.equal(h.refreshes, 1, "the first sync after a restart always refreshes");
  for (let i = 0; i < 30; i++) {
    const result = await h.sync(snapshot({ items: [{ externalId: "1", title: "Quiz", submission: { state: "CREATED", observedAt: `2026-12-01T00:${String(i).padStart(2, "0")}:30Z` } }] }));
    assert.equal(result.status, "succeeded");
    assert.equal(result.refreshed, false, "the log says the page was left alone");
  }
  assert.equal(h.refreshes, 1, "thirty quiet syncs cause no refreshes");
  await h.sync(snapshot({ items: [{ externalId: "1", title: "Quiz 2" }] }));
  assert.equal(h.refreshes, 2);
  await h.sync(snapshot({ items: [] }));
  assert.equal(h.refreshes, 3, "removed posts count");
});

test("a submission change refreshes the page, but the time Kyu last looked does not", () => {
  const base = snapshotFingerprint(snapshot());
  assert.equal(snapshotFingerprint(snapshot({ items: [{ externalId: "1", title: "Quiz", submission: { state: "CREATED", observedAt: "later" } }] })), base);
  assert.notEqual(snapshotFingerprint(snapshot({ items: [{ externalId: "1", title: "Quiz", submission: { state: "TURNED_IN", observedAt: "later" } }] })), base);
  assert.equal(snapshotFingerprint({ b: 1, a: 2 }), snapshotFingerprint({ a: 2, b: 1 }), "key order does not matter");
});

test("the first good sync after a failure refreshes the page, and Sync now always does", async (t) => {
  const h = setup(t);
  await h.sync(snapshot());
  await assert.rejects(h.sync(snapshot(), { error: new Error("provider down") }));
  await h.sync(snapshot());
  assert.equal(h.refreshes, 2, "the page must drop its out-of-date notice");
  await h.sync(snapshot());
  assert.equal(h.refreshes, 2);
  await h.sync(snapshot(), { scheduled: false });
  await h.sync(snapshot(), { scheduled: false });
  assert.equal(h.refreshes, 4);
  await h.sync(snapshot(), { status: "partial" });
  assert.equal(h.refreshes, 5, "complete and partial results look different");
});

test("a sync that reports no data still refreshes the page", async (t) => {
  const h = setup(t);
  const run = () => syncConnectedAccount({
    userId: randomUUID(), provider: "simulated_lms", trigger: "scheduled",
    claim: { accountId: randomUUID(), runId: randomUUID(), leaseId: randomUUID() },
    supabase: { failClaim: async () => {}, scheduleAccountBackoff: async () => {}, lastSeenAt: async () => null },
    runners: { simulated_lms: async () => ({ status: "succeeded" }) },
  });
  await run();
  await run();
  assert.equal(h.refreshes, 2);
});

test("automatic refreshes do not change buttons, status labels or the lecture page", async () => {
  const [hook, lecture, google, teams] = await Promise.all([
    readFile("src/hooks/use-classroom-submissions.ts", "utf8"),
    readFile("src/components/lectures/lecture-companion-view.tsx", "utf8"),
    readFile("src/components/molecules/google-connection-card.tsx", "utf8"),
    readFile("src/components/molecules/simulated-lms-connection-card.tsx", "utf8"),
  ]);
  assert.match(hook, /useVisibleRefresh\(refreshQuietly,/);
  assert.match(hook, /refreshQuietly = useCallback\(\(\) => \{ void load\(false\); \}/, "it loads without marking the list busy");
  assert.match(lecture, /taskStatus !== "idle" && state\.taskStatus !== "loading"/);
  for (const card of [google, teams]) {
    assert.match(card, /const firstSync = account\?\.syncState === "syncing" && !account\.syncedAt;/);
    assert.doesNotMatch(card, /: account\.syncState === "syncing" \?/, "a background sync never changes the label or color");
  }
});

test("loading saved data never starts a sync, and only the first load can show the loading screen", async () => {
  const [route, store, boundary] = await Promise.all([
    readFile("src/app/api/academic-data/route.ts", "utf8"),
    readFile("src/stores/academic-store.ts", "utf8"),
    readFile("src/components/auth/academic-data-boundary.tsx", "utf8"),
  ]);
  assert.doesNotMatch(route, /recordWorkspaceActivity|markAccountDue|markClassroomCourseDue|next_sync_at/);
  assert.match(store, /taskStatus==="idle" \|\| taskStatus==="loading" \? "loading" : "refreshing"/);
  assert.match(boundary, /const load=coalesce\(/);
  assert.match(boundary, /status==="idle" \|\| status==="loading"\) return <WorkspaceSkeleton/);
  assert.match(boundary, /setInterval\(\(\)=>\{if\(document\.visibilityState==="visible"\) refresh\(\);\},60_000\)/, "the 60-second backup refresh stays");
});
