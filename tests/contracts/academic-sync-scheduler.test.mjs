import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import {
  BASE_SYNC_INTERVAL_MS,
  classifySyncFailure,
  computeNextSyncDelayMs,
  ACTIVE_SYNC_INTERVAL_MS,
  IDLE_SYNC_INTERVAL_MS,
  markClassroomCourseDue,
  MAX_SYNC_BACKOFF_MS,
  parseRetryAfterHeader,
  recordWorkspaceActivity,
  successfulSyncDelayMs,
  syncConnectedAccount,
} from "../../src/server/sync/service.ts";
import { runDueAccountSyncBatch } from "../../src/server/sync/scheduler.ts";
import { CourseBridgeClient, SimulatedLmsRateLimitError } from "../../src/server/integrations/simulated-lms/client.ts";
import { SimulatedLmsError } from "../../src/server/integrations/simulated-lms/config.ts";
import { GoogleReadError } from "../../src/server/integrations/google-classroom/read.ts";
import { GoogleConnectionError } from "../../src/server/integrations/google-classroom/oauth.ts";
import { AcademicError } from "../../src/server/integrations/google-classroom/request.ts";

test("parseRetryAfterHeader parses integer seconds and HTTP-dates safely", () => {
  const now = Date.UTC(2026, 10, 28, 1, 0, 0);
  assert.equal(parseRetryAfterHeader("45", now), 45);
  assert.equal(parseRetryAfterHeader("0", now), null);
  assert.equal(parseRetryAfterHeader("-5", now), null);
  assert.equal(parseRetryAfterHeader("Sat, 28 Nov 2026 01:02:00 GMT", now), 120);
  assert.equal(parseRetryAfterHeader("Sat, 28 Nov 2026 00:59:00 GMT", now), null);
  assert.equal(parseRetryAfterHeader("not-a-date", now), null);
  assert.equal(parseRetryAfterHeader(null, now), null);
});

test("computeNextSyncDelayMs enforces 5m base, 6h exponential cap, Retry-After clamp, and bounded jitter", () => {
  assert.equal(computeNextSyncDelayMs(0, null, () => 0), BASE_SYNC_INTERVAL_MS);
  assert.equal(computeNextSyncDelayMs(1, null, () => 0), 2 * BASE_SYNC_INTERVAL_MS);
  assert.equal(computeNextSyncDelayMs(6, null, () => 0), 64 * BASE_SYNC_INTERVAL_MS);
  assert.equal(computeNextSyncDelayMs(12, null, () => 1), Math.min(MAX_SYNC_BACKOFF_MS, Math.round(64 * BASE_SYNC_INTERVAL_MS * 1.1)));

  // Retry-After is clamped to [15s, 3600s] with up to +10% jitter.
  assert.equal(computeNextSyncDelayMs(1, 3, () => 0), 15_000);
  assert.equal(computeNextSyncDelayMs(1, 120, () => 0), 120_000);
  assert.equal(computeNextSyncDelayMs(1, 120, () => 1), 132_000);
  assert.equal(computeNextSyncDelayMs(1, 99999, () => 0), 3_600_000);
});

