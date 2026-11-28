import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { isObject } from "@/features/personal-tasks/contract";
import { visibleCatalogue } from "./workspace-catalogue";

const RECEIPT_FIELDS = "item_id,google_state,last_verified_at,provider_submission_id,submitted_at,late,assigned_grade,draft_grade,alternate_link";
const LEGACY_RECEIPT_FIELDS = "item_id,google_state,last_verified_at,provider_submission_id";

function sanitizeCatalogue(value: unknown): unknown {
  if (!isObject(value) || !Array.isArray(value.courses)) return value;
  const courses = value.courses.map(course => {
    if (!isObject(course) || !isObject(course.provider_metadata) || !("enrollmentCode" in course.provider_metadata)) return course;
    const { enrollmentCode: _omitted, ...rest } = course.provider_metadata;
    void _omitted;
    return { ...course, provider_metadata: rest };
  });
  return { ...value, courses };
}

export async function readWorkspaceSnapshot(snapshot: unknown, ownerId: string, client: Awaited<ReturnType<typeof createClient>>, signal: AbortSignal) {
  const data = sanitizeCatalogue(visibleCatalogue(snapshot, ownerId));
  if (!isObject(data) || !Array.isArray(data.providerItems) || !data.providerItems.length) return data;
  if (!data.providerItems.some(item => isObject(item) && item.provider !== "simulated_lms")) return data;
  const visibleItems = new Set(data.providerItems.filter(isObject).map(item => item.id));
  const submissionReceipts: Record<string, unknown>[] = [];
  const pageSize = 500;
  let fields = RECEIPT_FIELDS;
  for (let offset = 0; ; ) {
    const page = await client.from("provider_submissions").select(fields)
      .eq("user_id", ownerId).eq("provider", "google_classroom").not("google_state", "is", null)
      .order("item_id").range(offset, offset + pageSize - 1).abortSignal(signal);
    signal.throwIfAborted();
    if (page.error) {
      if ((page.error.code === "42703" || page.error.code === "PGRST204") && fields === RECEIPT_FIELDS && offset === 0) {
        fields = LEGACY_RECEIPT_FIELDS;
        continue;
      }
      if (page.error.code === "42703" || page.error.code === "PGRST204") return data;
      return { ...data, submissionReceipts: null };
    }
    const rows = (page.data ?? []) as unknown as Record<string, unknown>[];
    submissionReceipts.push(...rows.filter(receipt => visibleItems.has(receipt.item_id)));
    if (rows.length < pageSize) return { ...data, submissionReceipts };
    offset += pageSize;
  }
}
