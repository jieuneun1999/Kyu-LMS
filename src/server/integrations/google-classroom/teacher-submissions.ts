import "server-only";
import { isObject } from "@/features/personal-tasks/contract";
import type { createClient } from "@/lib/supabase/server";
import { isHiddenCourse, isHiddenProviderItem } from "@/server/workspace-catalogue";
import { googleConnection } from "./connection";
import { kyuStudentNames, nameSubmissions } from "./kyu-student-names";
import { GoogleConnectionError } from "./oauth";
import { AcademicError } from "./request";
import { CLASSROOM_ENROLL_SCOPE, CLASSROOM_ROSTER_READ_SCOPE, classroomCapabilities } from "./scopes";
import { GoogleSubmissionProvider, ProviderError, courseworkPath, providerId, providerRecord } from "./submission-provider";
import { classroomCourseSubmissions, classroomStudentNames, classroomTeacherSubmission } from "./teacher-submission-reader";

/** Classroom questions are stored as activities. Students turn both kinds in, so both are listed. */
const WORK_ITEM_TYPES = ["assignment", "activity"];
const WORK_TYPES = ["ASSIGNMENT", "SHORT_ANSWER_QUESTION", "MULTIPLE_CHOICE_QUESTION"];

type Client = Awaited<ReturnType<typeof createClient>>;

/** Checks Kyu's record of the class and the professor's grant. Callers still confirm the class with Google. */
async function teacherCourse(ownerId: string, client: Client, kyuCourseId: string) {
  if (isHiddenCourse(ownerId, kyuCourseId)) throw new AcademicError("NOT_FOUND", "This class is unavailable.", 404);
  const { data: course, error: courseError } = await client.from("courses")
    .select("connected_account_id,external_course_id,classroom_role,course_state,stale")
    .eq("user_id", ownerId).eq("id", kyuCourseId).eq("provider", "google_classroom").maybeSingle();
  if (courseError) throw new AcademicError("UNAVAILABLE", "Kyu could not check this class.");
  if (!course || course.stale || course.classroom_role !== "teacher" || course.course_state !== "ACTIVE") {
    throw new AcademicError("NOT_TEACHER", "Choose an active Google Classroom class you teach.", 403);
  }
  let grant;
  try {
    grant = await googleConnection().accessGrant(ownerId);
  } catch (error) {
    if (error instanceof GoogleConnectionError) {
      throw new AcademicError("RECONNECT_REQUIRED", "Reconnect your teaching account to Google Classroom.", 409);
    }
    throw error;
  }
  if (grant.accountId !== course.connected_account_id) throw new AcademicError("WRONG_ACCOUNT", "This class belongs to a different Google account.", 403);
  if (!classroomCapabilities(grant.scopes).teacherWork) {
    throw new AcademicError("TEACHER_PERMISSION_REQUIRED", "Allow Kyu to access your Google Classroom teaching work first.", 409);
  }
  return {
    grant, courseId: providerId(course.external_course_id), provider: new GoogleSubmissionProvider(grant.accessToken),
    canReadNames: grant.scopes.includes(CLASSROOM_ENROLL_SCOPE) || grant.scopes.includes(CLASSROOM_ROSTER_READ_SCOPE),
  };
}

async function requireNativeTeacher(provider: GoogleSubmissionProvider, courseId: string, sub: string) {
  const native = await provider.request("classroom", `courses/${courseId}`);
  if (native.id !== courseId || native.courseState !== "ACTIVE" || (native.ownerId !== sub && !await confirmsTeacher(provider, courseId))) {
    throw new AcademicError("NOT_TEACHER", "Google Classroom did not confirm your teaching access.", 403);
  }
}

/** Only for a class Google has confirmed this professor teaches: Kyu's own names are added without a class-list grant. */
async function withStudentNames<T extends { studentId: string }>(
  target: { canReadNames: boolean; provider: GoogleSubmissionProvider; courseId: string }, rows: T[],
) {
  return nameSubmissions(rows, {
    google: target.canReadNames ? await classroomStudentNames(target.provider, target.courseId) : null,
    canReadNames: target.canReadNames,
    kyu: missing => kyuStudentNames(target.courseId, missing),
  });
}

