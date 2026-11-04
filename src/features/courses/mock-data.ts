import type { Course } from "./types";

export const DEMO_COURSES: Course[] = [
  {
    id: "course-net101",
    name: "Networking Fundamentals",
    code: "NET101",
    source: "microsoft_teams",
    provider: "microsoft_teams",
    itemCount: 8,
    upcomingCount: 1,
    lastSyncedAt: new Date("2026-10-24T15:30:00+08:00"),
    isDemo: true,
  },
  {
    id: "course-im201",
    name: "Information Management",
    code: "IM201",
    source: "google_classroom",
    provider: "google_classroom",
    itemCount: 12,
    upcomingCount: 1,
    lastSyncedAt: new Date("2026-10-24T15:30:00+08:00"),
    isDemo: true,
  },
  {
    id: "course-dsa301",
    name: "Data Structures and Algorithms",
    code: "DSA301",
    source: "microsoft_teams",
    provider: "microsoft_teams",
    itemCount: 10,
    upcomingCount: 1,
    lastSyncedAt: new Date("2026-10-24T15:30:00+08:00"),
    isDemo: true,
  },
];
