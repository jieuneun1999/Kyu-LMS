import { isObject } from "@/features/personal-tasks/contract";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { classroomEnrollmentCommand, classroomEnrollmentKey } from "@/server/integrations/google-classroom/enrollment-registry";
import { AcademicError, academicRequest } from "@/server/integrations/google-classroom/request";
import { markAccountDue } from "@/server/sync/service";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    if (!classroomEnrollmentKey()) return { available: false, enabled: false };
    const { data: accounts, error: accountError } = await client.from("connected_accounts").select("id,provider_user_id")
      .eq("user_id", ownerId).eq("provider", "google_classroom").in("connection_status", ["connected", "read_only"]);
    if (accountError || !accounts?.length) return { available: false, enabled: false };
    const { data: courses, error: courseError } = await client.from("courses").select("connected_account_id,provider_metadata")
      .eq("user_id", ownerId).eq("provider", "google_classroom").eq("classroom_role", "teacher")
      .eq("course_state", "ACTIVE").eq("stale", false);
    const account = accounts.find(link => courses?.some(course => course.connected_account_id === link.id &&
      isObject(course.provider_metadata) && course.provider_metadata.ownerId === link.provider_user_id));
    if (courseError || !account) return { available: false, enabled: false };
    const status = await classroomEnrollmentCommand(googleConnection().config, ownerId, "status", { accountId: account.id });
    return { available: true, enabled: isObject(status) };
  });
}

export async function POST(request: Request) {
  return academicRequest(request, true, async ownerId => {
    if (!classroomEnrollmentKey()) throw new AcademicError("UNAVAILABLE", "Class code joining is unavailable.");
    const input: unknown = await request.json().catch(() => null);
    if (!isObject(input) || typeof input.enabled !== "boolean") {
      throw new AcademicError("INVALID_INPUT", "Choose whether students can join with class codes.", 400);
    }
    const connection = googleConnection();
    const grant = await connection.accessGrant(ownerId);
    const result = await classroomEnrollmentCommand(connection.config, ownerId,
      input.enabled ? "enable" : "disable", { accountId: grant.accountId });
    if (result === null) throw new AcademicError("NOT_TEACHER", "A synchronized Google Classroom teaching course is required.", 403);
    if (input.enabled) await markAccountDue(grant.accountId).catch(() => {});
    return { available: true, enabled: isObject(result) };
  });
}
