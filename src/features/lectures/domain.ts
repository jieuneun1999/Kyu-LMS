import { safeMeetUrl } from "./meet-link";

export type Lecture = {
  id: string;
  instructor_id: string;
  title: string;
  starts_at: string;
  ends_at: string | null;
  meet_url: string;
  status: "published" | "cancelled";
  ai_shared: boolean;
};

export type RecordingStatus = "recording" | "processing" | "completed" | "incomplete" | "failed";

export type LectureRecordingRow = {
  id: string;
  status: RecordingStatus;
  capture_source: "microphone" | "upload";
  created_at: string;
  started_at: string;
  attempt_started_at: string;
  capture_deadline: string;
  ended_at: string | null;
  attempts: number;
  audio_lost: boolean;
  failed_clips: number;
  legacy: boolean;
};

export type LectureRecording = LectureRecordingRow & { segment_count: number; duration_ms: number };

export type LectureSegment = {
  sequence: number;
  offset_ms: number;
  duration_ms: number;
  content: string;
  source: "microphone" | "upload";
  model: string;
};

export type LectureSummaryRecord = {
  content: string; citations: number[]; model: string; generated_at: string;
  /** Students only ever receive published summaries; the instructor also sees an unpublished draft. */
  published: boolean; coverage: "full" | "sampled";
};
export type LectureNote = { body: string; updated_at: string };
export type BookmarkRecord = { id: string; note_text: string | null; segment_sequence: number | null };
export type BookmarkView = BookmarkRecord & { segment: { content: string; offset_ms: number; recording_id: string } | null };

export type LectureListItem = Lecture & { recorded: boolean };
export type LectureListData = { canPublish: boolean; lectures: LectureListItem[] };
export type LectureDetail = {
  lecture: Lecture;
  canManage: boolean;
  recordings: LectureRecording[];
  recording: LectureRecording | null;
  captureLive: boolean;
  sttEnabled: boolean;
  canStudy: boolean;
  /** The managing instructor may generate a summary for this finished recording. */
  canSummarize: boolean;
  limits: { seconds: number; clipSeconds: number; clipBytes: number };
  usage: { usedMs: number; limitMs: number } | null;
  segments: LectureSegment[];
  note: LectureNote | null;
  bookmarks: BookmarkView[];
  summary: LectureSummaryRecord | null;
};

// Settlement keeps a clip valid for 15 seconds after the capture deadline, so the UI treats that window as live.
export const UPLOAD_GRACE_MS = 15_000;

export function recordingPhase(recording: Pick<LectureRecordingRow, "status" | "capture_deadline">, now = Date.now()): RecordingStatus {
  if (recording.status === "recording" && Date.parse(recording.capture_deadline) + UPLOAD_GRACE_MS <= now) return "processing";
  return recording.status;
}

export function isFinished(status: RecordingStatus) {
  return status === "completed" || status === "incomplete" || status === "failed";
}

/** The form fields as typed, before they become a stored schedule. */
export type LectureScheduleInput = { title: string; date: string; start: string; end: string };

/** Validates the title and Manila schedule on their own, independent of how the Meet link is obtained. */
export function parseLectureSchedule(raw: Record<string, unknown>) {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const end = raw.end === undefined ? "" : raw.end;
  if (!title || title.length > 160 || typeof raw.date !== "string" ||
      typeof raw.start !== "string" || typeof end !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.start) ||
      (end && !/^([01]\d|2[0-3]):[0-5]\d$/.test(end))) return null;
  const midnight = new Date(raw.date + "T00:00:00Z");
  if (!Number.isFinite(+midnight) || midnight.toISOString().slice(0, 10) !== raw.date) return null;
  const start = new Date(raw.date + "T" + raw.start + ":00+08:00");
  const finish = end ? new Date(raw.date + "T" + end + ":00+08:00") : null;
  if (finish && finish <= start) return null;
  const input: LectureScheduleInput = { title, date: raw.date, start: raw.start, end };
  return { input, title, starts_at: start.toISOString(), ends_at: finish?.toISOString() ?? null };
}

export function parseLectureDraft(raw: Record<string, unknown>) {
  const schedule = parseLectureSchedule(raw);
  const url = typeof raw.meetUrl === "string" ? safeMeetUrl(raw.meetUrl) : null;
  if (!schedule || !url) return null;
  return { title: schedule.title, meet_url: url, starts_at: schedule.starts_at, ends_at: schedule.ends_at };
}

export function elapsedTime(offsetMs: number) {
  const seconds = Math.floor(offsetMs / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, "0")).join(":");
}
