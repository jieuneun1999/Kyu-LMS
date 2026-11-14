import { authenticatedStudent } from "@/server/auth/identity";
import { fetchCourseBridgeDocument, knowledge } from "@/server/ai/knowledge";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer" };

export async function GET(_request: Request, { params }: { params: Promise<{ itemId: string }> }) {
  const student = await authenticatedStudent();
  if (!student) return new Response("Sign in to open this source.", { status: 401, headers });
  const { itemId } = await params;
  if (!isUuid(itemId)) return new Response("Source unavailable.", { status: 404, headers });
  try {
    const source = await knowledge("citation", student.id, { itemId });
    if (!isObject(source) || !isUuid(source.accountId) || !isUuid(source.materialId) || typeof source.hash !== "string" ||
        typeof source.mimeType !== "string" || typeof source.title !== "string") throw new Error();
    const file = await fetchCourseBridgeDocument(student.id, source.accountId, source.materialId, source.hash, source.mimeType);
    const name = source.title.replace(/[^a-zA-Z0-9 ._-]/g, "_").slice(0, 160) || "course-material";
    const disposition = source.mimeType === "application/pdf" && file.subarray(0, 5).toString() === "%PDF-" ? "inline" : "attachment";
    return new Response(new Uint8Array(file), { headers: { ...headers, "Content-Type": source.mimeType, "Content-Disposition": `${disposition}; filename="${name}"` } });
  } catch {
    return new Response("Source unavailable.", { status: 404, headers });
  }
}
