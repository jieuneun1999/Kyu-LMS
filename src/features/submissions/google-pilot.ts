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
  submittedAt?: string;
  assignedGrade?: number;
  file: { name: string; state: "pending" | "uploaded" | "attached" } | null;
  pending: boolean;
};

export async function turnInGoogleFile(
  initial: GoogleSubmissionView,
  file: File | null,
  write: (action: "upload" | "attach" | "turn_in", selectedFile?: File) => Promise<GoogleSubmissionView>,
) {
  const canContinue = (view: GoogleSubmissionView) => view.capability === "eligible" && !view.pending;
  if (!canContinue(initial)) return;

  let current = initial;
  if (!current.file || current.file.state === "pending") {
    if (!file) return;
    current = await write("upload", file);
    if (current.file?.state !== "uploaded") return;
  }
  if (!canContinue(current)) return;
  if (current.file?.state === "uploaded") current = await write("attach");
  if (canContinue(current) && current.file?.state === "attached") await write("turn_in");
}

export const STUDENT_WRITE_SCOPE = "https://www.googleapis.com/auth/classroom.coursework.me";
export const DRIVE_FILE_SCOPE = "https://www.googleapis.com/auth/drive.file";
export const STUDENT_WRITE_SCOPES = [STUDENT_WRITE_SCOPE, DRIVE_FILE_SCOPE];
