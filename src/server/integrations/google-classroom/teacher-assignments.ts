import "server-only";
import { createHash } from "node:crypto";
import { isObject } from "@/features/personal-tasks/contract";
import type { createClient } from "@/lib/supabase/server";
import { classroomDue, type TeacherAssignmentDraft, type TeacherAssignmentReceipt } from "@/features/teaching/assignment-draft";
import { googleConnection } from "./connection";
import { GoogleConnectionError } from "./oauth";
import { AcademicError } from "./request";
import { CLASSROOM_TEACHER_WORK_WRITE_SCOPE } from "./scopes";
import { GoogleSubmissionProvider, ProviderError, courseworkPath, providerId } from "./submission-provider";
import { markClassroomCourseDue } from "@/server/sync/service";

export async function createTeacherAssignment(owner: string, client: Awaited<ReturnType<typeof createClient>>,
  draft: TeacherAssignmentDraft, requestId: string): Promise<TeacherAssignmentReceipt> {
  const { data: course, error } = await client.from("courses")
    .select("external_course_id,connected_account_id,classroom_role,stale")
    .eq("id", draft.courseId).eq("user_id", owner).eq("provider", "google_classroom").maybeSingle();
  if (error) throw new AcademicError("UNAVAILABLE", "Your classes could not be checked. Try again.");
  if (!course || course.stale || course.classroom_role !== "teacher") {
    throw new AcademicError("NOT_TEACHER", "Choose a Google Classroom class you teach.", 403);
  }
  const courseId = providerId(course.external_course_id);

  const connection = googleConnection();
  let grant;
  try {
    grant = await connection.accessGrant(owner);
  } catch (failure) {
    if (failure instanceof GoogleConnectionError) {
      throw new AcademicError("RECONNECT_REQUIRED", "Reconnect Google Classroom as a teacher to post assignments.", 409);
    }
    throw failure;
  }
  if (grant.accountId !== course.connected_account_id) {
    throw new AcademicError("WRONG_ACCOUNT", "This class belongs to a different Google account.", 403);
  }
  if (!grant.scopes.includes(CLASSROOM_TEACHER_WORK_WRITE_SCOPE)) {
    throw new AcademicError("TEACHER_PERMISSION_REQUIRED", "Allow Kyu to post assignments in Google Classroom first.", 409);
  }

  const provider = new GoogleSubmissionProvider(grant.accessToken);
  const draftHash = createHash("sha256").update(JSON.stringify(draft)).digest("hex");
  const { supabaseUrl, serviceKey } = connection.config;
  const postRequest = async (action: "reserve" | "record" | "reject", workId?: string) => {
    const response = await fetch(new URL("/rest/v1/rpc/kyu_classroom_teacher_post_request", supabaseUrl), {
      method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000),
      headers: { apikey: serviceKey, "Content-Type": "application/json",
        ...(serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${serviceKey}` } : {}) },
      body: JSON.stringify({ p_action: action, p_owner: owner, p_course: draft.courseId,
        p_request: requestId, p_hash: draftHash, p_work_id: workId ?? null }),
    });
    const result: unknown = response.ok ? await response.json() : null;
    if (!isObject(result)) throw new AcademicError("POST_STATUS_UNAVAILABLE", "Kyu could not save this posting request. Try again shortly.", 503);
    return result;
  };
  try {
    const request = await postRequest("reserve");
    if (request.status === "denied") throw new AcademicError("NOT_TEACHER", "Choose a Google Classroom class you teach.", 403);
    if (request.status === "conflict") throw new AcademicError("POST_CHANGED", "Reopen the form to post a changed assignment.", 409);
    if (request.status !== "reserved" && request.status !== "posted") {
      throw new AcademicError("POST_UNCONFIRMED", "Check the assignment in Google Classroom before creating another post.", 409);
    }
    let workId: string;
    if (request.status === "posted") {
      workId = providerId(request.workId);
    } else {
      try {
        workId = providerId((await provider.post(`courses/${courseId}/courseWork`, {
          title: draft.title,
          ...(draft.description ? { description: draft.description } : {}),
          ...classroomDue(draft.dueAt),
          ...(draft.maxPoints !== null ? { maxPoints: draft.maxPoints } : {}),
          workType: "ASSIGNMENT",
          state: "PUBLISHED",
        })).id);
      } catch (error) {
        if (error instanceof ProviderError && [400, 401, 403, 404].includes(error.status)) {
          await postRequest("reject").catch(() => null);
        }
        throw error;
      }
      const recorded = await postRequest("record", workId);
      if (recorded.status !== "posted" || recorded.workId !== workId) {
        throw new AcademicError("POST_UNCONFIRMED", "Check the assignment in Google Classroom before creating another post.", 502);
      }
    }
    const saved = await provider.request("classroom", courseworkPath(courseId, workId));
    if (saved.id !== workId || saved.courseId !== courseId || saved.workType !== "ASSIGNMENT" ||
      saved.state !== "PUBLISHED" || saved.associatedWithDeveloper !== true) {
      throw new AcademicError("UNCONFIRMED", "Google Classroom did not confirm the assignment. Check the class before posting again.", 502);
    }
    await markClassroomCourseDue(courseId, owner);
    return {
      courseId: draft.courseId, workId, title: draft.title,
      alternateLink: typeof saved.alternateLink === "string" && saved.alternateLink.startsWith("https://classroom.google.com/")
        ? saved.alternateLink : null,
    };
  } catch (failure) {
    if (failure instanceof AcademicError) throw failure;
    if (failure instanceof ProviderError) {
      if (failure.status === 401) throw new AcademicError("RECONNECT_REQUIRED", "Reconnect Google Classroom as a teacher to post assignments.", 409);
      if (failure.status === 403) throw new AcademicError("GOOGLE_DENIED", "Google Classroom did not allow this post. Check that you teach this class.", 403);
      if (failure.status === 400) throw new AcademicError("INVALID_INPUT", "Google Classroom rejected these details. Check the title and due date.", 400);
    }
    throw new AcademicError("UNAVAILABLE", "Google Classroom could not be reached. Check the class before posting again.");
  }
}
