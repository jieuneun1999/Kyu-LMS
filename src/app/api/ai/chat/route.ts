import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { taskSnapshot } from "@/features/personal-tasks/client";
import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { grounded, planning } from "@/server/ai/assistant";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import { STUDY_DEADLINE_MS, STUDY_QUESTION_LIMIT } from "@/features/personal-tasks/study-chat";
import { readStudyContext, signStudyContext } from "@/server/ai/study-context";
import { withStudyCooldown } from "@/server/ai/study-cooldown";
import { n8nPlan } from "@/server/ai/n8n-answer";
import { classroomStudySource, isHiddenCourse } from "@/server/workspace-catalogue";
import { classroomPdfAllowed } from "@/server/integrations/google-classroom/pdf-policy";
import { readWorkspaceSnapshot } from "@/server/academic-snapshot";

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
        (body.courseId !== null && !isUuid(body.courseId)) || (body.lectureId !== undefined && !isUuid(body.lectureId)) ||
        (body.recordingId !== undefined && (!isUuid(body.recordingId) || body.lectureId === undefined))) throw new AcademicError("INVALID_INPUT", "Choose a mode and enter a question.", 400);

    let studyCourseId = body.courseId;
    if (body.courseId) {
      if (isHiddenCourse(ownerId, body.courseId)) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
      const course = await client.from("courses").select("id,provider,stale,external_course_id").eq("user_id", ownerId).eq("id", body.courseId).maybeSingle();
      if (course.error) throw new AcademicError("UNAVAILABLE", "Your course could not be read.");
      if (!course.data) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
      if (body.mode !== "plan" && !body.lectureId && !classroomPdfAllowed(ownerId, course.data.external_course_id)) {
        studyCourseId = classroomStudySource(ownerId, course.data) ?? body.courseId;
      }
    }
    if (body.mode === "plan") {
      const result = await client.rpc("m3a_academic_snapshot");
      if (result.error) throw new AcademicError("UNAVAILABLE", "Your coursework could not be read.");
      const snapshot = taskSnapshot(await readWorkspaceSnapshot(result.data, ownerId, client, signal));
      const { counts, lines, actions } = planning(snapshot, body.courseId, new Date());
      const summary = await n8nPlan(counts, signal);
      return { content: [...summary, ...lines].join("\n"), actions, basis: "Saved coursework and personal tasks" };
    }
    if (!body.courseId || !studyCourseId) throw new AcademicError("COURSE_REQUIRED", "Choose a course to use its materials.", 400);
    const scope = { ownerId, courseId: body.courseId, mode: body.mode } as const;
    const question = body.question.trim();
    const lectureId = body.lectureId;
    const contextToken = body.contextToken;
    try {
      return await withStudyCooldown(ownerId, async () => {
        if (isUuid(lectureId)) return askLecture(client, { owner: ownerId, courseId: scope.courseId, lectureId, recordingId: isUuid(body.recordingId) ? body.recordingId : undefined }, scope.mode, question, signal, deadline);
        if (knowledgeEnabled()) {
          const limit = await knowledge("rate", ownerId, {}, signal);
          if (!isObject(limit) || !limit.allowed) throw new AcademicError("RATE_LIMITED", "You’ve reached the question limit. Try again in a few minutes.", 429);
        }
        const previous = readStudyContext(contextToken, scope);
        const { sources, ...result } = await grounded(ownerId, scope.mode, studyCourseId, question, signal, previous ?? undefined, deadline);
        return { ...result, contextToken: sources.length ? signStudyContext(scope, question, result.content, sources) : undefined };
      });
    } catch (error) {
      if (signal.aborted) throw new AcademicError("STUDY_TIMEOUT", "Kyu ran out of time. Try sending your question again.");
      throw error;
    }
  });
}
