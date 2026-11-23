import { randomUUID } from "node:crypto";
import { isObject } from "@/features/personal-tasks/contract";
import { parseLectureDraft, type LectureListData } from "@/features/lectures/domain";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { readTaskJson } from "@/server/personal-tasks/http";
import { lectureDbError, lectureFields, lectureInput, lectureMembership, lectureMissing, lectureService } from "@/server/lectures/repository";

type Context = { params: Promise<{ courseId: string }> };
export const runtime = "nodejs";

export async function GET(request: Request, { params }: Context) {
  return academicRequest(request, false, async (owner, client): Promise<LectureListData> => {
    const { courseId } = await params;
    const member = await lectureMembership(client, owner, courseId);
    if (!member) return { canPublish: false, lectures: [] };
    const { data, error } = await client.from("lecture_sessions").select(lectureFields)
      .eq("scope_id", member.scope_id).order("starts_at", { ascending: false }).limit(100);
    lectureDbError(error);
    const ids = (data ?? []).map(lecture => lecture.id);
    const recorded = ids.length ? await client.from("lecture_recordings").select("lecture_id").in("lecture_id", ids).limit(1000)
      : { data: [], error: null };
    lectureDbError(recorded.error);
    const withRecordings = new Set((recorded.data ?? []).map(row => row.lecture_id));
    return { canPublish: member.role === "instructor", lectures: (data ?? []).map(lecture => ({ ...lecture, recorded: withRecordings.has(lecture.id) })) };
  });
}

export async function POST(request: Request, { params }: Context) {
  return academicRequest(request, true, async (owner, client) => {
    const { courseId } = await params;
    if ((await lectureMembership(client, owner, courseId))?.role !== "instructor") throw lectureMissing();
    const body = await readTaskJson(request).catch(() => null);
    const draft = isObject(body) ? parseLectureDraft(body) : null;
    if (!draft) throw lectureInput("Enter a title, Manila schedule and a valid Google Meet link.");
    const { data, error } = await lectureService().rpc("kyu_lecture_manage", {
      p_actor: owner, p_course: courseId, p_id: randomUUID(), p_action: "publish",
      p_title: draft.title, p_starts_at: draft.starts_at, p_ends_at: draft.ends_at, p_meet_url: draft.meet_url,
    });
    lectureDbError(error);
    return { id: data };
  });
}
