export type LectureSessionPhase = "scheduled" | "ended";

export type TranscriptAvailability =
  | "not_yet"
  | "processing"
  | "available"
  | "unavailable"
  | "permission_required"
  | "simulated";

export type CompanionView = "notes" | "transcript" | "summary";

export type SaveState = "saved" | "dirty" | "saving" | "error";

export type LectureBookmarkSource = "NOTES" | "TRANSCRIPT" | "SIMULATED";

export interface LectureBookmark {
  id: string;
  source: LectureBookmarkSource;
  sourceLabel: string;
  text: string;
}

export interface LectureTranscriptEntry {
  id: string;
  timestamp: string;
  speaker: string | null;
  text: string;
}

export interface LectureSummaryRef {
  tag: string;
  text: string;
}

export interface LectureSummaryContent {
  overview: string;
  keyConcepts: string[];
  takeaways: string[];
  reviewQuestions: string[];
  references: LectureSummaryRef[];
}

export interface LectureTag {
  label: string;
  tone: "neutral" | "info" | "success" | "warning";
  dot?: boolean;
}

export interface LectureSession {
  id: string;
  courseId: string;
  courseCode: string;
  title: string;
  phase: LectureSessionPhase;
  monthLabel: string;
  dayLabel: string;
  whenLabel: string;
  whenCompact: string;
  endedAtLabel?: string;
  sourceNote: string;
  meetUrl: string | null;
  hasFixtureMeetLink: boolean;
  noLinkReason?: string;
  defaultTranscriptState: TranscriptAvailability;
  tags: LectureTag[];
  mobileTags?: LectureTag[];
  actionLabel: string;
  isFixture: boolean;
}
