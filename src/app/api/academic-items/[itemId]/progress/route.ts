import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { readTaskJson } from "@/server/personal-tasks/http";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

export async function POST(request: Request, context: { params: Promise<{ itemId: string }> }) {
  return academicRequest(request, true, async (ownerId, client) => {
    const { itemId } = await context.params;
    const input = await readTaskJson(request).catch(() => { throw new AcademicError("INVALID_INPUT", "Send a valid JSON progress request.", 400); });
    if (!isUuid(itemId) || !isObject(input) || typeof input.expectedVersion !== "number" || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1 || (input.progress !== "todo" && input.progress !== "done")) throw new AcademicError("INVALID_INPUT", "Choose To do or Done for this item.", 400);

    const { data: item, error: itemError } = await client
      .from("academic_items")
      .select("id,provider,type")
      .eq("id", itemId)
      .eq("user_id", ownerId)
      .maybeSingle();
    if (itemError) throw new AcademicError("UNAVAILABLE", "Your progress could not be saved.", 503);
    if (!item) throw new AcademicError("NOT_FOUND", "This item is unavailable in your account.", 404);
    if (item.provider !== "personal" || item.type !== "personal_task") {
      throw new AcademicError(
        "PROVIDER_PROGRESS_READ_ONLY",
        "Provider coursework completion comes from your connected LMS and cannot be changed manually.",
        403,
      );
    }

    const result = await client.rpc("m2_set_personal_progress", {
      p_id: itemId,
      p_expected_version: input.expectedVersion,
      p_progress: input.progress,
    });
    if (result.error) {
      throw new AcademicError(
        result.error.code === "PT409" ? "CONFLICT" : "UNAVAILABLE",
        result.error.code === "PT409" ? "Progress changed elsewhere. Reload before trying again." : "Your progress could not be saved.",
        result.error.code === "PT409" ? 409 : 503,
      );
    }
    if (!result.data) throw new AcademicError("NOT_FOUND", "This item is unavailable in your account.", 404);
    return result.data;
  });
}
