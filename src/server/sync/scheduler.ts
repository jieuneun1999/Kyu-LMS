import "server-only";
import { randomUUID } from "node:crypto";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import {
  classifySyncFailure,
  DEFAULT_LEASE_SECONDS,
  syncConnectedAccount,
  type SyncClaim,
  type SyncProvider,
} from "./service";

export const DEFAULT_MAX_ACCOUNTS = 20;
export const DEFAULT_MAX_WALL_MS = 240_000;
export const DEFAULT_PER_ACCOUNT_TIMEOUT_MS = 90_000;
export const DEFAULT_PROVIDERS: readonly SyncProvider[] = ["google_classroom", "simulated_lms"];

export type ClaimedDueAccount = SyncClaim & {
  userId: string;
  provider: SyncProvider;
  workerId?: string;
};

export type SchedulerBatchSummary = {
  workerId: string;
  claimed: number;
  succeeded: number;
  partial: number;
  failed: number;
  skippedBusy: number;
  reconnectRequired: number;
  rateLimited: number;
  aborted: boolean;
  claimFailed: boolean;
  durationMs: number;
};

export type SchedulerDeps = {
  claimDueAccount: (
    workerId: string,
    leaseSeconds: number,
    providers: readonly SyncProvider[],
    signal: AbortSignal,
  ) => Promise<ClaimedDueAccount | null>;
  syncAccount: (claim: ClaimedDueAccount, signal: AbortSignal) => Promise<Record<string, unknown>>;
  now?: () => number;
  log?: (entry: Record<string, unknown>) => void;
};

function parseClaim(value: unknown): ClaimedDueAccount | null {
  if (value === null) return null;
  if (
    !isObject(value) ||
    !isUuid(value.accountId) ||
    !isUuid(value.userId) ||
    !isUuid(value.runId) ||
    !isUuid(value.leaseId) ||
    (value.provider !== "google_classroom" && value.provider !== "simulated_lms")
  ) {
    throw new Error("INVALID_CLAIM_PAYLOAD");
  }
  return {
    accountId: value.accountId,
    userId: value.userId,
    provider: value.provider,
    runId: value.runId,
    leaseId: value.leaseId,
    ...(typeof value.workerId === "string" ? { workerId: value.workerId } : {}),
  };
}

async function defaultClaimDueAccount(
  workerId: string,
  leaseSeconds: number,
  providers: readonly SyncProvider[],
  signal: AbortSignal,
): Promise<ClaimedDueAccount | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SYNC_CONFIG_MISSING");
  const timeoutSignal = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
  const response = await fetch(new URL("/rest/v1/rpc/kyu_sync_claim_due_account", url), {
    method: "POST",
    headers: {
      apikey: key,
      "Content-Type": "application/json",
      ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify({
      p_worker_id: workerId,
      p_lease_seconds: leaseSeconds,
      p_providers: [...providers],
    }),
    cache: "no-store",
    redirect: "error",
    signal: timeoutSignal,
  });
  if (!response.ok) throw new Error("CLAIM_RPC_UNAVAILABLE");
  return parseClaim(await response.json());
}

