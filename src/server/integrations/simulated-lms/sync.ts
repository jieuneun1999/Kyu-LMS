import "server-only";
import { kyuRpc, SimulatedLmsError } from "./config";
import { CourseBridgeClient } from "./client";
import { simulatedLmsConnection } from "./connection";
import { discoverSimulatedMaterials } from "@/server/ai/knowledge";

const httpsOrNull = (url: string) => (url.startsWith("https://") ? url : null);
const IDENTITY = { mode: "simulation", style: "teams_style" } as const;

/** Reads everything the student can see in CourseBridge and hands it to Kyu's atomic sync function. */
export async function readSimulatedSnapshot(client: CourseBridgeClient) {
  const courses = await client.courses();
  const items: Record<string, unknown>[] = [];
  const out = [];
  for (const c of courses) {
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
  const submissions = (await client.submissions()).map((s) => ({
    submissionId: s.id, assignmentExternalId: s.assignmentId, state: s.status, feedback: s.feedback,
  }));
  return { courses: out, items, submissions };
}

export async function syncSimulatedLms(ownerId: string) {
  const connection = simulatedLmsConnection();
  const grant = await connection.accessGrant(ownerId);
  const command = async (action: "begin" | "finish" | "fail", args: Record<string, unknown>) => {
    const result = await kyuRpc(connection.config, "kyu_simulated_lms_sync", { p_action: action, p_user_id: ownerId, p_account_id: grant.accountId, p_args: args });
    if (result === null) throw new SimulatedLmsError("RECONNECT_REQUIRED", "The simulated LMS connection changed. Reload and reconnect before syncing.");
    return result;
  };
  const lease = await command("begin", { version: grant.version });
  if (lease.busy === true) throw new SimulatedLmsError("PROVIDER_REJECTED", "A sync is already running. Wait for it to finish before syncing again.", 409);
  if (typeof lease.runId !== "string") throw new SimulatedLmsError("UNAVAILABLE");
  try {
    const snapshot = await readSimulatedSnapshot(new CourseBridgeClient(connection.config.baseUrl, grant.accessToken));
    const result = await command("finish", { ...snapshot, runId: lease.runId });
    await discoverSimulatedMaterials(ownerId, grant.accountId, connection.config.indexOrigin)
      .catch(() => console.error("Kyu course material discovery failed after sync"));
    return result;
  } catch (error) {
    const code = error instanceof SimulatedLmsError ? error.code : "UNAVAILABLE";
    try { await command("fail", { runId: lease.runId, code: code === "UNAVAILABLE" ? "PROVIDER_UNAVAILABLE" : code }); } catch {}
    throw error;
  }
}
