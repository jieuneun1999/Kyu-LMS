import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { isKnowledgeAdmin, knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import { isHiddenCourse } from "@/server/workspace-catalogue";

export async function GET(request: Request) {
  return academicRequest(request, false, async (owner, client) => {
    const params = new URL(request.url).searchParams;
    const courseId = params.get("courseId");
    if (params.get("admin") === "1") {
      if (!isKnowledgeAdmin(owner)) throw new AcademicError("FORBIDDEN", "Knowledge maintenance is restricted.", 403);
      return knowledge("admin_list", owner, {}, request.signal);
    }
    if (!isUuid(courseId)) throw new AcademicError("INVALID_INPUT", "Choose a saved course.", 400);
    if (isHiddenCourse(owner, courseId)) throw new AcademicError("NOT_FOUND", "This course is unavailable.", 404);
    const course = await client.from("courses").select("id").eq("id", courseId).eq("user_id", owner).maybeSingle();
    if (course.error || !course.data) throw new AcademicError("NOT_FOUND", "This course is unavailable.", 404);
    if (params.get("diagnostics") === "1") {
      return knowledgeEnabled() ? knowledge("course_diagnostics", owner, { courseId }, request.signal) : null;
    }
    return knowledgeEnabled() ? knowledge("lookup", owner, { courseId }, request.signal) : [];
  });
}

const actions = ["retry", "reprocess", "rechunk", "reembed", "suppress", "delete"];
export async function POST(request: Request) {
  return academicRequest(request, true, async owner => {
    if (!isKnowledgeAdmin(owner)) throw new AcademicError("FORBIDDEN", "Knowledge maintenance is restricted.", 403);
    const input: unknown = await request.json().catch(() => null);
    if (!isObject(input) || typeof input.action !== "string" || !actions.includes(input.action) || !isUuid(input.sourceId) || input.confirm !== true) {
      throw new AcademicError("INVALID_INPUT", "Confirm a supported maintenance operation.", 400);
    }
    return knowledge(input.action, owner, { sourceId: input.sourceId }, request.signal);
  });
}
