import { authenticatedStudent } from "@/server/auth/identity";
import { createClient } from "@/lib/supabase/server";
import { taskRequest, TaskError } from "@/server/personal-tasks/http";
import { getTaskAttachment, removeTaskAttachment } from "@/server/personal-tasks/service";
import { isImageAttachment, isUuid } from "@/features/personal-tasks/contract";

type Context = { params: Promise<{ itemId: string; attachmentId: string }> };
export const runtime = "nodejs";

const SECURITY_HEADERS = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export async function GET(request: Request, context: Context) {
  const student = await authenticatedStudent();
  if (!student) {
    return new Response("Sign in to access task attachments.", { status: 401, headers: SECURITY_HEADERS });
  }
  const { itemId, attachmentId } = await context.params;
  if (!isUuid(itemId) || !isUuid(attachmentId)) {
    return new Response("Attachment unavailable.", { status: 404, headers: SECURITY_HEADERS });
  }
  try {
    const attachment = await getTaskAttachment(await createClient(), itemId, attachmentId);
    if (!attachment) {
      return new Response("Attachment unavailable.", { status: 404, headers: SECURITY_HEADERS });
    }
    const wantInline = new URL(request.url).searchParams.get("disposition") === "inline";
    const disposition = wantInline && isImageAttachment(attachment.mime_type) ? "inline" : "attachment";
    const safeDownloadName =
      attachment.file_name.replace(/[^a-zA-Z0-9 ._-]/g, "_").slice(0, 160) || "attachment";
    return new Response(new Uint8Array(attachment.bytes), {
      headers: {
        ...SECURITY_HEADERS,
        "Content-Type": attachment.mime_type,
        "Content-Disposition": `${disposition}; filename="${safeDownloadName}"`,
      },
    });
  } catch {
    return new Response("Attachment unavailable.", { status: 404, headers: SECURITY_HEADERS });
  }
}

export function DELETE(request: Request, context: Context) {
  return taskRequest(request, true, async (client) => {
    const { itemId, attachmentId } = await context.params;
    if (!isUuid(itemId) || !isUuid(attachmentId)) {
      throw new TaskError("NOT_FOUND", "Attachment unavailable.", 404);
    }
    return removeTaskAttachment(client, itemId, attachmentId);
  });
}
