import "server-only";
import { isUuid } from "@/features/personal-tasks/contract";
import type { createClient } from "@/lib/supabase/server";
import { SimulatedLmsError } from "./config";
import { simulatedLmsConnection } from "./connection";

const ALLOWED = new Set(["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation"]);

/** Streams a Simulated Microsoft Teams material through Kyu so the student's Simulated Microsoft Teams token never reaches the browser. */
export async function simulatedMaterial(ownerId: string, client: Awaited<ReturnType<typeof createClient>>, itemId: string) {
  if (!isUuid(itemId)) throw new SimulatedLmsError("INVALID_INPUT", "Unknown material.", 404);
  const { data, error } = await client.from("academic_items").select("provider_metadata, stale")
    .eq("id", itemId).eq("user_id", ownerId).eq("provider", "simulated_lms").eq("type", "resource").maybeSingle();
  if (error) throw new SimulatedLmsError("UNAVAILABLE");
  const materialId = data?.provider_metadata && typeof data.provider_metadata === "object" ? (data.provider_metadata as Record<string, unknown>).materialId : null;
  if (!data || !isUuid(materialId)) throw new SimulatedLmsError("INVALID_INPUT", "This material is not available.", 404);
  const connection = simulatedLmsConnection();
  const grant = await connection.accessGrant(ownerId);
  let response: Response;
  try {
    response = await fetch(new URL(`/api/v1/materials/${materialId}/content`, connection.config.baseUrl), {
      headers: { Authorization: `Bearer ${grant.accessToken}` }, cache: "no-store", redirect: "manual", signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new SimulatedLmsError("UNAVAILABLE");
  }
  if (response.status === 401) throw new SimulatedLmsError("RECONNECT_REQUIRED");
  if (response.status === 404 || response.status === 403) throw new SimulatedLmsError("PROVIDER_REJECTED", "This material was removed or is no longer shared with you. Sync to refresh.", 404);
  if (response.status === 303) {
    const location = response.headers.get("location");
    if (!location || !/^https:\/\//.test(location)) throw new SimulatedLmsError("UNAVAILABLE");
    return { kind: "link" as const, url: location };
  }
  const type = (response.headers.get("content-type") ?? "").split(";")[0];
  if (!response.ok || !ALLOWED.has(type) || !response.body) throw new SimulatedLmsError("UNAVAILABLE");
  const disposition = response.headers.get("content-disposition") ?? "attachment";
  return { kind: "file" as const, body: response.body, type, disposition: disposition.startsWith("attachment") ? disposition : "attachment" };
}
