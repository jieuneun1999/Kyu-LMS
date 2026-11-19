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
  incomplete: boolean;
  capture_started_at: string | null;
  capture_deadline: string | null;
  capture_ended_at: string | null;
  capture_source: "microphone" | "upload" | null;
};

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

export type LectureListData = { canPublish: boolean; lectures: Lecture[] };
export type LectureDetail = {
  lecture: Lecture;
  canManage: boolean;
  captureLive: boolean;
  sttEnabled: boolean;
  canStudy: boolean;
  limits: { seconds: number; clipSeconds: number; clipBytes: number };
  segments: LectureSegment[];
  note: LectureNote | null;
  bookmarks: BookmarkRecord[];
  summary: LectureSummaryRecord | null;
};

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