test("classifySyncFailure classifies reconnect, rate-limit, busy, rejected, and transient errors", () => {
  assert.deepEqual(classifySyncFailure(new GoogleConnectionError("RECONNECT_REQUIRED")), {
    kind: "RECONNECT_REQUIRED",
    code: "RECONNECT_REQUIRED",
    expireConnection: true,
    preserveFreshness: true,
  });
  assert.deepEqual(classifySyncFailure(new GoogleReadError("RECONNECT_REQUIRED")), {
    kind: "RECONNECT_REQUIRED",
    code: "RECONNECT_REQUIRED",
    expireConnection: true,
    preserveFreshness: true,
  });
  assert.deepEqual(classifySyncFailure(new SimulatedLmsError("RECONNECT_REQUIRED")), {
    kind: "RECONNECT_REQUIRED",
    code: "RECONNECT_REQUIRED",
    expireConnection: true,
    preserveFreshness: true,
  });

  assert.deepEqual(classifySyncFailure(new SimulatedLmsRateLimitError(75)), {
    kind: "RATE_LIMITED",
    code: "RATE_LIMITED",
    retryAfterSeconds: 75,
    expireConnection: false,
    preserveFreshness: true,
  });
  assert.deepEqual(classifySyncFailure(new GoogleReadError("RATE_LIMITED")), {
    kind: "RATE_LIMITED",
    code: "RATE_LIMITED",
    expireConnection: false,
    preserveFreshness: true,
  });

  assert.deepEqual(classifySyncFailure(new AcademicError("SYNC_BUSY", "busy", 409)), {
    kind: "SYNC_BUSY",
    code: "SYNC_BUSY",
    expireConnection: false,
    preserveFreshness: true,
  });
  assert.deepEqual(classifySyncFailure(new SimulatedLmsError("PROVIDER_REJECTED", "busy", 409)), {
    kind: "SYNC_BUSY",
    code: "SYNC_BUSY",
    expireConnection: false,
    preserveFreshness: true,
  });

  assert.deepEqual(classifySyncFailure(new GoogleReadError("FORBIDDEN")), {
    kind: "REJECTED",
    code: "FORBIDDEN",
    expireConnection: false,
    preserveFreshness: true,
  });

  const abortErr = new DOMException("Timed out", "TimeoutError");
  assert.deepEqual(classifySyncFailure(abortErr), {
    kind: "TRANSIENT",
    code: "SYNC_TIMEOUT",
    expireConnection: false,
    preserveFreshness: true,
  });
});

