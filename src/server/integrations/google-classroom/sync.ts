import "server-only";
import { googleConnection } from "./connection";
import { GoogleConnectionError } from "./oauth";
import { GoogleClassroomReader, GoogleReadError } from "./read";
import { GoogleCredentialStorage } from "./storage";
import { object } from "./oauth";
import { AcademicError } from "./request";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import type { GoogleDiscovery } from "./material-discovery";
import { ClassroomPdfReader, parseClassroomPdf } from "./pdf";
import { GOOGLE_DRIVE_READ_SCOPE, hasClassroomPdfScopes } from "./pdf-policy";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { enrollmentSync } from "./enrollment-registry";
import { registerCourseWorkChanges } from "./push";

export type GoogleSyncTrigger = "oauth_callback" | "manual" | "scheduled";
export type GoogleSyncClaim = { accountId: string; runId: string; leaseId: string };
export type GoogleSyncOptions = {
  trigger?: GoogleSyncTrigger;
  claim?: GoogleSyncClaim;
  signal?: AbortSignal;
  nextSyncAt?: string;
  onSnapshot?: (snapshot: unknown) => void;
};

type DiscoveredMaterialPayload = {
  key: string;
  courseId: string;
  title: string;
  url: string | null;
  state: "discovered" | "awaiting_permission" | "accessible" | "unsupported" | "inaccessible";
  driveFileId?: string;
  hash?: string;
  failureCode?: string;
  defer?: boolean;
};

const LEASE_SECONDS = 180;
const HEARTBEAT_INTERVAL_MS = 60_000;
const TRANSIENT_READ_CODES = new Set<GoogleReadError["code"]>(["RATE_LIMITED", "UNAVAILABLE", "LIMIT_EXCEEDED"]);

async function beginPdfDiscovery(ownerId: string, accountId: string, signal?: AbortSignal) {
  const scan = await knowledge("begin_google_discovery", ownerId, { accountId }, signal);
  if (!isObject(scan) || !isUuid(scan.scanId)) throw new Error("ACCESS_REQUIRED");
  return scan.scanId;
}

async function saveDiscoveredMaterials(
  ownerId: string,
  accountId: string,
  discovery: GoogleDiscovery,
  token: string,
  scanId?: string,
  signal?: AbortSignal,
) {
  if (discovery.materials.length > 1000) throw new Error("MATERIAL_LIMIT");
  const drive = new ClassroomPdfReader(token);
  const driveScope = discovery.scopes.includes(GOOGLE_DRIVE_READ_SCOPE);
  const materials: DiscoveredMaterialPayload[] = [];

  async function inspect(material: GoogleDiscovery["materials"][number]): Promise<DiscoveredMaterialPayload> {
    if (material.key.startsWith("announcement:")) {
      return { ...material, state: "unsupported", failureCode: "ANNOUNCEMENT_ATTACHMENT" };
    }
    if (material.state === "unsupported") {
      return { ...material, state: "unsupported", failureCode: "UNSUPPORTED_ATTACHMENT" };
    }
    const source = parseClassroomPdf(`${material.courseId}:${material.key}`);
    if (!source) {
      return { ...material, state: "unsupported", failureCode: "INVALID_SOURCE" };
    }
    if (!driveScope || !hasClassroomPdfScopes(discovery.scopes, source.kind)) {
      return {
        ...material,
        driveFileId: source.fileId,
        state: "awaiting_permission",
        failureCode: "MISSING_DRIVE_SCOPE",
      };
    }
    try {
      const hash = await drive.approvedHash(source, signal);
      return { ...material, driveFileId: source.fileId, hash, state: "accessible" };
    } catch (error) {
      const code = error instanceof Error ? error.message : "";
      if (code === "UNSUPPORTED") {
        return { ...material, driveFileId: source.fileId, state: "unsupported", failureCode: "UNSUPPORTED_MIME" };
      }
      if (code === "ACCESS_REQUIRED") {
        return { ...material, driveFileId: source.fileId, state: "inaccessible", failureCode: "ACCESS_REQUIRED" };
      }
      if (signal?.aborted) throw error;
      return { ...material, driveFileId: source.fileId, state: "discovered", defer: true };
    }
  }

  for (let start = 0; start < discovery.materials.length; start += 6) {
    signal?.throwIfAborted();
    materials.push(...await Promise.all(discovery.materials.slice(start, start + 6).map(inspect)));
  }

  await knowledge("discover_google", ownerId, { accountId, scanId, materials, completed: discovery.completed }, signal);
  if (materials.some(material => material.defer)) throw new Error("DISCOVERY_INCOMPLETE");
}

