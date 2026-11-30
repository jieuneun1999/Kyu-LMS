import "server-only";
import { createHash } from "node:crypto";
import { isUuid } from "@/features/personal-tasks/contract";

export type SyncProvider = "google_classroom" | "simulated_lms";
export type SyncTrigger = "oauth_callback" | "manual" | "scheduled";
export type SyncClaim = { accountId: string; runId: string; leaseId: string };
export type SyncOptions = {
  trigger?: SyncTrigger;
  claim?: SyncClaim;
  signal?: AbortSignal;
  /** When the scheduler should sync this account again after a successful run. */
  nextSyncAt?: string;
  /** Called with what the provider returned, once it has been saved. */
  onSnapshot?: (snapshot: unknown) => void;
};
export type SyncFailureKind = "RECONNECT_REQUIRED" | "RATE_LIMITED" | "SYNC_BUSY" | "TRANSIENT" | "REJECTED";

export type ClassifiedSyncFailure = {
  kind: SyncFailureKind;
  code: string;
  retryAfterSeconds?: number;
  expireConnection: boolean;
  preserveFreshness: boolean;
};

export type ProviderSyncRunner = (ownerId: string, options?: SyncOptions) => Promise<Record<string, unknown>>;

export type SyncSupabaseAdapter = {
  failClaim: (params: {
    provider: SyncProvider;
    userId: string;
    accountId: string;
    runId: string;
    leaseId: string;
    code: string;
    nextSyncAt: string | null;
    expireConnection: boolean;
    preserveFreshness: boolean;
    signal?: AbortSignal;
  }) => Promise<void>;
  scheduleAccountBackoff: (params: {
    accountId: string;
    retryAfterSeconds?: number;
    signal?: AbortSignal;
  }) => Promise<void>;
  lastSeenAt?: (userId: string, signal?: AbortSignal) => Promise<string | null>;
};

export type SyncConnectedAccountParams = {
  userId: string;
  provider: SyncProvider;
  trigger?: SyncTrigger;
  claim?: SyncClaim;
  signal?: AbortSignal;
  runners?: Partial<Record<SyncProvider, ProviderSyncRunner>>;
  supabase?: SyncSupabaseAdapter;
};

export const BASE_SYNC_INTERVAL_MS = 5 * 60_000;
export const ACTIVE_SYNC_INTERVAL_MS = 60_000;
export const IDLE_SYNC_INTERVAL_MS = 15 * 60_000;
export const ACTIVE_WINDOW_MS = 2 * 60 * 60_000;
const ACTIVITY_THROTTLE_MS = 60_000;
/** An open Kyu tab re-syncs its accounts once their last sync is this old (the "watching" tier). */
export const WATCHING_SYNC_INTERVAL_MS = 60_000;

/** Next sync after a success: about a minute for people using Kyu now, a quarter hour for quiet accounts. */
export function successfulSyncDelayMs(lastSeenAt: string | null, nowMs = Date.now(), random: () => number = Math.random): number {
  const seen = lastSeenAt ? Date.parse(lastSeenAt) : Number.NaN;
  const active = Number.isFinite(seen) && nowMs - seen <= ACTIVE_WINDOW_MS;
  const baseMs = active ? ACTIVE_SYNC_INTERVAL_MS : IDLE_SYNC_INTERVAL_MS;
  const sample = random();
  return baseMs + Math.round(baseMs * 0.1 * (Number.isFinite(sample) ? Math.min(1, Math.max(0, sample)) : 0));
}
export const MAX_SYNC_BACKOFF_MS = 6 * 60 * 60_000;
export const MIN_RETRY_AFTER_SECONDS = 15;
export const MAX_RETRY_AFTER_SECONDS = 3600;
export const DEFAULT_LEASE_SECONDS = 180;

export function parseRetryAfterHeader(value: string | null | undefined, nowMs = Date.now()): number | null {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (/^\d+(?:\.\d+)?$/.test(trimmed)) {
    const seconds = Number(trimmed);
    return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : null;
  }
  const timestamp = Date.parse(trimmed);
  if (!Number.isFinite(timestamp)) return null;
  const deltaSeconds = Math.ceil((timestamp - nowMs) / 1000);
  return deltaSeconds > 0 ? deltaSeconds : null;
}

