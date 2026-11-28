import { AssignmentDraftError, parseTeacherAssignmentDraft } from "@/features/teaching/assignment-draft";
import { AcademicError, academicRequest } from "@/server/integrations/google-classroom/request";
import { createTeacherAssignment } from "@/server/integrations/google-classroom/teacher-assignments";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return academicRequest(request, true, async (ownerId, client) => {
    let draft;
    try {
      draft = parseTeacherAssignmentDraft(await request.json());
    } catch (error) {
      throw new AcademicError("INVALID_INPUT", error instanceof AssignmentDraftError ? error.message : "Fill in the assignment details.", 400);
    }
    return createTeacherAssignment(ownerId, client, draft);
  });
}
