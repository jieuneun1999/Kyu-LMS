import type { Provider } from "../academic-items/types";

export type SubmissionCapabilityReason =
  | "available"
  | "not_connected"
  | "needs_admin_consent"
  | "needs_addon_attachment"
  | "not_eligible"
  | "wrong_account"
  | "not_assigned"
  | "closed"
  | "unsupported_type"
  | "unsupported"
  | "unknown";

export interface SubmissionCapability {
  provider: Provider;
  canSubmit: boolean;
  reason: SubmissionCapabilityReason;
  acceptedMimeTypes: string[];
  maxBytes: number | null;
  originalLmsUrl: string | null;
}

export type TransferStage =
  | "idle"
  | "selected"
  | "validating"
  | "uploading"
  | "attaching"
  | "submitting"
  | "verification_pending"
  | "verified_submitted"
  | "unsupported"
  | "failed";

export interface SubmissionAttempt {
  id: string;
  stage: TransferStage;
  files: AttachedFile[];
  error?: string;
  providerSubmissionId?: string;
  verifiedAt?: Date;
}

export interface AttachedFile {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  state: "ready" | "uploading" | "attached" | "failed";
  progress?: number;
}
