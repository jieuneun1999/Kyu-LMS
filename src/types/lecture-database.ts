import type { BookmarkRecord, Lecture, LectureNote, LectureSegment } from "@/features/lectures/domain";

type Table<Row, Insert = Partial<Row>, Update = Partial<Row>> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };

export type LectureTables = {
  lecture_memberships: Table<{ scope_id: string; user_id: string; course_id: string; role: "instructor" | "student"; revoked_at: string | null }>;
  lecture_sessions: Table<Lecture & { scope_id: string; publisher_token: string | null }>;
  lecture_segments: Table<LectureSegment & { lecture_id: string }>;
  lecture_notes: Table<LectureNote & { lecture_id: string; user_id: string }>;
  lecture_bookmarks: Table<BookmarkRecord & { lecture_id: string; user_id: string; created_at: string }>;
  lecture_summaries: Table<{
    lecture_id: string; claim_id: string; requested_at: string; generated_at: string | null;
    content: string | null; model: string | null; citations: number[] | null;
  }>;
};

export type LectureFunctions = {
  kyu_lecture_manage: {
    Args: {
      p_actor: string; p_course: string; p_id: string; p_action: string;
      p_title?: string; p_starts_at?: string; p_ends_at?: string | null; p_meet_url?: string;
      p_source?: string; p_session_seconds?: number; p_publisher?: string; p_incomplete?: boolean;
    };
    Returns: string;
  };
  kyu_lecture_clip: {
    Args: {
      p_actor: string; p_lecture: string; p_publisher: string; p_clip: string; p_sequence: number;
      p_duration_ms: number; p_model: string; p_budget_ms: number; p_budget_usd: number;
      p_outcome?: string; p_text?: string; p_seconds?: number; p_cost?: number; p_generation?: string;
    };
    Returns: string;
  };
};
