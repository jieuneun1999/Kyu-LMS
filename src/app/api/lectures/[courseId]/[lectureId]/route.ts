import { randomUUID } from "node:crypto";
import { isObject, isUuid } from "@/features/personal-tasks/contract";
import { parseLectureDraft } from "@/features/lectures/domain";
import { academicRequest } from "@/server/integrations/google-classroom/request";
import { readTaskJson } from "@/server/personal-tasks/http";
import { authorizedLecture, lectureConflict, lectureDbError, lectureDetail, lectureInput, lectureMissing, lectureService } from "@/server/lectures/repository";
import { lectureSttConfig } from "@/server/lectures/stt-config";
import { createLectureSummary, setLectureSummaryPublished } from "@/server/lectures/study";

export const runtime = "nodejs";
type Context = { params: Promise<{ courseId: string; lectureId: string }> };

export async function GET(request: Request, { params }: Context) {
  return academicRequest(request, false, async (owner, client) => {
    const { courseId, lectureId } = await params;
    const query = new URL(request.url).searchParams;
    const recording = query.get("recording");
    const segment = Number(query.get("segment"));
    if (recording !== null && !isUuid(recording)) throw lectureInput("Choose a valid recording.");
    return lectureDetail(client, owner, courseId, lectureId, {
      recording, segment: Number.isInteger(segment) && segment > 0 && segment <= 360 ? segment : null,
    });
  });
}

export async function POST(request: Request, { params }: Context) {
  return academicRequest(request, true, async (owner, client) => {
    const { courseId, lectureId } = await params;
    const access = await authorizedLecture(client, owner, courseId, lectureId);
    const data = await readTaskJson(request).catch(() => null);
    if (!isObject(data)) throw lectureInput("Send a valid lecture request.");

    if (data.action === "notes") {
      if (typeof data.body !== "string" || data.body.length > 12000) throw lectureInput("Keep notes within 12,000 characters.");
      const { data: note, error } = await client.from("lecture_notes").upsert({
        lecture_id: lectureId, user_id: owner, body: data.body, updated_at: new Date().toISOString(),
      }).select("body,updated_at").single();
      lectureDbError(error);
      return note;
    }
    if (data.action === "bookmark" || data.action === "unbookmark") {
      const id = data.id;
      if (!isUuid(id)) throw lectureInput("Choose a valid bookmark.");
      if (data.action === "unbookmark") {
        const { error } = await client.from("lecture_bookmarks").delete().eq("id", id)
          .eq("lecture_id", lectureId).eq("user_id", owner);
        lectureDbError(error);
        return { id };
      }
      const note = typeof data.text === "string" ? data.text.trim() : "";
      const sequence = typeof data.sequence === "number" && Number.isInteger(data.sequence) && data.sequence > 0 ? data.sequence : null;
      if ((!note && sequence === null) || note.length > 1000 || (note && sequence !== null)) throw lectureInput("Choose a passage or a short note.");
      const { data: bookmark, error } = await client.from("lecture_bookmarks").insert({
        id, lecture_id: lectureId, user_id: owner, note_text: note || null, segment_sequence: sequence,
      }).select("id,note_text,segment_sequence").single();
      lectureDbError(error);
      return bookmark;
    }
    // Everything below is the managing instructor's: summaries, publication, study sharing and capture.
    if (!access.canManage) throw lectureMissing();
    if (data.action === "summary" || data.action === "summary_publish" || data.action === "summary_unpublish") {
      if (!isUuid(data.recording)) throw lectureInput("Choose a recording.");
      const scope = { owner, courseId, lectureId, recordingId: data.recording };
      if (data.action === "summary") return createLectureSummary(client, scope, request.signal);
      return setLectureSummaryPublished(client, scope, data.action === "summary_publish");
    }
    const action = data.action;
    const config = lectureSttConfig();
    if (action === "edit" || action === "rename" || action === "cancel" || action === "share" || action === "unshare") {
      const draft = action === "edit" ? parseLectureDraft(data) : null;
      if (action === "edit" && !draft) throw lectureInput("Enter a title, Manila schedule and a valid Google Meet link.");
      // A recorded lecture keeps its schedule and link; only the title can change.
      const title = action === "rename" && typeof data.title === "string" ? data.title.trim() : "";
      if (action === "rename" && (title.length < 1 || title.length > 160)) throw lectureInput("Enter a title of up to 160 characters.");
      const { error } = await lectureService().rpc("kyu_lecture_manage", {
        p_actor: owner, p_course: courseId, p_id: lectureId, p_action: action,
        p_title: action === "rename" ? title : draft?.title, p_starts_at: draft?.starts_at, p_ends_at: draft?.ends_at, p_meet_url: draft?.meet_url,
      });
      lectureDbError(error);
      return { id: lectureId };
    }
    if (action !== "start" && action !== "resume" && action !== "end") throw lectureInput("Choose a valid lecture action.");
    const recording = isUuid(data.recording) ? data.recording : undefined;
    const publisher = isUuid(data.publisher) ? data.publisher : undefined;
    if (action === "end") {
      if (!recording) throw lectureInput("Choose the recording to end.");
      const { data: ended, error } = await lectureService().rpc("kyu_lecture_recording", {
        p_actor: owner, p_course: courseId, p_lecture: lectureId, p_action: "end",
        p_recording: recording, p_publisher: publisher, p_lost: data.incomplete === true,
      });
      lectureDbError(error);
      return { recording, status: ended?.status };
    }
    const source = data.source === "microphone" || data.source === "upload" ? data.source : undefined;
    if (data.noticeAccepted !== true || !source || !publisher || (action === "resume" && !recording)) {
      throw lectureInput("Confirm the recording notice before you continue.");
    }
    if (!config.enabled) throw lectureConflict("Transcription is disabled in this environment.");
    const { data: started, error } = await lectureService().rpc("kyu_lecture_recording", {
      p_actor: owner, p_course: courseId, p_lecture: lectureId, p_action: action,
      p_recording: action === "start" ? randomUUID() : recording, p_source: source, p_publisher: publisher,
      p_budget_ms: config.seconds * 1000,
    });
    lectureDbError(error);
    if (started?.status === "budget") throw lectureConflict("This lecture has used its transcription time.");
    if (!started?.recording || !started.deadline) throw lectureConflict("No recording was started.");
    return { recording: started.recording, publisher, deadline: started.deadline };
  });
}
