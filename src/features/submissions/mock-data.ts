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
    canSubmit: true,
    reason: "available",
    acceptedMimeTypes: [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ],
    maxBytes: 10485760,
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
  "demo-pm-101": {
    provider: "google_classroom",
    canSubmit: true,
    reason: "available",
    acceptedMimeTypes: ["application/pdf", "application/zip"],
    maxBytes: 15000000,
    originalLmsUrl: "https://classroom.google.com",
  },
  "demo-oop-201": {
    provider: "google_classroom",
    canSubmit: false,
    reason: "not_eligible",
    acceptedMimeTypes: ["application/pdf"],
    maxBytes: 10485760,
    originalLmsUrl: "https://classroom.google.com",
  },
};