export function computeNextSyncDelayMs(
  consecutiveFailures: number,
  retryAfterSeconds?: number | null,
  random: () => number = Math.random,
): number {
  let baseMs: number;
  if (
    retryAfterSeconds !== undefined &&
    retryAfterSeconds !== null &&
    Number.isFinite(retryAfterSeconds) &&
    retryAfterSeconds > 0
  ) {
    const clampedSeconds = Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(MIN_RETRY_AFTER_SECONDS, retryAfterSeconds));
    baseMs = Math.round(clampedSeconds * 1000);
  } else {
    const failures = Math.max(0, Math.floor(Number.isFinite(consecutiveFailures) ? consecutiveFailures : 0));
    const exponent = Math.min(failures, 6);
    baseMs = Math.min(MAX_SYNC_BACKOFF_MS, BASE_SYNC_INTERVAL_MS * (2 ** exponent));
  }
  const sample = random();
  const clampedRandom = Number.isFinite(sample) ? Math.min(1, Math.max(0, sample)) : 0;
  const jitterMs = Math.round(baseMs * 0.1 * clampedRandom);
  return Math.min(MAX_SYNC_BACKOFF_MS, baseMs + jitterMs);
}

export function classifySyncFailure(error: unknown): ClassifiedSyncFailure {
  const errObj = typeof error === "object" && error !== null ? (error as Record<string, unknown>) : {};
  const name = typeof errObj.name === "string" ? errObj.name : "";
  const rawCode = typeof errObj.code === "string" && errObj.code.trim() ? errObj.code.trim() : "";
  const status = typeof errObj.status === "number" && Number.isFinite(errObj.status) ? errObj.status : undefined;
  const retryAfterRaw =
    typeof errObj.retryAfterSeconds === "number" && Number.isFinite(errObj.retryAfterSeconds) && errObj.retryAfterSeconds > 0
      ? errObj.retryAfterSeconds
      : undefined;

  if (
    rawCode === "SYNC_BUSY" ||
    (rawCode === "PROVIDER_REJECTED" && status === 409) ||
    (status === 409 && rawCode !== "RECONNECT_REQUIRED" && rawCode !== "WRONG_ACCOUNT")
  ) {
    return {
      kind: "SYNC_BUSY",
      code: "SYNC_BUSY",
      expireConnection: false,
      preserveFreshness: true,
    };
  }

  if (rawCode === "RECONNECT_REQUIRED" || status === 401) {
    return {
      kind: "RECONNECT_REQUIRED",
      code: "RECONNECT_REQUIRED",
      expireConnection: true,
      preserveFreshness: true,
    };
  }

  if (rawCode === "RATE_LIMITED" || status === 429) {
    return {
      kind: "RATE_LIMITED",
      code: "RATE_LIMITED",
      ...(retryAfterRaw !== undefined ? { retryAfterSeconds: retryAfterRaw } : {}),
      expireConnection: false,
      preserveFreshness: true,
    };
  }

  if (
    rawCode === "FORBIDDEN" ||
    rawCode === "NOT_FOUND" ||
    rawCode === "INVALID_PROVIDER_DATA" ||
    rawCode === "LIMIT_EXCEEDED" ||
    rawCode === "INVALID_INPUT" ||
    rawCode === "WRONG_ACCOUNT" ||
    rawCode === "PROVIDER_REJECTED" ||
    rawCode === "VERIFICATION_FAILED"
  ) {
    return {
      kind: "REJECTED",
      code: rawCode,
      expireConnection: false,
      preserveFreshness: true,
    };
  }

  if (name === "AbortError" || name === "TimeoutError") {
    return {
      kind: "TRANSIENT",
      code: "SYNC_TIMEOUT",
      expireConnection: false,
      preserveFreshness: true,
    };
  }

  return {
    kind: "TRANSIENT",
    code: rawCode || "PROVIDER_UNAVAILABLE",
    expireConnection: false,
    preserveFreshness: true,
  };
}

function supabaseServiceConfig(): { url: string; key: string } | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return { url, key };
}

function supabaseHeaders(key: string): Record<string, string> {
  return {
    apikey: key,
    "Content-Type": "application/json",
    ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
  };
}

