import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { gradeValue } from "@/server/integrations/google-classroom/grading-provider";
import { AcademicError, academicRequest } from "@/server/integrations/google-classroom/request";
import { gradeClassroomAssignment, listClassroomTeacherSubmissions } from "@/server/integrations/google-classroom/teacher-grades";

export const runtime = "nodejs";
const ID = /^[A-Za-z0-9_-]{1,256}$/;

export async function GET(request: Request) {
  return academicRequest(request, false, (ownerId, client) => {
    const { searchParams } = new URL(request.url);
    const itemId = searchParams.get("itemId");
    const pageToken = searchParams.get("pageToken");
    if (!isUuid(itemId) || (pageToken && pageToken.length > 4096)) {
      throw new AcademicError("INVALID_INPUT", "Choose an assignment first.", 400);
    }
    return listClassroomTeacherSubmissions(ownerId, client, itemId, pageToken);
  });
}

export async function POST(request: Request) {
  return academicRequest(request, true, async (ownerId, client) => {
    const input: unknown = await request.json().catch(() => null);
    const grade = isObject(input) ? gradeValue(input.grade) : null;
    if (!isObject(input) || !isUuid(input.itemId) ||
      typeof input.submissionId !== "string" || !ID.test(input.submissionId) ||
      typeof input.studentId !== "string" || !ID.test(input.studentId) ||
      typeof input.expectedUpdatedAt !== "string" || input.expectedUpdatedAt.length > 64 ||
      !Number.isFinite(Date.parse(input.expectedUpdatedAt)) || grade === null) {
      throw new AcademicError("INVALID_INPUT", "Refresh the submission and enter a valid grade.", 400);
    }
    return gradeClassroomAssignment(ownerId, client, {
      itemId: input.itemId, submissionId: input.submissionId, studentId: input.studentId,
      grade, expectedUpdatedAt: input.expectedUpdatedAt,
    });
  });
}
