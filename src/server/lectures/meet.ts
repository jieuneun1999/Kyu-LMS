import "server-only";
import { createHash } from "node:crypto";
import { parseLectureSchedule, type LectureScheduleInput } from "@/features/lectures/domain";
import { safeMeetUrl } from "@/features/lectures/meet-link";
import { isObject } from "@/features/personal-tasks/contract";
import { googleConnection } from "@/server/integrations/google-classroom/connection";
import { GoogleConnectionError } from "@/server/integrations/google-classroom/oauth";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { MEET_SPACE_CREATE_SCOPE } from "@/server/integrations/google-classroom/scopes";
import { lectureConflict, lectureDbError, lectureInput, lectureMissing, lectureService } from "./repository";

export type MeetSpace = { name: string; meetingUri: string };

/** Why a create call failed. "uncertain" means Google may have created a space whose result never arrived. */
export class MeetCreateError extends Error {
  readonly reason: "reconnect" | "disabled" | "ineligible" | "quota" | "unavailable" | "uncertain";
  constructor(reason: MeetCreateError["reason"]) {
    super(reason);
    this.reason = reason;
  }
}

const MEET_MESSAGES: Record<MeetCreateError["reason"], string> = {
  reconnect: "Google Meet access expired. Publish again to reconnect, or use an existing link.",
  disabled: "Google Meet creation isn’t enabled for Kyu yet. Use an existing link for now.",
  ineligible: "This Google account can’t create Meet links through Kyu. Use an existing link instead.",
  quota: "Google is limiting new meetings right now. Wait a minute, or use an existing link.",
  unavailable: "Google Meet didn’t respond. Publish again, or use an existing link.",
  uncertain: "Google may have created a meeting, but Kyu didn’t get its link. Nothing was published. Use an existing link, or close the form and start a new lecture.",
};