function createDefaultSupabaseAdapter(): SyncSupabaseAdapter {
  return {
    async failClaim({
      provider,
      userId,
      accountId,
      runId,
      leaseId,
      code,
      nextSyncAt,
      expireConnection,
      preserveFreshness,
      signal,
    }) {
      const cfg = supabaseServiceConfig();
      if (!cfg) return;
      const rpc = provider === "google_classroom" ? "kyu_google_sync" : "kyu_simulated_lms_sync";
      const timeoutSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000);
      await fetch(new URL(`/rest/v1/rpc/${rpc}`, cfg.url), {
        method: "POST",
        headers: supabaseHeaders(cfg.key),
        body: JSON.stringify({
          p_action: "fail",
          p_user_id: userId,
          p_account_id: accountId,
          p_args: {
            runId,
            leaseId,
            code,
            expireConnection,
            preserveFreshness,
            ...(nextSyncAt ? { nextSyncAt } : {}),
          },
        }),
        cache: "no-store",
        redirect: "error",
        signal: timeoutSignal,
      }).catch(() => {});
    },
    async scheduleAccountBackoff({ accountId, retryAfterSeconds, signal }) {
      const cfg = supabaseServiceConfig();
      if (!cfg || !isUuid(accountId)) return;
      const timeoutSignal = signal ? AbortSignal.any([signal, AbortSignal.timeout(10_000)]) : AbortSignal.timeout(10_000);
      const readUrl = new URL("/rest/v1/connected_accounts", cfg.url);
      readUrl.search = new URLSearchParams({
        id: `eq.${accountId}`,
        select: "consecutive_failures,connection_status",
        limit: "1",
      }).toString();
      const rowResponse = await fetch(readUrl, {
        method: "GET",
        headers: supabaseHeaders(cfg.key),
        cache: "no-store",
        redirect: "error",
        signal: timeoutSignal,
      }).catch(() => null);
      if (!rowResponse || !rowResponse.ok) return;
      const rows = (await rowResponse.json().catch(() => null)) as Array<{
        consecutive_failures?: number;
        connection_status?: string;
      }> | null;
      const row = Array.isArray(rows) ? rows[0] : undefined;
      if (!row || !["connected", "read_only"].includes(row.connection_status ?? "")) return;
      const failures = typeof row.consecutive_failures === "number" ? Math.max(1, row.consecutive_failures) : 1;
      const nextSyncAt = new Date(Date.now() + computeNextSyncDelayMs(failures, retryAfterSeconds)).toISOString();
      const patchUrl = new URL("/rest/v1/connected_accounts", cfg.url);
      patchUrl.search = new URLSearchParams({
        id: `eq.${accountId}`,
        connection_status: "in.(connected,read_only)",
      }).toString();
      await fetch(patchUrl, {
        method: "PATCH",
        headers: { ...supabaseHeaders(cfg.key), Prefer: "return=minimal" },
        body: JSON.stringify({ next_sync_at: nextSyncAt }),
        cache: "no-store",
        redirect: "error",
        signal: timeoutSignal,
      }).catch(() => {});
    },
    async lastSeenAt(userId, signal) {
      const cfg = supabaseServiceConfig();
      if (!cfg || !isUuid(userId)) return null;
      const url = new URL("/rest/v1/profiles", cfg.url);
      url.search = new URLSearchParams({ user_id: `eq.${userId}`, select: "last_seen_at", limit: "1" }).toString();
      const response = await fetch(url, {
        headers: supabaseHeaders(cfg.key), cache: "no-store", redirect: "error",
        signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(5_000)]) : AbortSignal.timeout(5_000),
      }).catch(() => null);
      if (!response?.ok) return null;
      const rows = (await response.json().catch(() => null)) as Array<{ last_seen_at?: string | null }> | null;
      return Array.isArray(rows) && typeof rows[0]?.last_seen_at === "string" ? rows[0].last_seen_at : null;
    },
  };
}

