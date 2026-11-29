import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { taskSnapshot } from "@/features/personal-tasks/client";
import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { grounded, parseCourseDiagnostics, planning, totalDiagnosticsSources } from "@/server/ai/assistant";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import { STUDY_DEADLINE_MS, STUDY_QUESTION_LIMIT } from "@/features/personal-tasks/study-chat";
import { readStudyContext, signStudyContext } from "@/server/ai/study-context";
import { withStudyCooldown } from "@/server/ai/study-cooldown";
import { planFocus } from "@/features/personal-tasks/assistant-voice";
import { classroomStudySource, isHiddenCourse } from "@/server/workspace-catalogue";
import { readWorkspaceSnapshot } from "@/server/academic-snapshot";

import { askLecture } from "@/server/lectures/study";
import { chooseStudyCourse } from "@/server/ai/course-resolver";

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
        (body.recordingId !== undefined && (!isUuid(body.recordingId) || body.lectureId === undefined)) ||
        (body.lastCourseId !== undefined && body.lastCourseId !== null && !isUuid(body.lastCourseId))) throw new AcademicError("INVALID_INPUT", "Choose a mode and enter a question.", 400);

    let courseMeta: { id: string; provider: string; stale: boolean; external_course_id: string } | null = null;
    if (body.courseId) {
      if (isHiddenCourse(ownerId, body.courseId)) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
      const course = await client.from("courses").select("id,provider,stale,external_course_id").eq("user_id", ownerId).eq("id", body.courseId).maybeSingle();
      if (course.error) throw new AcademicError("UNAVAILABLE", "Your course could not be read.");
      if (!course.data) throw new AcademicError("NOT_FOUND", "That course is unavailable.", 404);
      courseMeta = course.data;
    }
    if (body.mode === "plan") {
      const result = await client.rpc("m3a_academic_snapshot");
      if (result.error) throw new AcademicError("UNAVAILABLE", "Your coursework could not be read.");
      const snapshot = taskSnapshot(await readWorkspaceSnapshot(result.data, ownerId, client, signal));
      const { content, actions } = planning(snapshot, body.courseId, new Date(), planFocus(body.question));
      return { status: "grounded_answer" as const, content, actions, basis: "Saved coursework and personal tasks" };
    }
    // Without a course context, pick the course the question is about instead of asking the student to choose one.
    if (!courseMeta) {
      const enrolled = await client.from("courses").select("id,name,code,provider,stale,external_course_id")
        .eq("user_id", ownerId).eq("stale", false).in("provider", ["google_classroom", "simulated_lms"]);
      if (enrolled.error) throw new AcademicError("UNAVAILABLE", "Your courses could not be read.");
      const candidates = (enrolled.data ?? []).filter(course => !isHiddenCourse(ownerId, course.id));
      if (!candidates.length) {
        return { status: "grounded_answer" as const, outcome: "clarify", actions: [],
          content: "You don’t have any classes in Kyu yet. Join one from Settings and I’ll be able to help with its materials. I can still check your deadlines or add a reminder for you." };
      }
      const choice = await chooseStudyCourse(body.question, candidates,
        isUuid(body.lastCourseId) ? body.lastCourseId : null,
        async courseId => {
          if (!knowledgeEnabled()) return false;
          const diagnostics = parseCourseDiagnostics(await knowledge("course_diagnostics", ownerId, { courseId }, signal));
          return !!diagnostics && diagnostics.counts.indexed > 0;
        });
      if (choice.kind === "clarify") {
        const names = choice.courses.slice(0, 8).map(course => course.name);
        const options = names.length > 1 ? `${names.slice(0, -1).join(", ")} or ${names.at(-1)}` : names[0];
        return { status: "grounded_answer" as const, outcome: "clarify", actions: [],
          content: `Happy to help with that! Which class is it for? You can just name it, like ${options}.` };
      }
      courseMeta = candidates.find(course => course.id === choice.courseId) ?? null;
    }
    if (!courseMeta) throw new AcademicError("COURSE_REQUIRED", "Mention the class your question is about.", 400);
    const scope = { ownerId, courseId: courseMeta.id, mode: body.mode } as const;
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

        let studyCourseId = courseMeta.id;
        let effectiveProvider = courseMeta.provider;
        if (courseMeta.provider === "google_classroom") {
          const legacyStudyCourseId = classroomStudySource(ownerId, courseMeta);
          if (legacyStudyCourseId && knowledgeEnabled()) {
            const nativeDiagnostics = parseCourseDiagnostics(
              await knowledge("course_diagnostics", ownerId, { courseId: courseMeta.id }, signal).catch(() => null),
            );
            if (!nativeDiagnostics || totalDiagnosticsSources(nativeDiagnostics.counts) === 0) {
              studyCourseId = legacyStudyCourseId;
              effectiveProvider = "simulated_lms";
            }
          }
        }

        const previous = readStudyContext(contextToken, scope, {
          allowModeTransition: true,
          allowFreeform: effectiveProvider === "google_classroom" || effectiveProvider === "simulated_lms",
        });
        const { sources, ...result } = await grounded(
          ownerId,
          scope.mode,
          studyCourseId,
          question,
          signal,
          previous ?? undefined,
          deadline,
          { provider: effectiveProvider, externalCourseId: courseMeta.external_course_id, stale: courseMeta.stale },
        );
        return { ...result, courseId: scope.courseId,
          contextToken: sources.length ? signStudyContext(scope, question, result.content, sources) : undefined };
      });
    } catch (error) {
      if (signal.aborted) {
        throw new AcademicError("STUDY_TIMEOUT", "Kyu ran out of time. Try sending your question again.", 503, {
          aiStatus: "model_unavailable",
        });
      }
      throw error;
    }
  });
}