async function teacherTarget(ownerId: string, client: Client, itemId: string) {
  const { data: item, error } = await client.from("academic_items").select("course_id,connected_account_id,external_id,external_post_id,stale")
    .eq("user_id", ownerId).eq("id", itemId).eq("provider", "google_classroom").in("type", WORK_ITEM_TYPES).maybeSingle();
  if (error) throw new AcademicError("UNAVAILABLE", "Kyu could not check this assignment.");
  if (!item?.course_id || item.stale || isHiddenProviderItem(ownerId, itemId) || isHiddenCourse(ownerId, item.course_id)) throw new AcademicError("NOT_FOUND", "This assignment is unavailable.", 404);
  const { grant, courseId, provider, canReadNames } = await teacherCourse(ownerId, client, item.course_id);
  if (grant.accountId !== item.connected_account_id) throw new AcademicError("WRONG_ACCOUNT", "This class belongs to a different Google account.", 403);
  const workId = providerId(item.external_post_id);
  if (item.external_id !== JSON.stringify([courseId, workId])) {
    throw new AcademicError("NOT_FOUND", "This assignment is unavailable.", 404);
  }
  const path = courseworkPath(courseId, workId);
  const [work] = await Promise.all([
    provider.request("classroom", path),
    requireNativeTeacher(provider, courseId, grant.sub),
  ]);
  if (work.id !== workId || work.courseId !== courseId || work.state !== "PUBLISHED" || !WORK_TYPES.includes(String(work.workType))) {
    throw new AcademicError("NOT_FOUND", "Google Classroom could not confirm this assignment.", 404);
  }
  const url = new URL("https://classroom.google.com/");
  const candidate = typeof work.alternateLink === "string" && URL.canParse(work.alternateLink) ? new URL(work.alternateLink) : null;
  const classroomUrl = candidate?.origin === url.origin && !candidate.username && !candidate.password ? candidate.href : url.href;
  return { courseId, workId, path, provider, classroomUrl, canReadNames };
}

async function confirmsTeacher(provider: GoogleSubmissionProvider, courseId: string) {
  const params = new URLSearchParams({ teacherId: "me", courseStates: "ACTIVE", fields: "courses(id),nextPageToken", pageSize: "100" });
  for (let page = 0; page < 4; page++) {
    const { courses, nextPageToken } = await provider.request("classroom", `courses?${params}`);
    if (Array.isArray(courses) && courses.some(course => isObject(course) && course.id === courseId)) return true;
    if (typeof nextPageToken !== "string" || nextPageToken.length > 4096) break;
    params.set("pageToken", nextPageToken);
  }
  return false;
}

function translate(error: unknown): never {
  if (error instanceof AcademicError) throw error;
  if (error instanceof ProviderError && [401, 403, 404, 409].includes(error.status)) {
    throw new AcademicError("CLASSROOM_SUBMISSIONS_UNAVAILABLE", "Google Classroom could not share these submissions. Check the class in Classroom.", 409);
  }
  throw new AcademicError("UNAVAILABLE", "Google Classroom could not be reached. Try again.");
}

export async function listClassroomTeacherSubmissions(ownerId: string, client: Client, itemId: string, pageToken: string | null) {
  try {
    const target = await teacherTarget(ownerId, client, itemId);
    const params = new URLSearchParams({ pageSize: "50" });
    if (pageToken) params.set("pageToken", pageToken);
    const list = await target.provider.request("classroom", `${target.path}/studentSubmissions?${params}`);
    const entries = list.studentSubmissions ?? [];
    if (!Array.isArray(entries) || entries.length > 50) throw new ProviderError(502);
    const rows = entries.map(raw => classroomTeacherSubmission(providerRecord(raw), target.courseId, target.workId));
    return {
      ...await withStudentNames(target, rows),
      classroomUrl: target.classroomUrl,
      nextPageToken: typeof list.nextPageToken === "string" && list.nextPageToken.length <= 4096 ? list.nextPageToken : null,
    };
  } catch (error) {
    translate(error);
  }
}

/** Every submission in one class, for the class page and Home. Attached files stay on the activity page. */
export async function listClassroomCourseSubmissions(ownerId: string, client: Client, kyuCourseId: string) {
  try {
    const target = await teacherCourse(ownerId, client, kyuCourseId);
    const { data: items, error } = await client.from("academic_items").select("id,external_post_id")
      .eq("user_id", ownerId).eq("course_id", kyuCourseId).eq("connected_account_id", target.grant.accountId)
      .eq("provider", "google_classroom").in("type", WORK_ITEM_TYPES).eq("stale", false);
    if (error) throw new AcademicError("UNAVAILABLE", "Kyu could not check this class's assignments.");
    const itemByWork = new Map<string, string>();
    for (const item of items ?? []) {
      if (item.external_post_id && !isHiddenProviderItem(ownerId, item.id)) itemByWork.set(item.external_post_id, item.id);
    }
    await requireNativeTeacher(target.provider, target.courseId, target.grant.sub);
    const { submissions, complete } = itemByWork.size
      ? await classroomCourseSubmissions(target.provider, target.courseId, new Set(itemByWork.keys()))
      : { submissions: [], complete: true };
    const rows = submissions.map(({ workId, ...row }) => ({ ...row, itemId: itemByWork.get(workId) ?? null }));
    return { ...await withStudentNames(target, rows), complete };
  } catch (error) {
    translate(error);
  }
}
