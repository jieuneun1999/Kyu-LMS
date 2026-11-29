import type { BookmarkRecord, Lecture, LectureNote, LectureRecordingRow, LectureSegment } from "@/features/lectures/domain";

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type LectureTables = {
  lecture_memberships: Table<{ scope_id: string; user_id: string; course_id: string; role: "instructor" | "student"; revoked_at: string | null }>;
  lecture_sessions: Table<Lecture & { scope_id: string }>;
  lecture_recordings: Table<LectureRecordingRow & { lecture_id: string; publisher_token: string | null; updated_at: string }>;
  lecture_segments: Table<LectureSegment & { lecture_id: string; recording_id: string }>;
  lecture_notes: Table<LectureNote & { lecture_id: string; user_id: string }>;
  lecture_bookmarks: Table<BookmarkRecord & { lecture_id: string; user_id: string; created_at: string }>;
  lecture_summaries: Table<{
    lecture_id: string; recording_id: string; claim_id: string; requested_at: string; generated_at: string | null;
    content: string | null; model: string | null; citations: number[] | null;
    requested_by: string | null; published_at: string | null; published_by: string | null;
    transcript_hash: string | null; coverage: "full" | "sampled" | null;
  }>;
  lecture_transcription_usage: Table<{
    lecture_id: string; recording_id: string; sequence: number; clip_id: string; duration_ms: number; offset_ms: number;
    model: string; status: "pending" | "saved" | "empty" | "failed"; reserved_at: string;
  }>;
};

type ClipResult = { status: "reserved" | "pending" | "saved" | "empty" | "failed" | "busy" | "budget" | "closed"; sequence?: number };

export type LectureFunctions = {
  kyu_lecture_manage: {
    Args: {
      p_actor: string; p_course: string; p_id: string; p_action: string;
      p_title?: string; p_starts_at?: string; p_ends_at?: string | null; p_meet_url?: string;
    };
    Returns: string;
  };
  kyu_lecture_recording: {
    Args: {
      p_actor: string; p_course: string; p_lecture: string; p_action: "start" | "resume" | "end";
      p_recording?: string; p_source?: string; p_publisher?: string; p_budget_ms?: number; p_lost?: boolean;
    };
    Returns: { recording?: string; status: string; deadline?: string };
  };
  kyu_lecture_meet_request: {
    Args: {
      p_action: string; p_owner: string; p_course: string; p_request: string; p_hash: string; p_sub: string;
      p_space?: string; p_url?: string;
    };
    Returns: unknown;
  };
  kyu_lecture_sweep: { Args: { p_lecture: string }; Returns: undefined };
  kyu_lecture_clip: {
    Args: {
      p_actor: string; p_lecture: string; p_recording: string; p_publisher: string; p_clip: string;
      p_duration_ms: number; p_model: string; p_budget_ms: number; p_budget_usd: number;
      p_outcome?: "saved" | "failed"; p_text?: string; p_seconds?: number; p_cost?: number; p_generation?: string;
    };
    Returns: ClipResult;
  };
};