async function patchRows(table: string, filters: Record<string, string>, body: Record<string, unknown>) {
  const cfg = supabaseServiceConfig();
  if (!cfg) return;
  const url = new URL(`/rest/v1/${table}`, cfg.url);
  url.search = new URLSearchParams(filters).toString();
  await fetch(url, {
    method: "PATCH", headers: { ...supabaseHeaders(cfg.key), Prefer: "return=minimal" }, body: JSON.stringify(body),
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => {});
}

/**
 * Called when a student opens their workspace. Marks them active (at most once a minute) and pulls any account
 * that has not synced in the last minute forward to "due now". Expired connections (no next_sync_at) stay paused.
 */
export async function recordWorkspaceActivity(userId: string, nowMs = Date.now()) {
  if (!isUuid(userId)) return;
  const now = new Date(nowMs).toISOString();
  const stale = new Date(nowMs - ACTIVITY_THROTTLE_MS).toISOString();
  const watched = new Date(nowMs - WATCHING_SYNC_INTERVAL_MS).toISOString();
  await Promise.all([
    patchRows("profiles", { user_id: `eq.${userId}`, or: `(last_seen_at.is.null,last_seen_at.lt.${stale})` }, { last_seen_at: now }),
    patchRows("connected_accounts", {
      user_id: `eq.${userId}`, connection_status: "in.(connected,read_only)", next_sync_at: `gt.${now}`,
      or: `(last_sync_at.is.null,last_sync_at.lt.${watched})`,
    }, { next_sync_at: now }),
  ]);
}

/** After a teacher posts from Kyu, every enrolled student's Classroom account syncs on the scheduler's next tick. */
/** Makes every Kyu account in a Classroom course due now, except the user who made the change when they are known. */
export async function markClassroomCourseDue(externalCourseId: string, exceptUserId?: string) {
  const cfg = supabaseServiceConfig();
  if (!cfg || !/^[0-9]{1,32}$/.test(externalCourseId) || (exceptUserId !== undefined && !isUuid(exceptUserId))) return;
  const url = new URL("/rest/v1/courses", cfg.url);
  url.search = new URLSearchParams({
    provider: "eq.google_classroom", external_course_id: `eq.${externalCourseId}`, ...(exceptUserId ? { user_id: `neq.${exceptUserId}` } : {}),
    stale: "is.false", select: "connected_account_id",
  }).toString();
  const response = await fetch(url, {
    headers: supabaseHeaders(cfg.key), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
  if (!response?.ok) return;
  const rows = (await response.json().catch(() => null)) as Array<{ connected_account_id?: string }> | null;
  const ids = [...new Set((rows ?? []).map(row => row.connected_account_id).filter(isUuid))];
  if (!ids.length) return;
  await patchRows("connected_accounts", {
    id: `in.(${ids.join(",")})`, connection_status: "in.(connected,read_only)", next_sync_at: "not.is.null",
  }, { next_sync_at: new Date().toISOString() });
}

async function selectIds(table: string, filters: Record<string, string>, column: string): Promise<string[]> {
  const cfg = supabaseServiceConfig();
  if (!cfg) return [];
  const url = new URL(`/rest/v1/${table}`, cfg.url);
  url.search = new URLSearchParams({ ...filters, select: column }).toString();
  const response = await fetch(url, {
    headers: supabaseHeaders(cfg.key), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
  if (!response?.ok) return [];
  const rows = (await response.json().catch(() => null)) as Array<Record<string, unknown>> | null;
  return [...new Set((rows ?? []).map(row => row[column]).filter(isUuid))];
}

/**
 * Simulated Microsoft Teams reported a change: sync every Kyu account enrolled in that class, or that one student's account, now.
 * Returns how many accounts were pulled forward.
 */
export async function markCourseBridgeChangeDue(change: { classId: string } | { studentId: string }): Promise<number> {
  const ids = "classId" in change
    ? await selectIds("courses", { provider: "eq.simulated_lms", external_course_id: `eq.${change.classId}`, stale: "is.false" }, "connected_account_id")
    : await selectIds("connected_accounts", { provider: "eq.simulated_lms", provider_user_id: `eq.${change.studentId}` }, "id");
  if (!ids.length) return 0;
  await patchRows("connected_accounts", {
    id: `in.(${ids.join(",")})`, connection_status: "in.(connected,read_only)",
  }, { next_sync_at: new Date().toISOString() });
  return ids.length;
}

/** Tells the user's open Kyu tabs that new data was saved (private Realtime topic). Best-effort; never throws. */
export async function notifyWorkspaceChanged(userId: string) {
  const cfg = supabaseServiceConfig();
  if (!cfg || !isUuid(userId)) return;
  await fetch(new URL("/rest/v1/rpc/kyu_workspace_notify", cfg.url), {
    method: "POST", headers: { ...supabaseHeaders(cfg.key), "Content-Type": "application/json" },
    body: JSON.stringify({ p_user: userId }), cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => {});
}

/** Pulls one connected account's next scheduled sync to now. Paused (expired) connections stay paused. */
export async function markAccountDue(accountId: string) {
  if (!isUuid(accountId)) return;
  await patchRows("connected_accounts", {
    id: `eq.${accountId}`, connection_status: "in.(connected,read_only)",
  }, { next_sync_at: new Date().toISOString() });
}

async function resolveDefaultRunner(provider: SyncProvider): Promise<ProviderSyncRunner> {
  if (provider === "google_classroom") {
    const mod = await import("@/server/integrations/google-classroom/sync");
    return mod.syncGoogleClassroom as ProviderSyncRunner;
  }
  const mod = await import("@/server/integrations/simulated-lms/sync");
  return mod.syncSimulatedLms as ProviderSyncRunner;
}

/** These change without anything new to show: when Kyu last looked, and links that Google reissues. */
const VOLATILE_KEYS = new Set(["observedAt", "thumbnailUrl"]);

/** A short hash of what a sync returned, ignoring key order and volatile values. */
export function snapshotFingerprint(snapshot: unknown): string {
  const stable = JSON.stringify(snapshot, (key, value: unknown) => {
    if (VOLATILE_KEYS.has(key)) return undefined;
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
  });
  return createHash("sha256").update(stable ?? "").digest("base64url");
}

/** The last result this worker saved for each account. It is only in memory, so the first sync after a restart refreshes pages. */
const savedFingerprints = new Map<string, string>();

export async function syncConnectedAccount(params: SyncConnectedAccountParams): Promise<Record<string, unknown>> {
  const trigger: SyncTrigger = params.trigger ?? (params.claim ? "scheduled" : "manual");
  const runner = params.runners?.[params.provider] ?? (await resolveDefaultRunner(params.provider));
  const adapter = params.supabase ?? createDefaultSupabaseAdapter();
  const lastSeenAt = await adapter.lastSeenAt?.(params.userId, params.signal).catch(() => null) ?? null;
  const nextSyncAt = new Date(Date.now() + successfulSyncDelayMs(lastSeenAt)).toISOString();
  const accountId = params.claim?.accountId;
  let snapshot: unknown;
  try {
    const result = await runner(params.userId, {
      trigger,
      nextSyncAt,
      onSnapshot: (value) => { snapshot = value; },
      ...(params.claim ? { claim: params.claim } : {}),
      ...(params.signal ? { signal: params.signal } : {}),
    });
    if (result.status === "succeeded" || result.status === "partial") {
      if (params.provider === "google_classroom" && !params.runners) {
        const { provisionLectureAccess } = await import("@/server/lectures/provisioning");
        await provisionLectureAccess(params.userId).catch(() => {});
      }
      // Every refresh reloads the whole workspace in each open tab, so a quiet scheduled sync must not cause one.
      // Open tabs still refresh every minute on their own. Manual and first-connection syncs always refresh.
      const fingerprint = accountId && snapshot !== undefined ? snapshotFingerprint([result.status, snapshot]) : null;
      const unchanged = accountId !== undefined && fingerprint !== null && savedFingerprints.get(accountId) === fingerprint;
      if (accountId && fingerprint) savedFingerprints.set(accountId, fingerprint);
      if (!unchanged) await notifyWorkspaceChanged(params.userId);
      // Only the scheduler's log uses this.
      if (accountId) return { ...result, refreshed: !unchanged };
    }
    return result;
  } catch (error) {
    // After a failure, the next good sync must clear the page's out-of-date notice.
    if (accountId) savedFingerprints.delete(accountId);
    const classified = classifySyncFailure(error);
    if (classified.kind === "SYNC_BUSY") throw error;

    if (params.claim) {
      const nextSyncAt = classified.expireConnection
        ? null
        : new Date(Date.now() + computeNextSyncDelayMs(1, classified.retryAfterSeconds)).toISOString();
      // Safety net if the provider runner threw before calling fail (e.g., inside accessGrant).
      // Idempotent when the runner already closed the lease.
      await adapter
        .failClaim({
          provider: params.provider,
          userId: params.userId,
          accountId: params.claim.accountId,
          runId: params.claim.runId,
          leaseId: params.claim.leaseId,
          code: classified.code,
          nextSyncAt,
          expireConnection: classified.expireConnection,
          preserveFreshness: classified.preserveFreshness,
        })
        .catch(() => {});
      if (!classified.expireConnection) {
        await adapter
          .scheduleAccountBackoff({
            accountId: params.claim.accountId,
            retryAfterSeconds: classified.retryAfterSeconds,
          })
          .catch(() => {});
      }
    }
    throw error;
  }
}
