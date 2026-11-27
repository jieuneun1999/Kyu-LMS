import type { SimulatedObservation } from "@/features/simulated-lms/contract";
import type { TaskAttachment } from "@/features/personal-tasks/contract";

export type Provider = "google_classroom" | "microsoft_teams" | "simulated_lms";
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
  submittedAt?: Date;
  lastVerifiedAt?: Date;
  lastSyncedAt?: Date;
  isDemo: boolean;
  priority?: "low" | "normal" | "high";
  completedAt?: Date;
  version?: number;
  stale?: boolean;
  googleSubmissionState?: string;
  /** simulated_lms only: what Kyu last observed in CourseBridge. Never an official state. */
  simulated?: SimulatedObservation | null;
  /** simulated_lms only: local deep link into CourseBridge (may be http on localhost, so never sourceUrl). */
  providerLink?: string;
  /** simulated_lms resources only. */
  material?: { materialId: string; assignmentId: string | null; category: string; fileName: string | null; version: number };
  /** Personal task attachments only. */
  attachments?: TaskAttachment[];
}