export async function runDueAccountSyncBatch(options?: {
  workerId?: string;
  maxAccounts?: number;
  maxWallMs?: number;
  perAccountTimeoutMs?: number;
  leaseSeconds?: number;
  providers?: readonly SyncProvider[];
  signal?: AbortSignal;
  deps?: SchedulerDeps;
}): Promise<SchedulerBatchSummary> {
  const now = options?.deps?.now ?? Date.now;
  const log = options?.deps?.log ?? ((entry: Record<string, unknown>) => console.log(JSON.stringify(entry)));
  const workerId = options?.workerId ?? `kyu-sync-${process.pid}-${randomUUID().slice(0, 8)}`;
  const maxAccounts = Math.max(1, options?.maxAccounts ?? DEFAULT_MAX_ACCOUNTS);
  const maxWallMs = Math.max(1_000, options?.maxWallMs ?? DEFAULT_MAX_WALL_MS);
  const perAccountTimeoutMs = Math.max(1_000, options?.perAccountTimeoutMs ?? DEFAULT_PER_ACCOUNT_TIMEOUT_MS);
  const leaseSeconds = Math.min(600, Math.max(30, options?.leaseSeconds ?? DEFAULT_LEASE_SECONDS));
  const providers = options?.providers?.length ? options.providers : DEFAULT_PROVIDERS;
  const claimDueAccount = options?.deps?.claimDueAccount ?? defaultClaimDueAccount;
  const syncAccount =
    options?.deps?.syncAccount ??
    ((claim: ClaimedDueAccount, signal: AbortSignal) =>
      syncConnectedAccount({
        userId: claim.userId,
        provider: claim.provider,
        trigger: "scheduled",
        claim: { accountId: claim.accountId, runId: claim.runId, leaseId: claim.leaseId },
        signal,
      }));

  const startedAt = now();
  const batchDeadline = startedAt + maxWallMs;
  const seenAccountIds = new Set<string>();
  const summary: SchedulerBatchSummary = {
    workerId,
    claimed: 0,
    succeeded: 0,
    partial: 0,
    failed: 0,
    skippedBusy: 0,
    reconnectRequired: 0,
    rateLimited: 0,
    aborted: false,
    claimFailed: false,
    durationMs: 0,
  };

  while (summary.claimed < maxAccounts) {
    if (options?.signal?.aborted) {
      summary.aborted = true;
      break;
    }
    const remainingMs = batchDeadline - now();
    if (remainingMs <= 1_000) break;

    const claimController = new AbortController();
    const claimSignal = options?.signal ? AbortSignal.any([options.signal, claimController.signal]) : claimController.signal;
    let claim: ClaimedDueAccount | null;
    try {
      claim = await claimDueAccount(workerId, leaseSeconds, providers, claimSignal);
    } catch (error) {
      if (options?.signal?.aborted) {
        summary.aborted = true;
        break;
      }
      summary.claimFailed = true;
      log({
        event: "academic_sync_claim_failed",
        workerId,
        error: error instanceof Error ? error.message : "CLAIM_FAILED",
      });
      break;
    }

    if (!claim) break;
    if (seenAccountIds.has(claim.accountId)) {
      log({
        event: "academic_sync_duplicate_claim_stopped",
        workerId,
        accountId: claim.accountId,
        provider: claim.provider,
      });
      break;
    }
    seenAccountIds.add(claim.accountId);
    summary.claimed += 1;

    const accountStartedAt = now();
    const budgetMs = Math.max(1_000, Math.min(perAccountTimeoutMs, batchDeadline - accountStartedAt));
    const timeoutSignal = AbortSignal.timeout(budgetMs);
    const accountSignal = options?.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

    try {
      const result = await syncAccount(claim, accountSignal);
      const status = typeof result.status === "string" ? result.status : "succeeded";
      if (status === "partial") summary.partial += 1;
      else summary.succeeded += 1;
      log({
        event: "academic_sync_account_finished",
        workerId,
        provider: claim.provider,
        accountId: claim.accountId,
        runId: claim.runId,
        status,
        ...(typeof result.refreshed === "boolean" ? { refreshed: result.refreshed } : {}),
        durationMs: Math.max(0, now() - accountStartedAt),
      });
    } catch (error) {
      const classified = classifySyncFailure(error);
      if (classified.kind === "SYNC_BUSY") summary.skippedBusy += 1;
      else if (classified.kind === "RECONNECT_REQUIRED") summary.reconnectRequired += 1;
      else if (classified.kind === "RATE_LIMITED") summary.rateLimited += 1;
      else summary.failed += 1;

      log({
        event: "academic_sync_account_failed",
        workerId,
        provider: claim.provider,
        accountId: claim.accountId,
        runId: claim.runId,
        errorKind: classified.kind,
        errorCode: classified.code,
        durationMs: Math.max(0, now() - accountStartedAt),
      });
    }
  }

  summary.durationMs = Math.max(0, now() - startedAt);
  return summary;
}
