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

export type LectureSummaryRecord = { content: string; citations: number[]; model: string; generated_at: string };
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

export function parseLectureDraft(raw: Record<string, unknown>) {
  const title = typeof raw.title === "string" ? raw.title.trim() : "";
  const url = typeof raw.meetUrl === "string" ? safeMeetUrl(raw.meetUrl) : null;
  if (!title || title.length > 160 || !url || typeof raw.date !== "string" ||
      typeof raw.start !== "string" || (raw.end !== "" && typeof raw.end !== "string")) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw.date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.start) ||
      (raw.end && !/^([01]\d|2[0-3]):[0-5]\d$/.test(raw.end))) return null;
  const midnight = new Date(raw.date + "T00:00:00Z");
  if (!Number.isFinite(+midnight) || midnight.toISOString().slice(0, 10) !== raw.date) return null;
  const start = new Date(raw.date + "T" + raw.start + ":00+08:00");
  const end = raw.end ? new Date(raw.date + "T" + raw.end + ":00+08:00") : null;
  if (end && end <= start) return null;
  return { title, meet_url: url, starts_at: start.toISOString(), ends_at: end?.toISOString() ?? null };
}

export function elapsedTime(offsetMs: number) {
  const seconds = Math.floor(offsetMs / 1000);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(part => String(part).padStart(2, "0")).join(":");
}
