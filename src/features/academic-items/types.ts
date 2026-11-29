import type { SimulatedObservation } from "@/features/simulated-lms/contract";
import type { TaskAttachment } from "@/features/personal-tasks/contract";

export type Provider = "google_classroom" | "microsoft_teams" | "simulated_lms";
export type ItemSource = Provider | "personal" | "imported";
export type AcademicItemType = "assignment" | "activity" | "announcement" | "resource" | "personal_task";
export type PersonalProgress = "todo" | "done";
export type OfficialSubmissionState = "not_submitted" | "submitted" | "returned" | "unknown";
export type GoogleWorkType = "ASSIGNMENT" | "SHORT_ANSWER_QUESTION" | "MULTIPLE_CHOICE_QUESTION";
export type ClassroomAttachmentKind = "drive_file" | "youtube" | "link" | "form" | "unknown";

export interface ClassroomAttachment {
  kind: ClassroomAttachmentKind;
  externalId?: string;
  title: string;
  url: string | null;
  mimeType?: string | null;
  thumbnailUrl?: string | null;
}

export interface SubmissionReceipt {
  submissionId?: string;
  googleState: string;
  officialStatus: OfficialSubmissionState;
  late?: boolean;
  submittedAt?: Date;
  observedAt: Date;
  assignedGrade?: number | null;
  draftGrade?: number | null;
  alternateLink?: string | null;
}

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
  providerCompletion?: "todo" | "done" | "unknown";
  submittedAt?: Date;
  lastVerifiedAt?: Date;
  lastSyncedAt?: Date;
  isDemo: boolean;
  priority?: "low" | "normal" | "high";
  completedAt?: Date;
  version?: number;
  stale?: boolean;
  googleSubmissionState?: string;
  workType?: GoogleWorkType;
  subtype?: string;
  topicId?: string;
  topicName?: string;
  maxPoints?: number;
  authorName?: string;
  attachments?: ClassroomAttachment[];
  submissionReceipt?: SubmissionReceipt | null;
  /** simulated_lms only: what Kyu last observed in Simulated Microsoft Teams. Never an official state. */
  simulated?: SimulatedObservation | null;
  /** simulated_lms only: local deep link into Simulated Microsoft Teams (may be http on localhost, so never sourceUrl). */
  providerLink?: string;
  /** simulated_lms resources only. */
  material?: { materialId: string; assignmentId: string | null; category: string; fileName: string | null; version: number };
  /** Personal task attachments only. */
  personalAttachments?: TaskAttachment[];
}
