export const GOOGLE_FILE_LIMIT = 2 * 1024 * 1024;

export const GOOGLE_SUBMISSION_STATES = [
  "NEW", "CREATED", "TURNED_IN", "RETURNED", "RECLAIMED_BY_STUDENT",
] as const;
export type GoogleSubmissionState = typeof GOOGLE_SUBMISSION_STATES[number];

export const GOOGLE_CAPABILITIES = [
  "eligible", "read_only", "wrong_account", "reconnect_required", "insufficient_scopes",
  "not_developer_associated", "unsupported_work_type", "already_submitted",
  "closed_or_not_modifiable", "provider_unavailable",
] as const;
export type GoogleCapability = typeof GOOGLE_CAPABILITIES[number];

export type GoogleSubmissionView = {
  capability: GoogleCapability;
  state: GoogleSubmissionState | null;
  verifiedAt: string | null;
  file: { name: string; state: "pending" | "uploaded" | "attached" } | null;
  pending: boolean;
};

export const STUDENT_WRITE_SCOPE = "https://www.googleapis.com/auth/classroom.coursework.me";
export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const STUDENT_WRITE_SCOPES = [STUDENT_WRITE_SCOPE, DRIVE_FILE_SCOPE];
