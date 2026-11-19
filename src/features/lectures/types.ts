export type LectureSessionPhase = "scheduled" | "ended" | "cancelled";
export type CompanionView = "notes" | "transcript" | "summary";
export type SaveState = "saved" | "dirty" | "saving" | "error";

export interface LectureBookmark {
  id: string;
  sourceLabel: string;
  text: string;
}

export interface LectureTag {
  label: string;
  tone: "neutral" | "info" | "success" | "warning";
  dot?: boolean;
}

export interface LectureSession {
  id: string;
  courseId: string;
  title: string;
  phase: LectureSessionPhase;
  monthLabel: string;
  dayLabel: string;
  whenLabel: string;
  whenCompact: string;
  sourceNote: string;
  meetUrl: string | null;
  tags: LectureTag[];
  mobileTags?: LectureTag[];
  actionLabel: string;
}
