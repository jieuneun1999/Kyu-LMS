import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { taskSnapshot } from "@/features/personal-tasks/client";
import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { grounded, planning } from "@/server/ai/assistant";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import { STUDY_DEADLINE_MS, STUDY_QUESTION_LIMIT } from "@/features/personal-tasks/study-chat";
import { readStudyContext, signStudyContext } from "@/server/ai/study-context";
import { classroomStudySource, isHiddenCourse, visibleCatalogue } from "@/server/workspace-catalogue";

import { askLecture } from "@/server/lectures/study";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const deadline = Date.now() + STUDY_DEADLINE_MS;
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(STUDY_DEADLINE_MS)]);
  return academicRequest(request, true, async (ownerId, client) => {
    const reader = request.body?.getReader();
    let json = "", size = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    if (reader) for (;;) {
      const part = await reader.read();
      if (part.done) break;
      size += part.value.length;
      if (size > 32_000) { await reader.cancel(); throw new AcademicError("TOO_LARGE", "Keep your question under 1,500 characters.", 413); }
      json += decoder.decode(part.value, { stream: true });
    }
    let body: unknown;
    try { body = JSON.parse(json + decoder.decode()); } catch { body = null; }
    if (!isObject(body) || (body.mode !== "plan" && body.mode !== "learn" && body.mode !== "practice") ||
        typeof body.question !== "string" || !body.question.trim() || body.question.length > STUDY_QUESTION_LIMIT ||
        (body.courseId !== null && !isUuid(body.courseId)) || (body.lectureId !== undefined && !isUuid(body.lectureId))) throw new AcademicError("INVALID_INPUT", "Choose a mode and enter a question.", 400);

    let studyCourseId = body.courseId;
    if (body.courseId) {
      if (isHiddenCourse(ownerId, body.courseId)) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
      const course = await client.from("courses").select("id,provider,stale").eq("user_id", ownerId).eq("id", body.courseId).maybeSingle();
      if (course.error) throw new AcademicError("UNAVAILABLE", "Your course could not be read.");
      if (!course.data) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
      if (body.mode !== "plan" && !body.lectureId) studyCourseId = classroomStudySource(ownerId, course.data) ?? body.courseId;
    }
    if (body.mode === "plan") {
      const result = await client.rpc("m3a_academic_snapshot");
      if (result.error) throw new AcademicError("UNAVAILABLE", "Your coursework could not be read.");
      return planning(taskSnapshot(visibleCatalogue(result.data, ownerId)), body.courseId, new Date());
    }
    if (!body.courseId || !studyCourseId) throw new AcademicError("COURSE_REQUIRED", "Choose a course to use its materials.", 400);
    const scope = { ownerId, courseId: body.courseId, mode: body.mode } as const;
    const question = body.question.trim();
    try {
      if (isUuid(body.lectureId)) return await askLecture(client, { owner: ownerId, courseId: body.courseId, lectureId: body.lectureId }, body.mode, question, signal, deadline);
      if (knowledgeEnabled()) {
        const limit = await knowledge("rate", ownerId, {}, signal);
        if (!isObject(limit) || !limit.allowed) throw new AcademicError("RATE_LIMITED", "You’ve reached the question limit. Try again in a few minutes.", 429);
      }
      const previous = readStudyContext(body.contextToken, scope);
      const { sources, ...result } = await grounded(ownerId, body.mode, studyCourseId, question, signal, previous ?? undefined, deadline);
      return { ...result, contextToken: sources.length ? signStudyContext(scope, question, result.content, sources) : undefined };
    } catch (error) {
      if (signal.aborted) throw new AcademicError("STUDY_TIMEOUT", "Kyu ran out of time. Try sending your question again.");
      throw error;
    }
  });
}
