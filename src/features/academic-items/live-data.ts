import { isObject, isUuid } from "@/features/personal-tasks/contract";
import type { AcademicItem } from "./types";
import type { Course } from "@/features/courses/types";

function date(value: unknown, required = false): Date | undefined {
  if ((value === null || value === undefined) && !required) return undefined;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("Saved academic timestamps could not be read.");
  return new Date(value);
}

export function providerItems(input: unknown, courses: Course[]): AcademicItem[] {
  if (!Array.isArray(input)) throw new Error("Your Google coursework could not be loaded.");
  return input.map(row => {
    if (!isObject(row) || !isUuid(row.id) || !isUuid(row.course_id) || typeof row.title !== "string" || typeof row.description !== "string" ||
      (row.progress !== "todo" && row.progress !== "done") || !Number.isSafeInteger(row.version) || Number(row.version) < 1 || typeof row.stale !== "boolean" || !isObject(row.provider_metadata)) throw new Error("Saved coursework could not be read.");
    const course = courses.find(c => c.id === row.course_id && c.provider === "google_classroom");
    if (!course) throw new Error("The saved coursework course is unavailable.");
    let sourceUrl: string | undefined;
    if (row.source_url !== null && row.source_url !== undefined) {
      if (typeof row.source_url !== "string") throw new Error("Invalid source link.");
      const url = new URL(row.source_url);
      if (url.origin !== "https://classroom.google.com" || url.username || url.password) throw new Error("Invalid source link.");
      sourceUrl = url.href;
    }
    const submission = row.provider_metadata.submission;
    const state = isObject(submission) && typeof submission.state === "string" && ["NEW","CREATED","TURNED_IN","RETURNED","RECLAIMED_BY_STUDENT"].includes(submission.state) ? submission.state : undefined;
    return { id: row.id, courseId: course.id, courseName: course.name, courseCode: course.code, type: "assignment", source: "google_classroom", title: row.title,
      description: row.description, dueAt: date(row.due_at), sourceUrl, createdAt: date(row.created_at, true)!, updatedAt: date(row.updated_at, true)!,
      personalProgress: row.progress, completedAt: date(row.completed_at), version: Number(row.version), isDemo: false,
      lastSyncedAt: date(row.synced_at), stale: row.stale, officialStatus: "unknown", googleSubmissionState: state,
      lastVerifiedAt: state ? date(row.synced_at) : undefined };
  });
}