test("CourseBridgeClient retries transient 429/503 on GET and surfaces Retry-After when exhausted", async () => {
  const pauses = [];
  let calls = 0;
  const clientOk = new CourseBridgeClient("http://127.0.0.1:3555", "tok", {
    pause: async (ms) => { pauses.push(ms); },
    transport: async () => {
      calls += 1;
      if (calls === 1) return new Response("{}", { status: 503 });
      if (calls === 2) return new Response("{}", { status: 429, headers: { "Retry-After": "1" } });
      return new Response(JSON.stringify({ provider: { mode: "simulation", style: "teams_style" }, courses: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  });
  const courses = await clientOk.courses();
  assert.deepEqual(courses, []);
  assert.equal(calls, 3);
  assert.deepEqual(pauses, [250, 1000]);

  let exhaustedCalls = 0;
  const client429 = new CourseBridgeClient("http://127.0.0.1:3555", "tok", {
    pause: async () => {},
    transport: async () => {
      exhaustedCalls += 1;
      return new Response("{}", { status: 429, headers: { "Retry-After": "45" } });
    },
  });
  await assert.rejects(
    client429.courses(),
    (err) => err instanceof SimulatedLmsRateLimitError && err.status === 429 && err.retryAfterSeconds === 45,
  );
  assert.equal(exhaustedCalls, 3);

  let authCalls = 0;
  const client401 = new CourseBridgeClient("http://127.0.0.1:3555", "tok", {
    pause: async () => {},
    transport: async () => {
      authCalls += 1;
      return new Response("{}", { status: 401 });
    },
  });
  await assert.rejects(
    client401.courses(),
    (err) => err instanceof SimulatedLmsError && err.code === "RECONNECT_REQUIRED",
  );
  assert.equal(authCalls, 1, "401 must not retry");
});

test("syncConnectedAccount cleans up claimed lease and sets backoff or expiry on runner failure", async () => {
  const claim = { accountId: randomUUID(), runId: randomUUID(), leaseId: randomUUID() };
  const calls = [];
  const supabase = {
    failClaim: async (args) => { calls.push(["failClaim", args]); },
    scheduleAccountBackoff: async (args) => { calls.push(["backoff", args]); },
  };

  await assert.rejects(
    syncConnectedAccount({
      userId: randomUUID(),
      provider: "google_classroom",
      trigger: "scheduled",
      claim,
      runners: {
        google_classroom: async () => {
          throw new GoogleConnectionError("RECONNECT_REQUIRED");
        },
      },
      supabase,
    }),
    (err) => err instanceof GoogleConnectionError && err.code === "RECONNECT_REQUIRED",
  );
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], "failClaim");
  assert.equal(calls[0][1].expireConnection, true);
  assert.equal(calls[0][1].nextSyncAt, null);

  calls.length = 0;
  await assert.rejects(
    syncConnectedAccount({
      userId: randomUUID(),
      provider: "simulated_lms",
      trigger: "scheduled",
      claim,
      runners: {
        simulated_lms: async () => {
          throw new SimulatedLmsRateLimitError(90);
        },
      },
      supabase,
    }),
    (err) => err instanceof SimulatedLmsRateLimitError,
  );
  assert.deepEqual(calls.map((c) => c[0]), ["failClaim", "backoff"]);
  assert.equal(calls[0][1].expireConnection, false);
  assert.equal(calls[0][1].preserveFreshness, true);
  assert.equal(calls[1][1].retryAfterSeconds, 90);

  calls.length = 0;
  await assert.rejects(
    syncConnectedAccount({
      userId: randomUUID(),
      provider: "google_classroom",
      trigger: "scheduled",
      claim,
      runners: {
        google_classroom: async () => {
          throw new AcademicError("SYNC_BUSY", "busy", 409);
        },
      },
      supabase,
    }),
    (err) => err instanceof AcademicError && err.code === "SYNC_BUSY",
  );
  assert.equal(calls.length, 0, "SYNC_BUSY must not fail or penalize backoff");
});

test("runDueAccountSyncBatch enforces 1 concurrent account, failure isolation, bounds, and sanitized logs", async () => {
  const queue = [
    { accountId: randomUUID(), userId: randomUUID(), provider: "google_classroom", runId: randomUUID(), leaseId: randomUUID() },
    { accountId: randomUUID(), userId: randomUUID(), provider: "simulated_lms", runId: randomUUID(), leaseId: randomUUID() },
    { accountId: randomUUID(), userId: randomUUID(), provider: "google_classroom", runId: randomUUID(), leaseId: randomUUID() },
    { accountId: randomUUID(), userId: randomUUID(), provider: "simulated_lms", runId: randomUUID(), leaseId: randomUUID() },
  ];
  let inFlight = 0;
  let maxConcurrent = 0;
  const logs = [];
  let clock = 1_000_000;

  const summary = await runDueAccountSyncBatch({
    workerId: "test-worker-1",
    maxAccounts: 10,
    maxWallMs: 60_000,
    perAccountTimeoutMs: 10_000,
    deps: {
      now: () => { clock += 50; return clock; },
      log: (entry) => logs.push(entry),
      claimDueAccount: async () => queue.shift() ?? null,
      syncAccount: async (claim) => {
        inFlight += 1;
        maxConcurrent = Math.max(maxConcurrent, inFlight);
        await new Promise((r) => setTimeout(r, 5));
        inFlight -= 1;
        if (claim.provider === "simulated_lms" && logs.length === 1) {
          throw new SimulatedLmsRateLimitError(30);
        }
        if (claim.provider === "google_classroom" && logs.length === 2) {
          throw new GoogleReadError("RECONNECT_REQUIRED");
        }
        return { status: claim.provider === "google_classroom" ? "succeeded" : "partial" };
      },
    },
  });

  assert.equal(maxConcurrent, 1, "VM worker must run at most 1 account concurrently");
  assert.equal(summary.claimed, 4);
  assert.equal(summary.succeeded, 1);
  assert.equal(summary.partial, 1);
  assert.equal(summary.rateLimited, 1);
  assert.equal(summary.reconnectRequired, 1);
  assert.equal(summary.failed, 0);
  assert.equal(summary.claimFailed, false);
  assert.equal(logs.length, 4);
  const serializedLogs = JSON.stringify(logs);
  assert.equal(/access_token|refresh_token|Bearer|eyJ/.test(serializedLogs), false);
});

test("runDueAccountSyncBatch stops on maxAccounts, duplicate account claim, and claim failure", async () => {
  const repeatedId = randomUUID();
  let claims = 0;
  const dupSummary = await runDueAccountSyncBatch({
    maxAccounts: 5,
    deps: {
      log: () => {},
      claimDueAccount: async () => {
        claims += 1;
        return { accountId: repeatedId, userId: randomUUID(), provider: "google_classroom", runId: randomUUID(), leaseId: randomUUID() };
      },
      syncAccount: async () => ({ status: "succeeded" }),
    },
  });
  assert.equal(dupSummary.claimed, 1);
  assert.equal(claims, 2, "duplicate claim in the same tick breaks cleanly");

  const failSummary = await runDueAccountSyncBatch({
    deps: {
      log: () => {},
      claimDueAccount: async () => { throw new Error("CLAIM_RPC_UNAVAILABLE"); },
      syncAccount: async () => ({ status: "succeeded" }),
    },
  });
  assert.equal(failSummary.claimFailed, true);
  assert.equal(failSummary.claimed, 0);
});

test("academic sync worker and systemd units stay decoupled from embeddings and pilot allowlists", async () => {
  const [serviceTs, schedulerTs, workerMjs, syncService, syncTimer, knowledgeService] = await Promise.all([
    readFile(new URL("../../src/server/sync/service.ts", import.meta.url), "utf8"),
    readFile(new URL("../../src/server/sync/scheduler.ts", import.meta.url), "utf8"),
    readFile(new URL("../../scripts/academic-sync-worker.mjs", import.meta.url), "utf8"),
    readFile(new URL("../../deploy/azure-staging/kyu-academic-sync.service", import.meta.url), "utf8"),
    readFile(new URL("../../deploy/azure-staging/kyu-academic-sync.timer", import.meta.url), "utf8"),
    readFile(new URL("../../deploy/azure-staging/kyu-knowledge-worker.service", import.meta.url), "utf8"),
  ]);

  for (const content of [serviceTs, schedulerTs, workerMjs]) {
    assert.equal(/nvidiaEmbedder|pdfjs-dist|KYU_AI_SYNTHETIC_OWNER_IDS|KYU_GOOGLE_PDF_OWNER_IDS/.test(content), false);
  }
  assert.match(syncService, /NODE_OPTIONS=--max-old-space-size=384/);
  assert.match(syncService, /MemoryMax=512M/);
  assert.match(syncService, /EnvironmentFile=\/etc\/kyu\/kyu\.env/);
  assert.equal(/approved-knowledge\.env/.test(syncService), false);
  assert.match(syncService, /academic-sync-worker\.mjs --once/);
  assert.match(syncTimer, /OnUnitInactiveSec=5min/);
  assert.match(syncTimer, /Unit=kyu-academic-sync\.service/);
  assert.equal(/--sync-first/.test(knowledgeService), false);
});

test("people using Kyu sync about every minute and quiet accounts every quarter hour", () => {
  const now = Date.parse("2026-11-28T08:00:00Z");
  const noJitter = () => 0;
  assert.equal(successfulSyncDelayMs("2026-11-28T07:50:00Z", now, noJitter), ACTIVE_SYNC_INTERVAL_MS);
  assert.equal(successfulSyncDelayMs("2026-11-28T05:00:00Z", now, noJitter), IDLE_SYNC_INTERVAL_MS);
  assert.equal(successfulSyncDelayMs(null, now, noJitter), IDLE_SYNC_INTERVAL_MS);
  assert.equal(successfulSyncDelayMs("not a date", now, noJitter), IDLE_SYNC_INTERVAL_MS);
  assert.equal(successfulSyncDelayMs("2026-11-28T07:50:00Z", now, () => 1), ACTIVE_SYNC_INTERVAL_MS * 1.1, "jitter stays within 10%");
});

test("a successful sync carries the next due time chosen from recent activity", async () => {
  const seen = [];
  const supabase = {
    failClaim: async () => {}, scheduleAccountBackoff: async () => {},
    lastSeenAt: async () => new Date(Date.now() - 60_000).toISOString(),
  };
  const before = Date.now();
  await syncConnectedAccount({
    userId: randomUUID(), provider: "google_classroom", trigger: "scheduled", supabase,
    runners: { google_classroom: async (_owner, options) => { seen.push(options.nextSyncAt); return { status: "succeeded" }; } },
  });
  const delay = Date.parse(seen[0]) - before;
  assert.ok(delay >= ACTIVE_SYNC_INTERVAL_MS - 1000 && delay <= ACTIVE_SYNC_INTERVAL_MS * 1.1 + 1000, `active delay ${delay}`);
});

async function withServiceFetch(run) {
  const saved = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.SUPABASE_SECRET_KEY, fetch: globalThis.fetch };
  process.env.NEXT_PUBLIC_SUPABASE_URL = "https://supabase.example.test";
  process.env.SUPABASE_SECRET_KEY = "test-service-secret";
  const requests = [];
  try {
    await run(requests, handler => {
      globalThis.fetch = async (url, init = {}) => {
        const parsed = new URL(String(url));
        requests.push({ method: init.method ?? "GET", path: parsed.pathname, query: Object.fromEntries(parsed.searchParams), body: init.body ? JSON.parse(init.body) : null });
        return handler(parsed, init);
      };
    });
  } finally {
    process.env.NEXT_PUBLIC_SUPABASE_URL = saved.url;
    process.env.SUPABASE_SECRET_KEY = saved.key;
    globalThis.fetch = saved.fetch;
  }
}

test("opening the workspace marks activity and pulls connections not synced in the last 20 seconds forward, never expired ones", async () => {
  await withServiceFetch(async (requests, stub) => {
    stub(() => new Response(null, { status: 204 }));
    const user = randomUUID();
    const now = Date.parse("2026-11-28T08:00:00Z");
    await recordWorkspaceActivity(user, now);
    const profile = requests.find(r => r.path === "/rest/v1/profiles");
    assert.equal(profile.method, "PATCH");
    assert.equal(profile.query.user_id, `eq.${user}`);
    assert.equal(profile.query.or, "(last_seen_at.is.null,last_seen_at.lt.2026-11-28T07:59:00.000Z)");
    const accounts = requests.find(r => r.path === "/rest/v1/connected_accounts");
    assert.deepEqual(accounts.query, {
      user_id: `eq.${user}`, connection_status: "in.(connected,read_only)", next_sync_at: "gt.2026-11-28T08:00:00.000Z",
      or: "(last_sync_at.is.null,last_sync_at.lt.2026-11-28T07:59:40.000Z)",
    });
    assert.deepEqual(accounts.body, { next_sync_at: "2026-11-28T08:00:00.000Z" });
    requests.length = 0;
    await recordWorkspaceActivity("not-a-user", now);
    assert.equal(requests.length, 0);
  });
});

test("a Kyu-posted assignment makes enrolled students due now, not the teacher", async () => {
  await withServiceFetch(async (requests, stub) => {
    const teacher = randomUUID();
    const [a, b] = [randomUUID(), randomUUID()];
    stub(url => url.pathname === "/rest/v1/courses"
      ? Response.json([{ connected_account_id: a }, { connected_account_id: b }, { connected_account_id: a }])
      : new Response(null, { status: 204 }));
    await markClassroomCourseDue("893820325898", teacher);
    const [read, patch] = requests;
    assert.equal(read.query.external_course_id, "eq.893820325898");
    assert.equal(read.query.user_id, `neq.${teacher}`);
    assert.equal(patch.method, "PATCH");
    assert.equal(patch.query.id, `in.(${a},${b})`);
    assert.equal(patch.query.next_sync_at, "not.is.null");
    requests.length = 0;
    await markClassroomCourseDue("not-a-course", teacher);
    assert.equal(requests.length, 0);
  });
});
