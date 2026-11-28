import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { classroomDue, type TeacherAssignmentDraft, type TeacherAssignmentReceipt } from "@/features/teaching/assignment-draft";
import { googleConnection } from "./connection";
import { GoogleConnectionError } from "./oauth";
import { AcademicError } from "./request";
import { CLASSROOM_TEACHER_WORK_WRITE_SCOPE } from "./scopes";
import { GoogleSubmissionProvider, ProviderError, courseworkPath, providerId, providerRecord } from "./submission-provider";
import { markClassroomCourseDue } from "@/server/sync/service";

const RETRY_WINDOW_MS = 15 * 60_000;

/** A Kyu-created post Google already holds for this draft, so a retried request does not publish twice. */
async function recentDuplicate(provider: GoogleSubmissionProvider, courseId: string, draft: TeacherAssignmentDraft) {
  const query = new URLSearchParams({ courseWorkStates: "PUBLISHED", orderBy: "updateTime desc", pageSize: "30" });
  const body = await provider.request("classroom", `courses/${courseId}/courseWork?${query}`);
  const rows = Array.isArray(body.courseWork) ? body.courseWork.map(providerRecord) : [];
  return rows.find(row => row.associatedWithDeveloper === true && row.title === draft.title &&
    (row.description ?? "") === draft.description && typeof row.creationTime === "string" &&
    Date.now() - Date.parse(row.creationTime) < RETRY_WINDOW_MS);
}

export async function createTeacherAssignment(owner: string, client: Awaited<ReturnType<typeof createClient>>,
  draft: TeacherAssignmentDraft): Promise<TeacherAssignmentReceipt> {
  const { data: course, error } = await client.from("courses")
    .select("external_course_id,connected_account_id,classroom_role,stale")
    .eq("id", draft.courseId).eq("user_id", owner).eq("provider", "google_classroom").maybeSingle();
  if (error) throw new AcademicError("UNAVAILABLE", "Your classes could not be checked. Try again.");
  if (!course || course.stale || course.classroom_role !== "teacher") {
    throw new AcademicError("NOT_TEACHER", "Choose a Google Classroom class you teach.", 403);
  }
  const courseId = providerId(course.external_course_id);

  let grant;
  try {
    grant = await googleConnection().accessGrant(owner);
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
  try {
    const existing = await recentDuplicate(provider, courseId, draft);
    const workId = existing ? providerId(existing.id) : providerId((await provider.post(`courses/${courseId}/courseWork`, {
      title: draft.title,
      ...(draft.description ? { description: draft.description } : {}),
      ...classroomDue(draft.dueAt),
      ...(draft.maxPoints !== null ? { maxPoints: draft.maxPoints } : {}),
      workType: "ASSIGNMENT",
      state: "PUBLISHED",
    })).id);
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
