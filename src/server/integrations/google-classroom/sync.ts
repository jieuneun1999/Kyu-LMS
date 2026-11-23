import "server-only";
import { googleConnection } from "./connection";
import { GoogleClassroomReader, GoogleReadError } from "./read";
import { GoogleCredentialStorage } from "./storage";
import { object } from "./oauth";
import { AcademicError } from "./request";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import type { GoogleDiscovery } from "./material-discovery";
import { instructorCourses } from "@/server/lectures/repository";
import { ClassroomPdfReader, CLASSROOM_PDF_SCOPES, parseClassroomPdf } from "./pdf";
import { classroomPdfAllowed, classroomPdfCourses, classroomPdfOwner } from "./pdf-policy";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

async function beginPdfDiscovery(ownerId: string, accountId: string) {
  const scan = await knowledge("begin_google_discovery", ownerId, { accountId });
  if (!isObject(scan) || !isUuid(scan.scanId)) throw new Error("ACCESS_REQUIRED");
  return scan.scanId;
}

async function saveDiscoveredMaterials(ownerId: string, accountId: string, discovery: GoogleDiscovery, token: string, scanId?: string) {
  if (discovery.materials.length > 1000) throw new Error("MATERIAL_LIMIT");
  const drive = new ClassroomPdfReader(token);
  const driveScope = CLASSROOM_PDF_SCOPES.every(scope => discovery.scopes.includes(scope));
  const materials: (GoogleDiscovery["materials"][number] & { hash?: string; defer?: boolean })[] = [];
  async function inspect(material: GoogleDiscovery["materials"][number]) {
    const source = driveScope && material.state === "permission_required" && classroomPdfAllowed(ownerId, material.courseId)
      ? parseClassroomPdf(`${material.courseId}:${material.key}`) : null;
    if (!source) return material;
    try {
      return { ...material, hash: await drive.approvedHash(source) };
    } catch (error) {
      return error instanceof Error && error.message === "ACCESS_REQUIRED" ? material : { ...material, defer: true };
    }
  }
  for (let start = 0; start < discovery.materials.length; start += 6) {
    materials.push(...await Promise.all(discovery.materials.slice(start, start + 6).map(inspect)));
  }
  await knowledge("discover_google", ownerId, { accountId, scanId, materials, completed: discovery.completed });
  if (materials.some(material => material.defer)) throw new Error("DISCOVERY_INCOMPLETE");
}

export async function syncClassroomPdfMaterials(ownerId: string) {
  if (!classroomPdfOwner(ownerId) || !knowledgeEnabled()) return;
  const grant = await googleConnection().accessGrant(ownerId);
  if (!CLASSROOM_PDF_SCOPES.every(scope => grant.scopes.includes(scope))) throw new Error("RECONNECT_REQUIRED");
  const scanId = await beginPdfDiscovery(ownerId, grant.accountId);
  const discovery: GoogleDiscovery = { materials: [], completed: [], scopes: grant.scopes };
  const reader = new GoogleClassroomReader(grant.accessToken);
  let incomplete = false;
  for (const courseId of new Set(classroomPdfCourses())) {
    for (const kind of ["material", "assignment"] as const) {
      try {
        discovery.materials.push(...await reader.publishedPdfCandidates(courseId, kind));
        discovery.completed.push({ courseId, kind });
      } catch (error) {
        if (error instanceof GoogleReadError && ["FORBIDDEN", "NOT_FOUND"].includes(error.code)) {
          discovery.completed.push({ courseId, kind });
        } else if (error instanceof GoogleReadError && error.code === "RECONNECT_REQUIRED") {
          throw error;
        } else {
          incomplete = true;
        }
      }
    }
  }
  await saveDiscoveredMaterials(ownerId, grant.accountId, discovery, grant.accessToken, scanId);
  if (incomplete) throw new Error("DISCOVERY_INCOMPLETE");
}

export async function syncGoogleClassroom(ownerId: string) {
  const connection = googleConnection();
  const grant = await connection.accessGrant(ownerId);
  const teachingCourseIds = (await instructorCourses(ownerId, true))
    .filter(course => course.provider === "google_classroom" && course.connected_account_id === grant.accountId)
    .map(course => course.external_course_id);
  async function command(action: "begin" | "finish" | "fail", args: Record<string, unknown>) {
    const config = connection.config;
    const response = await fetch(new URL("/rest/v1/rpc/kyu_google_sync", config.supabaseUrl), {
      method: "POST", headers: { apikey: config.serviceKey, "Content-Type": "application/json",
        ...(config.serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${config.serviceKey}` } : {}) },
      body: JSON.stringify({ p_action: action, p_user_id: ownerId, p_account_id: grant.accountId, p_args: args }),
      cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new AcademicError("SYNC_STORAGE_UNAVAILABLE", "Sync storage is unavailable. Saved records have been retained.");
    const result: unknown = await response.json();
    if (result === null) throw new AcademicError("RECONNECT_REQUIRED", "The Google connection changed. Reload and reconnect before syncing.", 409);
    return object(result);
  }
  const lease = await command("begin", { version: grant.version });
  if (lease.busy === true) throw new AcademicError("SYNC_BUSY", "A sync is already running. Wait for it to finish before syncing again.", 409);
  if (typeof lease.runId !== "string") throw new AcademicError("UNAVAILABLE", "Sync could not be started.");
  try {
    const discovery: GoogleDiscovery = { materials: [], scopes: grant.scopes, completed: [] };
    const discover = knowledgeEnabled();
    const scanId = discover && classroomPdfOwner(ownerId) && classroomPdfCourses().length
      ? await beginPdfDiscovery(ownerId, grant.accountId).catch(() => undefined) : undefined;
    const snapshot = await new GoogleClassroomReader(grant.accessToken).snapshot(discover ? discovery : undefined, teachingCourseIds);
    const result = await command("finish", { ...snapshot, runId: lease.runId });
    if (discover) await saveDiscoveredMaterials(ownerId, grant.accountId, discovery, grant.accessToken, scanId)
      .catch(() => console.error("Kyu Google material discovery failed after sync"));
    return result;
  } catch (error) {
    try { await command("fail", { runId: lease.runId }); } catch {}
    if (error instanceof GoogleReadError && error.code === "RECONNECT_REQUIRED") {
      await new GoogleCredentialStorage(connection.config).command(ownerId, { action: "expire", args: { version: grant.version } });
    }
    throw error;
  }
}