export async function syncClassroomPdfMaterials(ownerId: string, signal?: AbortSignal) {
  if (!knowledgeEnabled()) return;
  const grant = await googleConnection().accessGrant(ownerId);
  if (!hasClassroomPdfScopes(grant.scopes)) throw new Error("RECONNECT_REQUIRED");
  const scanId = await beginPdfDiscovery(ownerId, grant.accountId, signal);
  const discovery: GoogleDiscovery = { materials: [], completed: [], scopes: grant.scopes };
  const snapshot = await new GoogleClassroomReader(grant.accessToken, fetch, undefined, grant.scopes)
    .snapshot(discovery, { scopes: grant.scopes });
  await saveDiscoveredMaterials(ownerId, grant.accountId, discovery, grant.accessToken, scanId, signal);
  const incomplete = snapshot.issues.some(issue => !["FORBIDDEN", "NOT_FOUND"].includes(issue.code));
  if (incomplete) throw new Error("DISCOVERY_INCOMPLETE");
}

export async function syncGoogleClassroom(ownerId: string, options?: GoogleSyncOptions) {
  const connection = googleConnection();
  const trigger: GoogleSyncTrigger = options?.trigger ?? "manual";
  const claim = options?.claim;

  async function command(
    accountId: string,
    action: "begin" | "heartbeat" | "finish" | "fail",
    args: Record<string, unknown>,
  ) {
    const config = connection.config;
    const response = await fetch(new URL("/rest/v1/rpc/kyu_google_sync", config.supabaseUrl), {
      method: "POST",
      headers: {
        apikey: config.serviceKey,
        "Content-Type": "application/json",
        ...(config.serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${config.serviceKey}` } : {}),
      },
      body: JSON.stringify({ p_action: action, p_user_id: ownerId, p_account_id: accountId, p_args: args }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) throw new AcademicError("SYNC_STORAGE_UNAVAILABLE", "Sync storage is unavailable. Saved records have been retained.");
    const result: unknown = await response.json();
    if (result === null) {
      throw new AcademicError("RECONNECT_REQUIRED", "The Google connection changed. Reload and reconnect before syncing.", 409);
    }
    const parsed = object(result);
    if (parsed.rejected === "RECONNECT_REQUIRED") {
      throw new AcademicError("RECONNECT_REQUIRED", "The Google connection changed. Reload and reconnect before syncing.", 409);
    }
    if (parsed.rejected === "LEASE_EXPIRED") {
      throw new AcademicError("SYNC_LEASE_EXPIRED", "Sync lease expired before completion.", 409);
    }
    return parsed;
  }

  let grant: Awaited<ReturnType<typeof connection.accessGrant>>;
  try {
    grant = await connection.accessGrant(ownerId);
  } catch (error) {
    if (claim) {
      const expireConnection = error instanceof GoogleConnectionError && error.code === "RECONNECT_REQUIRED";
      const code = error instanceof GoogleConnectionError ? error.code : "UNAVAILABLE";
      await command(claim.accountId, "fail", {
        runId: claim.runId,
        leaseId: claim.leaseId,
        code,
        expireConnection,
        preserveFreshness: true,
      }).catch(() => {});
    }
    throw error;
  }

  if (claim && grant.accountId !== claim.accountId) {
    await command(claim.accountId, "fail", {
      runId: claim.runId,
      leaseId: claim.leaseId,
      code: "RECONNECT_REQUIRED",
      expireConnection: true,
      preserveFreshness: true,
    }).catch(() => {});
    throw new AcademicError("RECONNECT_REQUIRED", "The Google connection changed. Reload and reconnect before syncing.", 409);
  }

  const accountId = claim?.accountId ?? grant.accountId;
  let runId: string;
  let leaseId: string | undefined;

  if (claim) {
    runId = claim.runId;
    leaseId = claim.leaseId;
  } else {
    const lease = await command(accountId, "begin", {
      version: grant.version,
      trigger,
      leaseSeconds: LEASE_SECONDS,
    });
    if (lease.busy === true) {
      throw new AcademicError("SYNC_BUSY", "A sync is already running. Wait for it to finish before syncing again.", 409);
    }
    if (typeof lease.runId !== "string") throw new AcademicError("UNAVAILABLE", "Sync could not be started.");
    runId = lease.runId;
    leaseId = typeof lease.leaseId === "string" ? lease.leaseId : undefined;
  }

  const leaseAbort = new AbortController();
  const combinedSignal = options?.signal ? AbortSignal.any([options.signal, leaseAbort.signal]) : leaseAbort.signal;
  const heartbeat = leaseId
    ? setInterval(() => {
      void command(accountId, "heartbeat", { runId, leaseId, leaseSeconds: LEASE_SECONDS })
        .catch(() => leaseAbort.abort(new AcademicError("SYNC_LEASE_EXPIRED", "Sync lease expired before completion.", 409)));
    }, HEARTBEAT_INTERVAL_MS)
    : undefined;
  heartbeat?.unref?.();

  try {
    combinedSignal.throwIfAborted();
    const discovery: GoogleDiscovery = { materials: [], scopes: grant.scopes, completed: [] };
    const discover = knowledgeEnabled();
    const scanId = discover
      ? await beginPdfDiscovery(ownerId, accountId, combinedSignal).catch(() => undefined)
      : undefined;
    const enrollment = await enrollmentSync(connection.config, ownerId, grant);
    const snapshot = await new GoogleClassroomReader(grant.accessToken, fetch, undefined, grant.scopes)
      .snapshot(discover ? discovery : undefined, { scopes: grant.scopes, observeTeacherCourses: enrollment?.observe });
    combinedSignal.throwIfAborted();

    const result = await command(accountId, "finish", {
      ...snapshot,
      runId,
      ...(leaseId ? { leaseId } : {}),
      trigger,
      ...(options?.nextSyncAt ? { nextSyncAt: options.nextSyncAt } : {}),
    });

    options?.onSnapshot?.(snapshot);

    await enrollment?.save().catch(() => console.error("Kyu Classroom enrollment registry refresh failed"));
    await registerCourseWorkChanges(accountId, grant.accessToken, grant.scopes, snapshot.courses.map(course => course.externalId))
      .catch(() => console.error("Kyu Classroom push registration failed"));
    if (discover) {
      await saveDiscoveredMaterials(ownerId, accountId, discovery, grant.accessToken, scanId, combinedSignal)
        .catch(() => console.error("Kyu Google material discovery failed after sync"));
    }
    return result;
  } catch (error) {
    const reconnect = error instanceof GoogleReadError && error.code === "RECONNECT_REQUIRED";
    const transient = error instanceof GoogleReadError && TRANSIENT_READ_CODES.has(error.code);
    const code = error instanceof GoogleReadError || error instanceof AcademicError ? error.code : "PROVIDER_READ_FAILED";
    await command(accountId, "fail", {
      runId,
      ...(leaseId ? { leaseId } : {}),
      code,
      expireConnection: reconnect,
      preserveFreshness: reconnect || transient,
    }).catch(() => {});
    if (reconnect) {
      await new GoogleCredentialStorage(connection.config)
        .command(ownerId, { action: "expire", args: { version: grant.version } })
        .catch(() => {});
    }
    throw error;
  } finally {
    if (heartbeat) clearInterval(heartbeat);
  }
}
