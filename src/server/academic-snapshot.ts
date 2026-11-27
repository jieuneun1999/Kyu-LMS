import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { isObject } from "@/features/personal-tasks/contract";
import { visibleCatalogue } from "./workspace-catalogue";

export async function readWorkspaceSnapshot(snapshot: unknown, ownerId: string, client: Awaited<ReturnType<typeof createClient>>, signal: AbortSignal) {
  const data = visibleCatalogue(snapshot, ownerId);
  if (!isObject(data) || !Array.isArray(data.providerItems) || !data.providerItems.length) return data;
  if (!data.providerItems.some(item => isObject(item) && item.provider !== "simulated_lms")) return data;
  const visibleItems = new Set(data.providerItems.filter(isObject).map(item => item.id));
  const submissionReceipts = [];
  const pageSize = 500;
  for (let offset = 0; ; offset += pageSize) {
    const page = await client.from("provider_submissions").select("item_id,google_state,last_verified_at,provider_submission_id")
      .eq("user_id", ownerId).eq("provider", "google_classroom").not("google_state", "is", null)
      .order("item_id").range(offset, offset + pageSize - 1).abortSignal(signal);
    signal.throwIfAborted();
    if (page.error) {
      if (page.error.code === "42703" || page.error.code === "PGRST204") return data;
      return { ...data, submissionReceipts: null };
    }
    submissionReceipts.push(...page.data.filter(receipt => visibleItems.has(receipt.item_id)));
    if (page.data.length < pageSize) return { ...data, submissionReceipts };
  }
}
