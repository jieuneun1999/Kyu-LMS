export const GOOGLE_IDENTITY_BASE_SCOPE = "openid";
export const GOOGLE_IDENTITY_PROFILE_SCOPE = "profile";
export const GOOGLE_IDENTITY_EMAIL_SCOPE = "email";

export const CLASSROOM_COURSES_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.courses.readonly";
export const CLASSROOM_STUDENT_WORK_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.coursework.me.readonly";
export const CLASSROOM_STUDENT_SUBMISSIONS_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly";
export const CLASSROOM_TEACHER_WORK_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.coursework.students.readonly";
export const CLASSROOM_TEACHER_WORK_WRITE_SCOPE =
  "https://www.googleapis.com/auth/classroom.coursework.students";

export const CLASSROOM_ANNOUNCEMENTS_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.announcements.readonly";
export const CLASSROOM_MATERIALS_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly";
export const CLASSROOM_TOPICS_READ_SCOPE =
  "https://www.googleapis.com/auth/classroom.topics.readonly";
export const GOOGLE_DRIVE_READ_SCOPE =
  "https://www.googleapis.com/auth/drive.readonly";

export const CLASSROOM_PDF_SCOPES = [
  CLASSROOM_MATERIALS_READ_SCOPE,
  GOOGLE_DRIVE_READ_SCOPE,
] as const;

export const CLASSROOM_OPTIONAL_READ_SCOPES = [
  CLASSROOM_ANNOUNCEMENTS_READ_SCOPE,
  CLASSROOM_PDF_SCOPES[0],
  CLASSROOM_TOPICS_READ_SCOPE,
  CLASSROOM_PDF_SCOPES[1],
] as const;

/** Lets Kyu register a course for Classroom change notifications; requested only when push is configured. */
export const CLASSROOM_PUSH_SCOPE = "https://www.googleapis.com/auth/classroom.push-notifications";

export const CLASSROOM_ENROLL_SCOPE = "https://www.googleapis.com/auth/classroom.rosters";

/** Lets a professor see who submitted; requested only when they choose Show student names. */
export const CLASSROOM_ROSTER_READ_SCOPE = "https://www.googleapis.com/auth/classroom.rosters.readonly";

/** Lets a professor create Google Meet spaces from Add lecture; requested only when they choose Create Google Meet. */
export const MEET_SPACE_CREATE_SCOPE = "https://www.googleapis.com/auth/meetings.space.created";

export const GOOGLE_AUTH_MODES = [
  "read",
  "optional",
  "drive",
  "teacher",
  "submission",
  "assignments",
  "enroll",
  "meet",
  "roster",
] as const;
export type GoogleAuthMode = typeof GOOGLE_AUTH_MODES[number];

export type GoogleClassroomCapabilities = {
  courses: boolean;
  studentWork: boolean;
  teacherWork: boolean;
  announcements: boolean;
  materials: boolean;
  topics: boolean;
  driveRead: boolean;
};

const STUDENT_WORK_READ_EQUIVALENTS = [
  CLASSROOM_STUDENT_WORK_READ_SCOPE,
  CLASSROOM_STUDENT_SUBMISSIONS_READ_SCOPE,
  "https://www.googleapis.com/auth/classroom.coursework.me",
] as const;

const TEACHER_WORK_READ_EQUIVALENTS = [
  CLASSROOM_TEACHER_WORK_READ_SCOPE,
  CLASSROOM_TEACHER_WORK_WRITE_SCOPE,
] as const;

/** Summarize Classroom and Drive capabilities granted by a stored scope list. */
export function classroomCapabilities(scopes: readonly string[]): GoogleClassroomCapabilities {
  return {
    courses: scopes.includes(CLASSROOM_COURSES_READ_SCOPE),
    studentWork: STUDENT_WORK_READ_EQUIVALENTS.some(scope => scopes.includes(scope)),
    teacherWork: TEACHER_WORK_READ_EQUIVALENTS.some(scope => scopes.includes(scope)),
    announcements: scopes.includes(CLASSROOM_ANNOUNCEMENTS_READ_SCOPE),
    materials: scopes.includes(CLASSROOM_MATERIALS_READ_SCOPE),
    topics: scopes.includes(CLASSROOM_TOPICS_READ_SCOPE),
    driveRead: scopes.includes(GOOGLE_DRIVE_READ_SCOPE),
  };
}

/** List optional Classroom/Drive read scopes not yet granted on the account. */
export function missingOptionalClassroomScopes(scopes: readonly string[]): string[] {
  return CLASSROOM_OPTIONAL_READ_SCOPES.filter(scope => !scopes.includes(scope));
}

/** Merge previously granted scopes with newly returned scopes without duplicates. */
export function mergeGrantedScopes(
  existing: readonly string[] | null | undefined,
  incoming: readonly string[],
): string[] {
  const merged: string[] = [];
  const seen = new Set<string>();
  for (const scope of [...(existing ?? []), ...incoming]) {
    if (typeof scope === "string" && scope && !seen.has(scope)) {
      seen.add(scope);
      merged.push(scope);
    }
  }
  return merged;
}
