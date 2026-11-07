import type { SubmissionCapability, TransferStage } from "./types";

export function m1Capability(capability?: SubmissionCapability): SubmissionCapability {
  return {
    provider: capability?.provider ?? "google_classroom",
    canSubmit: false,
    reason: capability?.canSubmit === false ? capability.reason : "unsupported",
    acceptedMimeTypes: [],
    maxBytes: null,
    originalLmsUrl: capability?.originalLmsUrl ?? null,
  };
}

export type UnverifiedSubmission =
  | { mode: "demo"; stage: TransferStage }
  | { mode: "live"; stage: "verification_pending" | "failed" | "unsupported" };

export function unverifiedPresentation(result: UnverifiedSubmission) {
  const label = result.mode === "demo" ? "Simulation only. Nothing was submitted."
    : result.stage === "verification_pending" ? "Verification pending. Check in the original LMS."
    : result.stage === "failed" ? "Submission failed. Check in the original LMS."
    : "Direct submission is unavailable.";
  return { officialState: "unknown", canShowOfficialReceipt: false, label } as const;
}
