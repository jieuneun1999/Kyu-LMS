import "server-only";
import { createHash } from "node:crypto";
import { simulatedLmsConnection } from "@/server/integrations/simulated-lms/connection";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { buildClassroomPdfSource, ClassroomPdfReader } from "@/server/integrations/google-classroom/pdf";
import { hasClassroomPdfScopes } from "@/server/integrations/google-classroom/pdf-policy";

export const knowledgeEnabled = () => process.env.KYU_AI_KNOWLEDGE_ENABLED === "true";
export const syntheticOwner = (id: string) => (process.env.KYU_AI_SYNTHETIC_OWNER_IDS ?? "").split(",").some(value => value.trim() === id);
export const syntheticFile = (sha256: string) => (process.env.KYU_AI_SYNTHETIC_FILE_HASHES ?? "").split(",").some(value => value.trim() === sha256);
export const courseBridgePdfCourses = () => (process.env.KYU_COURSEBRIDGE_PDF_COURSE_IDS ?? "").split(",").map(id => id.trim()).filter(isUuid);

export function isKnowledgeAdmin(owner: string) {
  return (process.env.KYU_AI_ADMIN_IDS ?? "").split(",").some(id => id.trim() === owner);
}

export async function knowledge(action: string, owner: string | null, args: Record<string, unknown> = {}, signal?: AbortSignal) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!knowledgeEnabled() || !url || !key) throw new AcademicError("KNOWLEDGE_UNAVAILABLE", "Course knowledge is unavailable.");
  const response = await fetch(new URL("/rest/v1/rpc/kyu_ai_knowledge", url), {
    method: "POST", redirect: "error", cache: "no-store",
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000),
    headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({ p_action: action, p_owner: owner, p_args: args }),
  });
  if (!response.ok) throw new AcademicError("KNOWLEDGE_UNAVAILABLE", "Course knowledge is unavailable.");
  const value: unknown = await response.json();
  return value;
}

export type GoogleRevocationState = "inaccessible" | "awaiting_permission" | "superseded" | "unsupported";

export async function revokeGoogleAccess(
  ownerId: string,
  args: { accountId?: string; itemId?: string; sourceKey?: string; state?: GoogleRevocationState; failureCode?: string },
  signal?: AbortSignal,
) {
  return knowledge("revoke_google_access", ownerId, args, signal);
}

export async function discoverSimulatedMaterials(ownerId: string, accountId: string, indexOrigin: string) {
  if (!knowledgeEnabled()) return;
  await knowledge("discover", ownerId, { accountId, namespace: createHash("sha256").update(indexOrigin).digest("hex") });
}

export async function fetchCourseBridgeDocument(ownerId: string, accountId: string, materialId: string, hash: string, mime: string, signal?: AbortSignal) {
  if (!isUuid(materialId)) throw new Error("INVALID_SOURCE");
  const connection = simulatedLmsConnection();
  const grant = await connection.accessGrant(ownerId, signal);
  signal?.throwIfAborted();
  if (grant.accountId !== accountId) throw new Error("ACCESS_REQUIRED");
  const response = await fetch(new URL(`/api/v1/materials/${materialId}/content`, connection.config.baseUrl), {
    headers: { Authorization: `Bearer ${grant.accessToken}` },
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(20_000)]) : AbortSignal.timeout(20_000),
    redirect: "manual", cache: "no-store",
  });
  if ([401, 403, 404].includes(response.status)) throw new Error("ACCESS_REQUIRED");
  if (!response.ok || response.headers.get("content-type")?.split(";")[0] !== mime || !response.body) throw new Error("SOURCE_UNAVAILABLE");
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const part = await reader.read();
    if (part.done) break;
    size += part.value.length;
    if (size > 10 * 1024 * 1024) { await reader.cancel(); throw new Error("FILE_TOO_LARGE"); }
    chunks.push(part.value);
  }
  const bytes = Buffer.concat(chunks);
  if (createHash("sha256").update(bytes).digest("hex") !== hash) throw new Error("SOURCE_CHANGED");
  return bytes;
}

export function parseDocumentSource(value: unknown) {
  if (!isObject(value) || !isUuid(value.accountId) || typeof value.hash !== "string" ||
      !/^[0-9a-f]{64}$/.test(value.hash) || typeof value.mimeType !== "string" || typeof value.materialId !== "string") return null;
  const base = { accountId: value.accountId, materialId: value.materialId, hash: value.hash, mimeType: value.mimeType };
  if (value.provider === "google_classroom" && value.mimeType === "application/pdf") {
    const classroom = buildClassroomPdfSource(value);
    return classroom ? {
      ...base,
      provider: "google_classroom" as const,
      classroom,
      externalCourse: classroom.courseId,
      driveFileId: classroom.fileId,
      postKind: classroom.kind,
      postId: classroom.postId,
    } : null;
  }
  return (value.provider === "simulated_lms" || value.provider === undefined) && isUuid(value.materialId)
    ? { ...base, provider: "simulated_lms" as const, externalCourse: isUuid(value.externalCourse) ? value.externalCourse : null } : null;
}

export type DocumentSource = NonNullable<ReturnType<typeof parseDocumentSource>>;

export function documentSourceAllowed(ownerId: string, source: DocumentSource) {
  if (source.provider === "google_classroom") return isUuid(ownerId);
  return syntheticOwner(ownerId) && (syntheticFile(source.hash) ||
    (source.mimeType === "application/pdf" && source.externalCourse !== null && courseBridgePdfCourses().includes(source.externalCourse)));
}

async function classroomPdfGrant(ownerId: string, source: Extract<DocumentSource, { provider: "google_classroom" }>, signal?: AbortSignal) {
  if (!documentSourceAllowed(ownerId, source)) throw new Error("ACCESS_REQUIRED");
  const grant = await googleConnection().accessGrant(ownerId);
  signal?.throwIfAborted();
  if (grant.accountId !== source.accountId) throw new Error("ACCESS_REQUIRED");
  if (!hasClassroomPdfScopes(grant.scopes, source.classroom.kind)) throw new Error("AWAITING_PERMISSION");
  return new ClassroomPdfReader(grant.accessToken);
}

export async function readDocumentSource(ownerId: string, source: DocumentSource, signal?: AbortSignal) {
  if (source.provider === "google_classroom") {
    const reader = await classroomPdfGrant(ownerId, source, signal);
    return reader.download(source.classroom, source.hash, signal);
  }
  return fetchCourseBridgeDocument(ownerId, source.accountId, source.materialId, source.hash, source.mimeType, signal);
}

export async function checkDocumentSource(ownerId: string, source: DocumentSource, signal?: AbortSignal) {
  if (source.provider === "google_classroom") {
    const reader = await classroomPdfGrant(ownerId, source, signal);
    await reader.checkAccess(source.classroom, source.hash, signal);
  } else {
    await readDocumentSource(ownerId, source, signal);
  }
}

export function parseClaim(value: unknown) {
  const source = parseDocumentSource(value);
  if (!isObject(value) || !isUuid(value.jobId) || !isUuid(value.leaseId) || !isUuid(value.ownerId) ||
      !isUuid(value.itemId) || !source || value.provider !== source.provider) throw new Error("INVALID_JOB");
  return { jobId: value.jobId, leaseId: value.leaseId, ownerId: value.ownerId, itemId: value.itemId,
    ...source, operation: value.operation };
}
