import { randomUUID } from "node:crypto";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { parseLectureDraft, parseLectureSchedule, type LectureListData } from "@/features/lectures/domain";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { GOOGLE_RETURN_COOKIE, GOOGLE_STATE_COOKIE } from "@/server/integrations/google-classroom/http";
import { readTaskJson } from "@/server/personal-tasks/http";
import { lectureConflict, lectureDbError, lectureFields, lectureInput, lectureMembership, lectureMissing, lectureService } from "@/server/lectures/repository";
import { publishWithMeet } from "@/server/lectures/meet";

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
  let consent: { state: string; secure: boolean; courseId: string } | undefined;
  const response = await academicRequest(request, true, async (owner, client) => {
    const { courseId } = await params;
    if ((await lectureMembership(client, owner, courseId))?.role !== "instructor") throw lectureMissing();
    const body = await readTaskJson(request).catch(() => null);
    if (!isObject(body)) throw lectureInput("Send a valid lecture request.");
    if (body.meetMode === "create") {
      const schedule = parseLectureSchedule(body);
      if (!schedule) throw lectureInput("Enter a title and Manila schedule.");
      if (!isUuid(body.requestId)) throw lectureInput("Reopen the form and publish again.");
      const result = await publishWithMeet(owner, courseId, body.requestId, schedule.input, { allowConsent: true });
      if (result.status === "consent") {
        consent = { state: result.authorization.state, secure: result.secure, courseId };
        return { status: "consent", authorizationUrl: result.authorization.url };
      }
      return { status: "published", id: result.lectureId };
    }
    const draft = parseLectureDraft(body);
    if (!draft) throw lectureInput("Enter a title, Manila schedule and a valid Google Meet link.");
    const id = isUuid(body.requestId) ? body.requestId : randomUUID();
    const { error } = await lectureService().rpc("kyu_lecture_manage", {
      p_actor: owner, p_course: courseId, p_id: id, p_action: "publish",
      p_title: draft.title, p_starts_at: draft.starts_at, p_ends_at: draft.ends_at, p_meet_url: draft.meet_url,
    });
    // A repeated click with the same request id finds the lecture it already published.
    if (error?.code === "23505") {
      const member = await lectureMembership(client, owner, courseId);
      const { data } = await lectureService().from("lecture_sessions").select("title,starts_at,ends_at,meet_url")
        .eq("id", id).eq("instructor_id", owner).eq("scope_id", member?.scope_id ?? "").maybeSingle();
      const same = data && data.title === draft.title && data.meet_url === draft.meet_url &&
        Date.parse(data.starts_at) === Date.parse(draft.starts_at) &&
        (data.ends_at === null ? draft.ends_at === null : draft.ends_at !== null && Date.parse(data.ends_at) === Date.parse(draft.ends_at));
      if (same) return { status: "published", id };
      throw lectureConflict("This lecture request was already used. Close the form and add the lecture again.");
    }
    lectureDbError(error);
    return { status: "published", id };
  });
  if (consent) {
    const cookie = { httpOnly: true, secure: consent.secure, sameSite: "lax" as const, path: "/api/connections/google", maxAge: 600 };
    response.cookies.set(GOOGLE_STATE_COOKIE, consent.state, cookie);
    response.cookies.set(GOOGLE_RETURN_COOKIE, "lecture:" + consent.courseId, cookie);
  }
  return response;
}
