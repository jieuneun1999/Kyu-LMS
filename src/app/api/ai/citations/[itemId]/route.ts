import { authenticatedStudent } from "@/server/auth/identity";
import { knowledge, parseDocumentSource, readDocumentSource, revokeGoogleAccess, type GoogleRevocationState } from "@/server/ai/knowledge";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { isHiddenProviderItem } from "@/server/workspace-catalogue";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };

const REVOCATION_STATES: Record<string, GoogleRevocationState> = {
  ACCESS_REQUIRED: "inaccessible",
  AWAITING_PERMISSION: "awaiting_permission",
  SOURCE_CHANGED: "superseded",
  UNSUPPORTED: "unsupported",
};

export async function GET(request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const student = await authenticatedStudent();
  if (!student) return new Response("Sign in to open this source.", { status: 401, headers });
  const { itemId } = await params;
  if (!isUuid(itemId) || isHiddenProviderItem(student.id, itemId)) return new Response("Source unavailable.", { status: 404, headers });

  let document: ReturnType<typeof parseDocumentSource> = null;
  try {
    const source = await knowledge("citation", student.id, { itemId }, request.signal);
    document = parseDocumentSource(source);
    if (!document || !isObject(source) || typeof source.title !== "string") throw new Error("UNAVAILABLE");
    const file = await readDocumentSource(student.id, document, request.signal);
    const name = source.title.replace(/[^a-zA-Z0-9 ._-]/g, "_").slice(0, 160) || "course-material";
    const disposition = document.mimeType === "application/pdf" && file.subarray(0, 5).toString() === "%PDF-" ? "inline" : "attachment";
    return new Response(new Uint8Array(file), { headers: { ...headers, "Content-Type": document.mimeType, "Content-Disposition": `${disposition}; filename="${name}"` } });
  } catch (error) {
    if (document?.provider === "google_classroom" && error instanceof Error && Object.hasOwn(REVOCATION_STATES, error.message)) {
      await revokeGoogleAccess(student.id, {
        itemId,
        accountId: document.accountId,
        state: REVOCATION_STATES[error.message],
        failureCode: error.message,
      }, request.signal).catch(() => {});
    }
    return new Response("Source unavailable.", { status: 404, headers });
  }
}
