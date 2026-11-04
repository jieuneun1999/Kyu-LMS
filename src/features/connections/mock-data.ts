import type { ConnectedAccount } from "./types";
import { DEMO_STUDENT } from "@/lib/constants";

export const DEMO_ACCOUNTS: ConnectedAccount[] = [
  {
    id: "conn-google",
    provider: "google_classroom",
    email: DEMO_STUDENT.email,
    displayName: DEMO_STUDENT.fullName,
    status: "submission_enabled",
    scopes: ["classroom.coursework.me", "drive.file"],
    lastSyncedAt: new Date("2026-10-24T15:30:00+08:00"),
    isDemo: true,
  },
  {
    id: "conn-teams",
    provider: "microsoft_teams",
    email: DEMO_STUDENT.email,
    displayName: DEMO_STUDENT.fullName,
    status: "requires_admin_consent",
    scopes: ["EduAssignments.Read"],
    lastSyncedAt: new Date("2026-10-24T15:30:00+08:00"),
    isDemo: true,
  },
];
