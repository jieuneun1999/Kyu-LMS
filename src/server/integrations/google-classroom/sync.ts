import "server-only";
import { googleConnection } from "./connection";
import { GoogleClassroomReader, GoogleReadError } from "./read";
import { GoogleCredentialStorage } from "./storage";
import { object } from "./oauth";
import { AcademicError } from "./request";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import type { GoogleDiscovery } from "./material-discovery";
import { instructorCourses } from "@/server/lectures/repository";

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
    const snapshot = await new GoogleClassroomReader(grant.accessToken).snapshot(discover ? discovery : undefined, teachingCourseIds);
    const result = await command("finish", { ...snapshot, runId: lease.runId });
    if (discover && discovery.materials.length <= 1000) await knowledge("discover_google", ownerId, {
      accountId: grant.accountId, materials: discovery.materials, completed: discovery.completed,
    }).catch(() => console.error("Kyu Google material discovery failed after sync"));
    return result;
  } catch (error) {
    try { await command("fail", { runId: lease.runId }); } catch {}
    if (error instanceof GoogleReadError && error.code === "RECONNECT_REQUIRED") {
      await new GoogleCredentialStorage(connection.config).command(ownerId, { action: "expire", args: { version: grant.version } });
    }
    throw error;
  }
}
