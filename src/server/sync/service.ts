import "server-only";
import { isUuid } from "@/features/personal-tasks/contract";

export type SyncProvider = "google_classroom" | "simulated_lms";
export type SyncTrigger = "oauth_callback" | "manual" | "scheduled";
export type SyncClaim = { accountId: string; runId: string; leaseId: string };
export type SyncOptions = {
  trigger?: SyncTrigger;
  claim?: SyncClaim;
  signal?: AbortSignal;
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
  };
}

async function resolveDefaultRunner(provider: SyncProvider): Promise<ProviderSyncRunner> {
  if (provider === "google_classroom") {
    const mod = await import("@/server/integrations/google-classroom/sync");
    return mod.syncGoogleClassroom as ProviderSyncRunner;
  }
  const mod = await import("@/server/integrations/simulated-lms/sync");
  return mod.syncSimulatedLms as ProviderSyncRunner;
}

export async function syncConnectedAccount(params: SyncConnectedAccountParams): Promise<Record<string, unknown>> {
  const trigger: SyncTrigger = params.trigger ?? (params.claim ? "scheduled" : "manual");
  const runner = params.runners?.[params.provider] ?? (await resolveDefaultRunner(params.provider));
  try {
    return await runner(params.userId, {
      trigger,
      ...(params.claim ? { claim: params.claim } : {}),
      ...(params.signal ? { signal: params.signal } : {}),
    });
  } catch (error) {
    const classified = classifySyncFailure(error);
    if (classified.kind === "SYNC_BUSY") throw error;

    const adapter = params.supabase ?? createDefaultSupabaseAdapter();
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
