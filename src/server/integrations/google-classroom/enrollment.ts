import "server-only";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { createClient } from "@/lib/supabase/server";
import { markAccountDue, syncConnectedAccount } from "@/server/sync/service";
import { isHiddenCourse } from "@/server/workspace-catalogue";
import { googleConnection } from "./connection";
import { classroomJoinCode, enrollClassroomStudent } from "./enrollment-provider";
import { classroomEnrollmentCommand, classroomEnrollmentKey, enrollmentDigest } from "./enrollment-registry";
import { GoogleConnectionError, hasStudentReadScopes } from "./oauth";
import { AcademicError } from "./request";
import { CLASSROOM_ENROLL_SCOPE } from "./scopes";
import { GoogleSubmissionProvider, providerId } from "./submission-provider";

type Client = Awaited<ReturnType<typeof createClient>>;
type ReturnTo = "connect" | "settings" | "courses";
type JoinRequest = { joinCode: string; returnTo: ReturnTo; courseId?: string; accountId?: string };

function fallback() {
  return new AcademicError("CLASSROOM_JOIN_FALLBACK", "Kyu could not join this class. Open Google Classroom to enter your class code.", 409);
}

export async function joinGoogleClass(userId: string, client: Client, request: JoinRequest) {
  const joinCode = classroomJoinCode(request.joinCode);
  if (!joinCode) throw new AcademicError("INVALID_CLASS_CODE", "Enter the Google Classroom code from your instructor.", 400);
  const key = classroomEnrollmentKey();
  if (!key) throw fallback();
  const connection = googleConnection();
  const registry = (action: Parameters<typeof classroomEnrollmentCommand>[2], args?: Record<string, unknown>) =>
    classroomEnrollmentCommand(connection.config, userId, action, args);
  const claim = await registry(request.accountId ? "resume" : "claim").catch(() => null);
  if (isObject(claim) && claim.status === "rate_limited") {
    throw new AcademicError("CLASSROOM_JOIN_RATE_LIMIT", "Too many attempts. Wait a few minutes before trying again.", 429);
  }
  if (isObject(claim) && claim.status === "busy") {
    throw new AcademicError("CLASSROOM_JOIN_BUSY", "A join request is already running. Give it a moment.", 409);
  }
  if (!isObject(claim) || !isUuid(claim.lease)) throw fallback();
  try {
    const digest = enrollmentDigest(key, joinCode);
    const resolve = () => registry("resolve", { digest, keyVersion: key.version });
    const match = await resolve();
    if (!isObject(match) || !isUuid(match.teacherId) || !isUuid(match.accountId) ||
      typeof match.courseId !== "string" || (request.courseId && match.courseId !== request.courseId)) throw fallback();
    const courseId = providerId(match.courseId);

    let student;
    try {
      student = await connection.accessGrant(userId);
    } catch (error) {
      if (!(error instanceof GoogleConnectionError) || error.code !== "RECONNECT_REQUIRED") throw error;
    }
    if (request.accountId && student?.accountId !== request.accountId) throw fallback();
    if (!student?.scopes.includes(CLASSROOM_ENROLL_SCOPE) || !hasStudentReadScopes(student.scopes)) {
      if (request.courseId) throw fallback();
      const authorization = await connection.begin(userId, "enroll", { joinCode, courseId, returnTo: request.returnTo });
      return { status: "consent" as const, authorization, secure: connection.config.origin.startsWith("https:") };
    }

    const teacher = await connection.accessGrant(match.teacherId);
    if (teacher.accountId !== match.accountId) throw fallback();
    const course = await new GoogleSubmissionProvider(teacher.accessToken).request("classroom", `courses/${courseId}`);
    const currentCode = classroomJoinCode(course.enrollmentCode);
    if (course.id !== courseId || course.ownerId !== teacher.sub || course.courseState !== "ACTIVE" ||
      !currentCode || enrollmentDigest(key, currentCode) !== digest) throw fallback();
    const activeStudent = await connection.accessGrant(userId);
    if (activeStudent.accountId !== student.accountId || activeStudent.sub !== student.sub ||
      !activeStudent.scopes.includes(CLASSROOM_ENROLL_SCOPE)) throw fallback();

    let membership;
    try {
      membership = await enrollClassroomStudent(
        new GoogleSubmissionProvider(activeStudent.accessToken), courseId, activeStudent.sub, joinCode,
        async () => {
          const current = await resolve();
          if (!isObject(current) || current.courseId !== courseId || current.accountId !== match.accountId) throw fallback();
        },
      );
    } catch (error) {
      if (error instanceof AcademicError) throw error;
      membership = "unconfirmed";
    }
    if (membership === "declined") throw fallback();
    if (membership === "unconfirmed") {
      await markAccountDue(student.accountId).catch(() => {});
      throw new AcademicError("CLASSROOM_JOIN_UNCONFIRMED",
        "Classroom did not confirm enrollment. Check your classes in Google Classroom before trying again.", 503);
    }

    await markAccountDue(student.accountId).catch(() => {});
    await syncConnectedAccount({ userId, provider: "google_classroom", trigger: "manual", signal: AbortSignal.timeout(20_000) })
      .catch(() => null);
    const target = await Promise.resolve(client.from("courses").select("id")
      .eq("user_id", userId).eq("connected_account_id", student.accountId).eq("provider", "google_classroom")
      .eq("external_course_id", courseId).eq("classroom_role", "student").eq("stale", false).maybeSingle()).catch(() => null);
    const syncedId = target?.data?.id;
    let courseLink: string | null = null;
    if (isUuid(syncedId)) {
      try {
        if (!isHiddenCourse(userId, syncedId)) courseLink = syncedId;
      } catch {
        // Invalid local visibility configuration does not undo the confirmed Classroom membership.
      }
    }
    return {
      status: "enrolled" as const,
      alreadyEnrolled: membership === "already_enrolled",
      course: {
        id: courseLink,
        title: typeof course.name === "string" ? course.name : "Google Classroom class",
      },
      synced: isUuid(syncedId),
    };
  } catch (error) {
    if (error instanceof AcademicError) throw error;
    throw fallback();
  } finally {
    await registry("release", { lease: claim.lease }).catch(() => {});
  }
}
