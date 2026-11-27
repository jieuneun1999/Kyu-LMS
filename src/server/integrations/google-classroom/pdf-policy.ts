import "server-only";
import { isUuid } from "@/features/personal-tasks/contract";
import type { ClassroomPdfPostKind } from "./material-discovery";
import {
  CLASSROOM_MATERIALS_READ_SCOPE,
  CLASSROOM_PDF_SCOPES,
  GOOGLE_DRIVE_READ_SCOPE,
  classroomCapabilities,
} from "./scopes";

export type ClassroomPdfAccessInput = {
  ownerId: string;
  courseExternalId: string;
  scopes: readonly string[];
  kind?: ClassroomPdfPostKind;
  courseActive?: boolean;
};

/**
 * Checks whether granted OAuth scopes authorize Drive PDF verification and
 * reading the requested Classroom post family.
 */
export function hasClassroomPdfScopes(scopes: readonly string[], kind?: ClassroomPdfPostKind): boolean {
  const caps = classroomCapabilities(scopes);
  if (!caps.driveRead) return false;
  if (kind === "material") return caps.materials;
  if (kind === "assignment") {
    return (caps.courses && (caps.studentWork || caps.teacherWork)) || caps.materials;
  }
  return CLASSROOM_PDF_SCOPES.every(scope => scopes.includes(scope));
}

/**
 * Provider-backed Classroom PDF authorization: any authenticated Kyu user
 * with an active course, valid Drive/Classroom scopes, and live provider access.
 */
export function classroomPdfProviderAuthorized(input: ClassroomPdfAccessInput): boolean {
  if (!isUuid(input.ownerId) || !/^[A-Za-z0-9_-]{1,256}$/.test(input.courseExternalId)) return false;
  if (input.courseActive === false) return false;
  return hasClassroomPdfScopes(input.scopes, input.kind);
}

/**
 * @deprecated Legacy Wave 1 pilot allowlist helpers kept temporarily for Wave 3 chat callers.
 * New Classroom discovery, ingestion, and citations do not gate on these env lists.
 */
export function classroomPdfCourses() {
  return (process.env.KYU_GOOGLE_PDF_COURSE_IDS ?? "").split(",").map(id => id.trim()).filter(id => /^[0-9]{1,32}$/.test(id));
}

/** @deprecated Legacy Wave 1 pilot allowlist helper kept temporarily for Wave 3 chat callers. */
export function classroomPdfOwner(ownerId: string) {
  return isUuid(ownerId) && (process.env.KYU_GOOGLE_PDF_OWNER_IDS ?? "").split(",").some(id => id.trim() === ownerId);
}

/** @deprecated Legacy Wave 1 pilot allowlist helper kept temporarily for Wave 3 chat callers. */
export function classroomPdfAllowed(ownerId: string, courseId: string) {
  return classroomPdfOwner(ownerId) && classroomPdfCourses().includes(courseId);
}

export { CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE };
