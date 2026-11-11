import type { SubmissionCapability } from "./types";

export const DEMO_CAPABILITIES: Record<string, SubmissionCapability> = {
  "demo-net-101": {
    provider: "microsoft_teams",
    canSubmit: false,
    reason: "needs_admin_consent",
    acceptedMimeTypes: ["application/pdf", "application/x-pkt"],
    maxBytes: null,
    originalLmsUrl: "https://teams.microsoft.com",
  },
  "demo-im-201": {
    provider: "google_classroom",
    canSubmit: false,
    reason: "needs_addon_attachment",
    acceptedMimeTypes: [],
    maxBytes: null,
    originalLmsUrl: "https://classroom.google.com",
  },
  "demo-dsa-301": {
    provider: "microsoft_teams",
    canSubmit: false,
    reason: "needs_admin_consent",
    acceptedMimeTypes: ["application/pdf"],
    maxBytes: null,
    originalLmsUrl: "https://teams.microsoft.com",
  },
};