/** Calls the official Meet REST API once. The caller's receipt decides whether a call may happen at all. */
export async function createMeetSpace(accessToken: string, transport: typeof fetch = fetch, timeoutMs = 12_000): Promise<MeetSpace> {
  let response: Response;
  try {
    response = await transport("https://meet.googleapis.com/v2/spaces", {
      method: "POST",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch {
    // The request may have reached Google; its outcome is unknown.
    throw new MeetCreateError("uncertain");
  }
  let body: unknown = null;
  try { body = await response.json(); } catch { body = null; }
  if (!response.ok) {
    const error = isObject(body) && isObject(body.error) ? body.error : {};
    const reasons = JSON.stringify(error.details ?? "");
    if (response.status === 401) throw new MeetCreateError("reconnect");
    if (response.status === 429) throw new MeetCreateError("quota");
    if (response.status === 403 && /SERVICE_DISABLED|accessNotConfigured/.test(reasons + String(error.message ?? ""))) throw new MeetCreateError("disabled");
    if (response.status === 403 && /ACCESS_TOKEN_SCOPE_INSUFFICIENT|insufficient/i.test(reasons + String(error.message ?? ""))) throw new MeetCreateError("reconnect");
    if (response.status === 403 || response.status === 400) throw new MeetCreateError("ineligible");
    if (response.status >= 500) throw new MeetCreateError("uncertain");
    throw new MeetCreateError("unavailable");
  }
  const name = isObject(body) && typeof body.name === "string" && /^spaces\/[A-Za-z0-9_-]{1,128}$/.test(body.name) ? body.name : null;
  const meetingUri = isObject(body) && typeof body.meetingUri === "string" ? safeMeetUrl(body.meetingUri) : null;
  const code = isObject(body) && typeof body.meetingCode === "string" ? body.meetingCode : null;
  // Google did create something, but Kyu cannot confirm a usable link, so it is reported as uncertain.
  if (!name || !meetingUri || (code !== null && meetingUri !== "https://meet.google.com/" + code)) throw new MeetCreateError("uncertain");
  return { name, meetingUri };
}

export function draftHash(courseId: string, draft: LectureScheduleInput) {
  return createHash("sha256").update(JSON.stringify([courseId, draft.title.trim(), draft.date, draft.start, draft.end])).digest("hex");
}

type Receipt = { status: "reserved" | "pending" | "uncertain" | "retryable" | "created" | "published" | "conflict" | "denied"; meetUrl?: string; lectureId?: string };

async function receipt(action: string, args: { owner: string; courseId: string; requestId: string; hash: string; sub: string; space?: string; url?: string }): Promise<Receipt> {
  const { data, error } = await lectureService().rpc("kyu_lecture_meet_request", {
    p_action: action, p_owner: args.owner, p_course: args.courseId, p_request: args.requestId, p_hash: args.hash, p_sub: args.sub,
    p_space: args.space, p_url: args.url,
  });
  lectureDbError(error);
  if (!isObject(data) || typeof data.status !== "string") throw new AcademicError("LECTURE_UNAVAILABLE", "Lecture services are unavailable. Try again shortly.");
  return data as Receipt;
}

async function confirmCourse(owner: string, courseId: string, accountId: string) {
  const { data, error } = await lectureService().from("courses").select("id,provider,connected_account_id,classroom_role")
    .eq("id", courseId).eq("user_id", owner).maybeSingle();
  lectureDbError(error);
  if (!data || data.provider !== "google_classroom") throw lectureInput("Google Meet creation is available for Google Classroom classes. Use an existing link.");
  if (data.connected_account_id !== accountId || data.classroom_role !== "teacher") throw lectureMissing();
}

/** Inserts the lecture with id = request id, so a retry after a lost response converges on the same row. */
async function publishLecture(owner: string, courseId: string, requestId: string, schedule: NonNullable<ReturnType<typeof parseLectureSchedule>>, meetUrl: string) {
  const { error } = await lectureService().rpc("kyu_lecture_manage", {
    p_actor: owner, p_course: courseId, p_id: requestId, p_action: "publish",
    p_title: schedule.title, p_starts_at: schedule.starts_at, p_ends_at: schedule.ends_at, p_meet_url: meetUrl,
  });
  if (error?.code === "23505") {
    const { data, error: readError } = await lectureService().from("lecture_sessions").select("id,meet_url")
      .eq("id", requestId).eq("instructor_id", owner).maybeSingle();
    lectureDbError(readError);
    if (data?.meet_url === meetUrl) return;
    throw lectureConflict("This lecture request was already used. Close the form and add the lecture again.");
  }
  lectureDbError(error);
}

export type MeetPublishResult =
  | { status: "published"; lectureId: string; meetUrl: string }
  | { status: "consent"; authorization: { state: string; url: string }; secure: boolean };

/**
 * Creates a Meet space with the professor's own grant and publishes the lecture, at most once per request id.
 * Without the Meet scope it returns a consent step that carries the draft in the sealed OAuth flow.
 */
export async function publishWithMeet(owner: string, courseId: string, requestId: string, input: LectureScheduleInput,
  options: { allowConsent: boolean; transport?: typeof fetch }): Promise<MeetPublishResult> {
  const schedule = parseLectureSchedule(input);
  if (!schedule) throw lectureInput("Enter a title and Manila schedule.");
  const connection = googleConnection();
  let grant;
  try {
    grant = await connection.accessGrant(owner);
  } catch (error) {
    if (error instanceof GoogleConnectionError && error.code === "RECONNECT_REQUIRED") {
      throw new AcademicError("RECONNECT_REQUIRED", "Reconnect Google Classroom in Settings, or use an existing link.", 409);
    }
    throw error;
  }
  await confirmCourse(owner, courseId, grant.accountId);
  if (!grant.scopes.includes(MEET_SPACE_CREATE_SCOPE)) {
    if (!options.allowConsent) throw new AcademicError("MEET_NOT_GRANTED", "Google Meet access wasn’t granted. Use an existing link.", 409);
    const authorization = await connection.begin(owner, "meet", { meet: { courseId, requestId, draft: schedule.input } });
    return { status: "consent", authorization, secure: connection.config.origin.startsWith("https:") };
  }
  const args = { owner, courseId, requestId, hash: draftHash(courseId, schedule.input), sub: grant.sub };
  let state = await receipt("reserve", args);
  if (state.status === "reserved") {
    // An id already used for a lecture (for example by a manual-link publish) never reaches Google.
    const { data: used, error: usedError } = await lectureService().from("lecture_sessions").select("id").eq("id", requestId).maybeSingle();
    lectureDbError(usedError);
    if (used) {
      await receipt("reject", args);
      throw lectureConflict("This lecture request was already used. Close the form and add the lecture again.");
    }
  }
  if (state.status === "denied") throw lectureMissing();
  if (state.status === "conflict") throw lectureConflict("This lecture request changed. Close the form and add the lecture again.");
  if (state.status === "pending") throw lectureConflict("Kyu is already creating this meeting. Wait a moment, then refresh.");
  if (state.status === "uncertain") throw new AcademicError("MEET_UNCERTAIN", MEET_MESSAGES.uncertain, 409);
  if (state.status === "published" && state.lectureId && state.meetUrl) return { status: "published", lectureId: state.lectureId, meetUrl: state.meetUrl };
  if (state.status === "reserved") {
    let space: MeetSpace;
    try {
      space = await createMeetSpace(grant.accessToken, options.transport);
    } catch (error) {
      const reason = error instanceof MeetCreateError ? error.reason : "uncertain";
      await receipt(reason === "uncertain" ? "uncertain" : "reject", args);
      throw new AcademicError(reason === "uncertain" ? "MEET_UNCERTAIN" : "MEET_UNAVAILABLE", MEET_MESSAGES[reason], 409);
    }
    state = await receipt("record", { ...args, space: space.name, url: space.meetingUri });
  }
  if (state.status !== "created" || !state.meetUrl) throw new AcademicError("LECTURE_UNAVAILABLE", "Lecture services are unavailable. Try again shortly.");
  // The confirmed link is kept in the receipt, so a failure here can be retried without a second meeting.
  await publishLecture(owner, courseId, requestId, schedule, state.meetUrl);
  const done = await receipt("publish", args);
  return { status: "published", lectureId: requestId, meetUrl: done.meetUrl ?? state.meetUrl };
}
