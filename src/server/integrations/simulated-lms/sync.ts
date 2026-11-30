import "server-only";
import { kyuRpc, SimulatedLmsError } from "./config";
import { CourseBridgeClient, submissionFeedbackMetadata } from "./client";
import { simulatedLmsConnection } from "./connection";
import { discoverSimulatedMaterials } from "@/server/ai/knowledge";
import {
  classifySyncFailure,
  computeNextSyncDelayMs,
  DEFAULT_LEASE_SECONDS,
  type SyncOptions,
  type SyncTrigger,
} from "@/server/sync/service";

const httpsOrNull = (url: string) => (url.startsWith("https://") ? url : null);
const IDENTITY = { mode: "simulation", style: "teams_style" } as const;

/** Reads everything the student can see in Simulated Microsoft Teams and hands it to Kyu's atomic sync function. */
export async function readSimulatedSnapshot(client: CourseBridgeClient, signal?: AbortSignal) {
  signal?.throwIfAborted();
  const courses = await client.courses();
  const items: Record<string, unknown>[] = [];
  const out = [];
  for (const c of courses) {
    signal?.throwIfAborted();
    out.push({ externalId: c.id, name: c.title, code: c.code, section: c.section, description: c.description, webUrl: c.webUrl, ...IDENTITY });
    const [assignments, materials, announcements] = await Promise.all([client.assignments(c.id), client.materials(c.id), client.announcements(c.id)]);
    for (const a of assignments) {
      items.push({ externalId: `assignment:${a.id}`, courseExternalId: c.id, type: "assignment", title: a.title, description: a.description,
        dueAt: a.dueAt, sourceUrl: httpsOrNull(a.webUrl), createdAt: a.createdAt,
        metadata: { ...IDENTITY, assignmentId: a.id, webUrl: a.webUrl, maxPoints: a.maxPoints, version: a.version, updatedAt: a.updatedAt } });
    }
    for (const m of materials) {
      items.push({ externalId: `resource:${m.id}`, courseExternalId: c.id, type: "resource", title: m.title, description: m.description ?? "",
        dueAt: null, sourceUrl: null, createdAt: m.createdAt,
        metadata: { ...IDENTITY, materialId: m.id, assignmentId: m.assignmentId, category: m.category, mimeType: m.mimeType,
          fileName: m.fileName, version: m.version, sha256: m.sha256, sizeBytes: m.sizeBytes, updatedAt: m.updatedAt } });
    }
    for (const n of announcements) {
      items.push({ externalId: `announcement:${n.id}`, courseExternalId: c.id, type: "announcement", title: n.title, description: n.body,
        dueAt: null, sourceUrl: null, createdAt: n.publishedAt, metadata: { ...IDENTITY, announcementId: n.id, updatedAt: n.updatedAt } });
    }
  }
  signal?.throwIfAborted();
  const submissions = (await client.submissions()).map((s) => ({
    submissionId: s.id, assignmentExternalId: s.assignmentId, state: s.status, feedback: submissionFeedbackMetadata(s),
  }));
  return { courses: out, items, submissions };
}

export async function syncSimulatedLms(ownerId: string, options?: SyncOptions) {
  const connection = simulatedLmsConnection();
  const trigger: SyncTrigger = options?.trigger ?? (options?.claim ? "scheduled" : "manual");
  const command = async (
    accountId: string,
    action: "begin" | "heartbeat" | "finish" | "fail",
    args: Record<string, unknown>,
    signal?: AbortSignal,
  ) => {
    const result = await kyuRpc(
      connection.config,
      "kyu_simulated_lms_sync",
      { p_action: action, p_user_id: ownerId, p_account_id: accountId, p_args: args },
      signal,
    );
    if (result === null || result.rejected === "RECONNECT_REQUIRED") {
      throw new SimulatedLmsError("RECONNECT_REQUIRED", "The simulated LMS connection changed. Reload and reconnect before syncing.");
    }
    if (result.rejected === "LEASE_EXPIRED") {
      throw new SimulatedLmsError("UNAVAILABLE", "The simulated LMS sync lease expired before completion. Saved records have been retained.");
    }
    return result;
  };

  let accountId: string;
  let runId: string;
  let leaseId: string;
  let prefetchedGrant: Awaited<ReturnType<typeof connection.accessGrant>> | null = null;

  if (options?.claim) {
    accountId = options.claim.accountId;
    runId = options.claim.runId;
    leaseId = options.claim.leaseId;
  } else {
    prefetchedGrant = await connection.accessGrant(ownerId, options?.signal);
    accountId = prefetchedGrant.accountId;
    const lease = await command(
      accountId,
      "begin",
      { version: prefetchedGrant.version, trigger, leaseSeconds: DEFAULT_LEASE_SECONDS },
      options?.signal,
    );
    if (lease.busy === true) throw new SimulatedLmsError("PROVIDER_REJECTED", "A sync is already running. Wait for it to finish before syncing again.", 409);
    if (typeof lease.runId !== "string" || typeof lease.leaseId !== "string") throw new SimulatedLmsError("UNAVAILABLE");
    runId = lease.runId;
    leaseId = lease.leaseId;
  }

  const leaseAbort = new AbortController();
  const combinedSignal = options?.signal ? AbortSignal.any([options.signal, leaseAbort.signal]) : leaseAbort.signal;
  const heartbeat = setInterval(() => {
    void command(accountId, "heartbeat", { runId, leaseId, leaseSeconds: DEFAULT_LEASE_SECONDS }, combinedSignal).catch((err) => {
      if (err instanceof SimulatedLmsError && err.code === "RECONNECT_REQUIRED") leaseAbort.abort(err);
    });
  }, 60_000);
  heartbeat.unref?.();

  try {
    const grant = prefetchedGrant ?? (await connection.accessGrant(ownerId, combinedSignal));
    if (grant.accountId !== accountId) {
      throw new SimulatedLmsError("RECONNECT_REQUIRED", "The simulated LMS connection changed. Reload and reconnect before syncing.");
    }
    const snapshot = await readSimulatedSnapshot(
      new CourseBridgeClient(connection.config.baseUrl, grant.accessToken, { signal: combinedSignal }),
      combinedSignal,
    );
    const result = await command(accountId, "finish", {
      ...snapshot,
      runId,
      leaseId,
      trigger,
      ...(options?.nextSyncAt ? { nextSyncAt: options.nextSyncAt } : {}),
      syncWatermark: {
        lastSyncedAt: new Date().toISOString(),
        courseCount: snapshot.courses.length,
        itemCount: snapshot.items.length,
      },
    });
    options?.onSnapshot?.(snapshot);
    await discoverSimulatedMaterials(ownerId, accountId, connection.config.indexOrigin)
      .catch(() => console.error("Kyu course material discovery failed after sync"));
    return result;
  } catch (error) {
    const classified = classifySyncFailure(error);
    const nextSyncAt = classified.expireConnection
      ? null
      : new Date(Date.now() + computeNextSyncDelayMs(1, classified.retryAfterSeconds)).toISOString();
    try {
      await command(accountId, "fail", {
        runId,
        leaseId,
        code: classified.code === "UNAVAILABLE" ? "PROVIDER_UNAVAILABLE" : classified.code,
        expireConnection: classified.expireConnection,
        preserveFreshness: true,
        ...(nextSyncAt ? { nextSyncAt } : {}),
      });
    } catch {}
    throw error;
  } finally {
    clearInterval(heartbeat);
  }
}
