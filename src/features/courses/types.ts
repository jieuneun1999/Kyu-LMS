import type { ItemSource, Provider } from "../academic-items/types";

export type ResourceFamilyName = "course_work" | "student_submissions" | "materials" | "announcements" | "topics";
export type ResourceFamilyStatusValue = "complete" | "partial" | "missing_scope" | "failed" | "skipped";

export interface CourseResourceFamilyState {
  status: ResourceFamilyStatusValue;
  syncedAt?: Date;
  errorCode?: string | null;
}

export interface CourseTopic {
  id: string;
  courseId: string;
  externalId: string;
  name: string;
  updatedAt?: Date;
  stale?: boolean;
}

export interface AccountFreshness {
  provider: Provider;
  accountId: string;
  syncState: "idle" | "syncing" | "succeeded" | "partial" | "failed";
  lastSyncAt?: Date;
  lastAttemptAt?: Date;
  lastError: string | null;
  grantedScopes: string[];
}

export interface Course {
  id: string;
  name: string;
  code: string;
  source: ItemSource;
  provider?: Provider;
  itemCount: number;
  upcomingCount: number;
  lastSyncedAt?: Date;
  isDemo: boolean;
  stale?: boolean;
  sourceUrl?: string;
  /** Owner-checked backend redirect; simulated provider metadata is never trusted as an outbound link. */
  providerLink?: string;
  section?: string;
  room?: string;
  subject?: string;
  courseState?: string;
  classroomRole?: "student" | "teacher";
  lectureRole?: "instructor" | "student" | null;
  topics?: CourseTopic[];
  resourceFamilies?: Partial<Record<ResourceFamilyName, CourseResourceFamilyState>>;
}
