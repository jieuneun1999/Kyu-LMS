import type { Course } from "@/features/courses/types";

const ANNOUNCEMENTS_SCOPE = "https://www.googleapis.com/auth/classroom.announcements.readonly";
const MAX_READ_IDS = 500;

export type AnnouncementAccess = "available" | "permission" | "unavailable";

/** A synced class can have no announcements, or Kyu may not have been able to read them. */
export function announcementAccess(course: Pick<Course, "resourceFamilies"> | undefined): AnnouncementAccess {
  const family = course?.resourceFamilies?.announcements;
  // FORBIDDEN means Google refused a permission the student already granted.
  if (family?.status === "missing_scope") return family.errorCode === "FORBIDDEN" ? "unavailable" : "permission";
  return family?.status === "failed" ? "unavailable" : "available";
}

export function workspaceAnnouncementAccess(courses: readonly Course[]): AnnouncementAccess {
  const states = courses.filter(course => !course.stale && course.classroomRole !== "teacher").map(announcementAccess);
  return states.find(state => state === "permission") ?? states.find(state => state === "unavailable") ?? "available";
}

/** "drive" asks only for PDF access; "optional" also covers announcements and topics. */
export function classroomUpgradeMode(state: { pdfAccessRequired: boolean; missingOptionalScopes: readonly string[] }): "drive" | "optional" | null {
  if (state.missingOptionalScopes.includes(ANNOUNCEMENTS_SCOPE)) return "optional";
  if (state.pdfAccessRequired) return "drive";
  return state.missingOptionalScopes.length ? "optional" : null;
}

const readKey = (ownerId: string) => `kyu-read-updates:${ownerId}`;

export function loadReadIds(ownerId: string): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(readKey(ownerId)) ?? "[]");
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function saveReadIds(ownerId: string, ids: readonly string[]) {
  try { localStorage.setItem(readKey(ownerId), JSON.stringify(ids.slice(-MAX_READ_IDS))); } catch {}
}
