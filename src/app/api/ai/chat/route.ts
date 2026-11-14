import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { taskSnapshot } from "@/features/personal-tasks/client";
import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { grounded, planning } from "@/server/ai/assistant";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(75_000)]);
  return academicRequest(request, true, async (ownerId, client) => {
    const reader = request.body?.getReader();
    let json = "", size = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    if (reader) for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > 8192) { await reader.cancel(); throw new AcademicError("TOO_LARGE", "Keep your question under 1,500 characters.", 413); }
      json += decoder.decode(part.value, { stream: true });
    }
    let body: unknown;
    try { body = JSON.parse(json + decoder.decode()); } catch { body = null; }
    if (!isObject(body) || (body.mode !== "plan" && body.mode !== "learn" && body.mode !== "practice") ||
        typeof body.question !== "string" || !body.question.trim() || body.question.length > 1500 ||
        (body.courseId !== null && !isUuid(body.courseId))) throw new AcademicError("INVALID_INPUT", "Choose a mode and enter a question.", 400);

    if (body.courseId) {
      const course = await client.from("courses").select("id").eq("user_id", ownerId).eq("id", body.courseId).maybeSingle();
      if (course.error) throw new AcademicError("UNAVAILABLE", "Your course could not be read.");
      if (!course.data) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
    }
    if (knowledgeEnabled()) {
      const limit = await knowledge("rate", ownerId, {}, signal);
      if (!isObject(limit) || !limit.allowed) throw new AcademicError("RATE_LIMITED", "You’ve reached the question limit. Try again in a few minutes.", 429);
    }
    if (body.mode === "plan") {
      const result = await client.rpc("m3a_academic_snapshot");
      if (result.error) throw new AcademicError("UNAVAILABLE", "Your coursework could not be read.");
      return planning(taskSnapshot(result.data), body.courseId, new Date());
    }
    if (!body.courseId) throw new AcademicError("COURSE_REQUIRED", "Choose a course to use its materials.", 400);
    return grounded(ownerId, body.mode, body.courseId, body.question.trim(), signal);
  });
}
