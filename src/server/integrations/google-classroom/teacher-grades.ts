import "server-only";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import type { createClient } from "@/lib/supabase/server";
import { markClassroomCourseDue } from "@/server/sync/service";
import { isHiddenCourse, isHiddenProviderItem } from "@/server/workspace-catalogue";
import { googleConnection } from "./connection";
import { classroomTeacherSubmission, gradeValue, sendClassroomGrade } from "./grading-provider";
import { GoogleConnectionError } from "./oauth";
import { AcademicError } from "./request";
import { CLASSROOM_ENROLL_SCOPE, CLASSROOM_TEACHER_WORK_WRITE_SCOPE, classroomCapabilities } from "./scopes";
import { GoogleSubmissionProvider, ProviderError, courseworkPath, providerId, providerRecord } from "./submission-provider";

type Client = Awaited<ReturnType<typeof createClient>>;

async function teacherTarget(ownerId: string, client: Client, itemId: string, write: boolean) {
  const { data: item, error } = await client.from("academic_items").select("course_id,connected_account_id,external_id,external_post_id,stale")
    .eq("user_id", ownerId).eq("id", itemId).eq("provider", "google_classroom").eq("type", "assignment").maybeSingle();
  if (error) throw new AcademicError("UNAVAILABLE", "Kyu could not check this assignment.");
  if (!item?.course_id || item.stale || isHiddenProviderItem(ownerId, itemId) || isHiddenCourse(ownerId, item.course_id)) throw new AcademicError("NOT_FOUND", "This assignment is unavailable.", 404);
  const { data: course, error: courseError } = await client.from("courses")
    .select("connected_account_id,external_course_id,classroom_role,course_state,stale")
    .eq("user_id", ownerId).eq("id", item.course_id).eq("provider", "google_classroom").maybeSingle();
  if (courseError) throw new AcademicError("UNAVAILABLE", "Kyu could not check this class.");
  if (!course || course.stale || course.classroom_role !== "teacher" || course.course_state !== "ACTIVE") {
    throw new AcademicError("NOT_TEACHER", "Choose an active Google Classroom class you teach.", 403);
  }
  const connection = googleConnection();
  let grant;
  try {
    grant = await connection.accessGrant(ownerId);
  } catch (error) {
    if (error instanceof GoogleConnectionError) {
      throw new AcademicError("RECONNECT_REQUIRED", "Reconnect your teaching account to Google Classroom.", 409);
    }
    throw error;
  }
  if (grant.accountId !== course.connected_account_id || grant.accountId !== item.connected_account_id) throw new AcademicError("WRONG_ACCOUNT", "This class belongs to a different Google account.", 403);
  if (!classroomCapabilities(grant.scopes).teacherWork || (write && !grant.scopes.includes(CLASSROOM_TEACHER_WORK_WRITE_SCOPE))) {
    throw new AcademicError("TEACHER_PERMISSION_REQUIRED", "Allow Kyu to access your Google Classroom teaching work first.", 409);
  }
  const courseId = providerId(course.external_course_id);
  const workId = providerId(item.external_post_id);
  if (item.external_id !== JSON.stringify([courseId, workId])) {
    throw new AcademicError("NOT_FOUND", "This assignment is unavailable.", 404);
  }
  const provider = new GoogleSubmissionProvider(grant.accessToken);
  const path = courseworkPath(courseId, workId);
  const [nativeCourse, work] = await Promise.all([
    provider.request("classroom", `courses/${courseId}`),
    provider.request("classroom", path),
  ]);
  if (nativeCourse.id !== courseId || nativeCourse.courseState !== "ACTIVE" ||
    (nativeCourse.ownerId !== grant.sub && !await confirmsTeacher(provider, courseId))) {
    throw new AcademicError("NOT_TEACHER", "Google Classroom did not confirm your teaching access.", 403);
  }
  if (work.id !== workId || work.courseId !== courseId || work.state !== "PUBLISHED" || work.workType !== "ASSIGNMENT") {
    throw new AcademicError("NOT_FOUND", "Google Classroom could not confirm this assignment.", 404);
  }
  const url = new URL("https://classroom.google.com/");
  const candidate = typeof work.alternateLink === "string" && URL.canParse(work.alternateLink) ? new URL(work.alternateLink) : null;
  const classroomUrl = candidate?.origin === url.origin && !candidate.username && !candidate.password ? candidate.href : url.href;
  const maxPoints = gradeValue(work.maxPoints);
  return { connection, courseId, workId, path, provider, maxPoints, classroomUrl,
    canReadNames: grant.scopes.includes(CLASSROOM_ENROLL_SCOPE) || grant.scopes.includes("https://www.googleapis.com/auth/classroom.rosters.readonly"),
    canGrade: maxPoints !== null && maxPoints > 0 && work.associatedWithDeveloper === true &&
      grant.scopes.includes(CLASSROOM_TEACHER_WORK_WRITE_SCOPE) };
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
    throw new AcademicError("CLASSROOM_GRADE_UNAVAILABLE", "Google Classroom could not confirm this grading action. Check the assignment in Classroom.", 409);
  }
  throw new AcademicError("UNAVAILABLE", "Google Classroom could not be reached. Check the submitted work before trying again.");
}

