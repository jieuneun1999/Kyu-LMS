import { isUuid } from "@/features/personal-tasks/contract";
import { AcademicError, academicRequest } from "@/server/integrations/google-classroom/request";
import { listClassroomCourseSubmissions, listClassroomTeacherSubmissions } from "@/server/integrations/google-classroom/teacher-submissions";

export const runtime = "nodejs";

/** Read-only. `itemId` lists one assignment with attached files; `courseId` lists a whole class. */
export async function GET(request: Request) {
  return academicRequest(request, false, async (ownerId, client) => {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get("courseId");
    if (courseId !== null) {
      if (!isUuid(courseId)) throw new AcademicError("INVALID_INPUT", "Choose a class first.", 400);
      return listClassroomCourseSubmissions(ownerId, client, courseId);
    }
    const itemId = searchParams.get("itemId");
    const pageToken = searchParams.get("pageToken");
    if (!isUuid(itemId) || (pageToken && pageToken.length > 4096)) {
      throw new AcademicError("INVALID_INPUT", "Choose an assignment first.", 400);
    }
    return listClassroomTeacherSubmissions(ownerId, client, itemId, pageToken);
  });
}
