export type Provider = "google_classroom" | "microsoft_teams";
export type ItemSource = Provider | "personal" | "imported";
export type AcademicItemType = "assignment" | "activity" | "announcement" | "resource" | "personal_task";
export type PersonalProgress = "todo" | "done";
export type OfficialSubmissionState = "not_submitted" | "submitted" | "returned" | "unknown";

export interface AcademicItem {
  id: string;
  type: AcademicItemType;
  title: string;
  description?: string;
  courseId: string;
  courseName: string;
  courseCode: string;
  source: ItemSource;
  sourceUrl?: string;
  dueAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  personalProgress: PersonalProgress;
  officialStatus?: OfficialSubmissionState;
  lastVerifiedAt?: Date;
  lastSyncedAt?: Date;
  isDemo: boolean;
  priority?: "low" | "normal" | "high";
  completedAt?: Date;
  version?: number;
  stale?: boolean;
  googleSubmissionState?: string;
}