export async function listClassroomTeacherSubmissions(ownerId: string, client: Client, itemId: string, pageToken: string | null) {
  try {
    const target = await teacherTarget(ownerId, client, itemId, false);
    const params = new URLSearchParams({ pageSize: "50" });
    if (pageToken) params.set("pageToken", pageToken);
    const list = await target.provider.request("classroom", `${target.path}/studentSubmissions?${params}`);
    const entries = list.studentSubmissions ?? [];
    if (!Array.isArray(entries) || entries.length > 50) throw new ProviderError(502);
    const submissions = entries.map(raw => ({ ...classroomTeacherSubmission(providerRecord(raw), target.courseId, target.workId),
      studentName: null as string | null }));
    if (target.canReadNames) {
      const rosterParams = new URLSearchParams({ pageSize: "100", fields: "students(courseId,userId,profile(id,name(fullName)))" });
      const roster = await target.provider.request("classroom", `courses/${target.courseId}/students?${rosterParams}`).catch(() => null);
      const names = new Map<string, string>();
      if (Array.isArray(roster?.students)) {
        for (const student of roster.students) {
          if (!isObject(student) || student.courseId !== target.courseId || typeof student.userId !== "string" ||
            !isObject(student.profile) || student.profile.id !== student.userId || !isObject(student.profile.name) ||
            typeof student.profile.name.fullName !== "string") continue;
          const name = student.profile.name.fullName.trim();
          if (name) names.set(student.userId, name.slice(0, 300));
        }
      }
      for (const submission of submissions) submission.studentName = names.get(submission.studentId) ?? null;
    }
    return {
      submissions,
      maxPoints: target.maxPoints,
      canGrade: target.canGrade,
      classroomUrl: target.classroomUrl,
      nextPageToken: typeof list.nextPageToken === "string" && list.nextPageToken.length <= 4096 ? list.nextPageToken : null,
    };
  } catch (error) {
    translate(error);
  }
}

export async function gradeClassroomAssignment(ownerId: string, client: Client, input: {
  itemId: string; studentId: string; submissionId: string; grade: number; expectedUpdatedAt: string;
}) {
  try {
    const target = await teacherTarget(ownerId, client, input.itemId, true);
    if (!target.canGrade) {
      throw new AcademicError("GRADE_IN_CLASSROOM", "Open Google Classroom to grade this assignment.", 409,
        { details: { classroomUrl: target.classroomUrl } });
    }
    const { supabaseUrl, serviceKey } = target.connection.config;
    const key = [target.courseId, target.workId, providerId(input.submissionId)].join(":");
    async function leaseCommand(lease?: string) {
      const response = await fetch(new URL("/rest/v1/rpc/kyu_classroom_grade_lease", supabaseUrl), {
        method: "POST", cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
        headers: {
          apikey: serviceKey, "Content-Type": "application/json",
          ...(serviceKey.startsWith("eyJ") ? { Authorization: `Bearer ${serviceKey}` } : {}),
        },
        body: JSON.stringify({ p_target: key, p_lease: lease ?? null }),
      });
      if (!response.ok) throw new AcademicError("UNAVAILABLE", "Kyu could not reserve the grading request.");
      return response.json() as Promise<unknown>;
    }

    const lease = await leaseCommand();
    if (!isUuid(lease)) throw new AcademicError("GRADE_BUSY", "A grading request is already in progress.", 409);
    try {
      const work = await target.provider.request("classroom", target.path);
      if (work.id !== target.workId || work.courseId !== target.courseId || work.state !== "PUBLISHED" ||
        work.workType !== "ASSIGNMENT" || work.associatedWithDeveloper !== true) {
        throw new AcademicError("GRADE_IN_CLASSROOM", "Open Google Classroom to grade this assignment.", 409,
          { details: { classroomUrl: target.classroomUrl } });
      }
      const maxPoints = gradeValue(work.maxPoints);
      if (maxPoints === null || maxPoints <= 0 || input.grade > maxPoints) {
        throw new AcademicError("INVALID_GRADE", "Enter a score within the assignment maximum.", 422);
      }
      const result = await sendClassroomGrade(target.provider, { ...target, submissionId: input.submissionId, studentId: input.studentId },
        input.grade, input.expectedUpdatedAt);
      if (result.status === "returned") {
        await markClassroomCourseDue(target.courseId, ownerId).catch(() => {});
        return result;
      }
      if (result.status === "existing_grade") {
        throw new AcademicError("GRADE_IN_CLASSROOM", "Open Google Classroom to change the existing grade.", 409,
          { details: { classroomUrl: target.classroomUrl } });
      }
      if (result.status === "changed") throw new AcademicError("SUBMISSION_CHANGED", "The submission or grade changed. Refresh before grading.", 409);
      if (result.status === "return_pending") {
        throw new AcademicError("GRADE_RETURN_PENDING", "Google saved the grade but has not confirmed return. Refresh or finish returning in Classroom.", 409);
      }
      throw new AcademicError("GRADE_UNCONFIRMED", "Google Classroom did not confirm the change. Check the assignment before retrying.", 503);
    } finally {
      await leaseCommand(lease).catch(() => {});
    }
  } catch (error) {
    translate(error);
  }
}
