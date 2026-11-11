import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { readTaskJson } from "@/server/personal-tasks/http";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

export async function POST(request: Request, context: { params: Promise<{ itemId: string }> }) {
  return academicRequest(request, true, async (_ownerId, client) => {
    const { itemId } = await context.params;
    const input = await readTaskJson(request).catch(() => { throw new AcademicError("INVALID_INPUT", "Send a valid JSON progress request.", 400); });
    if (!isUuid(itemId) || !isObject(input) || typeof input.expectedVersion !== "number" || !Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1 || (input.progress !== "todo" && input.progress !== "done")) throw new AcademicError("INVALID_INPUT", "Choose To do or Done for this item.", 400);
    const result = await client.rpc("m3a_set_provider_progress", { p_item_id: itemId, p_version: input.expectedVersion, p_progress: input.progress });
    if (result.error) throw new AcademicError(result.error.code === "PT409" ? "CONFLICT" : "UNAVAILABLE", result.error.code === "PT409" ? "Progress changed elsewhere. Reload before trying again." : "Your progress could not be saved.", result.error.code === "PT409" ? 409 : 503);
    if (!result.data) throw new AcademicError("NOT_FOUND", "This item is unavailable in your account.", 404);
    return result.data;
  });
}
