import { taskRequest, TaskError } from "@/server/personal-tasks/http";
import { addTaskAttachment } from "@/server/personal-tasks/service";
import { isUuid, PERSONAL_ATTACHMENT_MAX_BYTES } from "@/features/personal-tasks/contract";

type Context = { params: Promise<{ itemId: string }> };
export const runtime = "nodejs";

export function POST(request: Request, context: Context) {
  return taskRequest(request, true, async (client) => {
    const { itemId } = await context.params;
    if (!isUuid(itemId)) throw new TaskError("NOT_FOUND", "This personal task is unavailable.", 404);

    const declaredLength = request.headers.get("content-length");
    if (declaredLength !== null && /^\d+$/.test(declaredLength) && Number(declaredLength) > PERSONAL_ATTACHMENT_MAX_BYTES + 262144) {
      throw new TaskError("INVALID_INPUT", "Each attachment must be 5 MB or smaller.", 413);
    }

    const form = await request.formData().catch(() => null);
    if (!form) throw new TaskError("INVALID_INPUT", "Send multipart form data with an attachment file.", 400);

    const requestId = form.get("requestId");
    const file = form.get("file");
    if (!isUuid(requestId)) throw new TaskError("INVALID_INPUT", "Invalid attachment upload request.", 400);
    if (!(file instanceof File)) throw new TaskError("INVALID_INPUT", "Choose an image or file to attach.", 400);
    if (file.size > PERSONAL_ATTACHMENT_MAX_BYTES) {
      throw new TaskError("INVALID_INPUT", "Each attachment must be 5 MB or smaller.", 413);
    }

    const bytes = Buffer.from(await file.arrayBuffer());
    return addTaskAttachment(client, itemId, requestId, {
      name: file.name,
      type: file.type,
      bytes,
    });
  });
}
