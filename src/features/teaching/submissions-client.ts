import type { ClassroomAttachment } from "@/features/academic-items/types";
import { isObject } from "@/features/personal-tasks/contract";
import { normalizeTeacherSubmissionStatus, type TeacherSubmissionRecord } from "./workspace-data";

export type ActivityContext = { itemId: string; courseId: string; courseName: string; courseCode: string; activityTitle: string };

/** `permission`: the professor can fix it by allowing class-list access. `unavailable`: Google did not return the list. */
export type StudentNames = "shared" | "permission" | "unavailable";

export type ClassroomSubmissionPage = {
  rows: TeacherSubmissionRecord[];
  names: StudentNames;
  nextPageToken: string | null;
};

export type ClassroomOverview = { rows: TeacherSubmissionRecord[]; names: StudentNames; complete: boolean };

export const NAME_NOT_SHARED = "Name not shared by Classroom";

const date = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value) : undefined;
const studentNames = (value: unknown): StudentNames => value === "shared" || value === "permission" ? value : "unavailable";

function submissionRow(raw: Record<string, unknown>, activity: ActivityContext, reviewUrl: string | null): TeacherSubmissionRecord | null {
  if (typeof raw.id !== "string" || typeof raw.state !== "string") return null;
  const status = normalizeTeacherSubmissionStatus(raw.state);
  return {
    id: raw.id,
    itemId: activity.itemId,
    courseId: activity.courseId,
    courseName: activity.courseName,
    courseCode: activity.courseCode,
    activityTitle: activity.activityTitle,
    studentName: typeof raw.studentName === "string" && raw.studentName.trim() ? raw.studentName : NAME_NOT_SHARED,
    provider: "google_classroom",
    rawState: raw.state,
    status,
    submittedAt: date(raw.submittedAt),
    // Google also marks overdue work that was never turned in as late.
    late: status === "submitted" && raw.late === true,
    attachments: Array.isArray(raw.attachments) ? raw.attachments.filter(isObject) as unknown as ClassroomAttachment[] : [],
    ...(reviewUrl ? { reviewUrl } : {}),
  };
}

/** Maps one page of `GET /api/teaching/submissions?itemId=`. */
export function classroomSubmissionPage(value: unknown, activity: ActivityContext): ClassroomSubmissionPage {
  if (!isObject(value) || !Array.isArray(value.submissions)) throw new Error("Google Classroom returned an unexpected submission list.");
  const classroomUrl = typeof value.classroomUrl === "string" && value.classroomUrl.startsWith("https://classroom.google.com/") ? value.classroomUrl : null;
  return {
    rows: value.submissions.flatMap((raw) => (isObject(raw) && submissionRow(raw, activity, classroomUrl)) || []),
    names: studentNames(value.names),
    nextPageToken: typeof value.nextPageToken === "string" && value.nextPageToken ? value.nextPageToken : null,
  };
}

/** Maps `GET /api/teaching/submissions?courseId=` onto the assignments Kyu shows for that class. */
export function classroomOverview(
  value: unknown,
  course: { id: string; name: string; code: string },
  items: readonly { id: string; courseId: string; title: string }[],
): ClassroomOverview {
  if (!isObject(value) || !Array.isArray(value.submissions)) throw new Error("Google Classroom returned an unexpected submission list.");
  const titles = new Map(items.filter((item) => item.courseId === course.id).map((item) => [item.id, item.title]));
  return {
    rows: value.submissions.flatMap((raw) => {
      const activityTitle = isObject(raw) && typeof raw.itemId === "string" ? titles.get(raw.itemId) : undefined;
      if (!isObject(raw) || activityTitle === undefined) return [];
      return submissionRow(raw, { itemId: String(raw.itemId), courseId: course.id, courseName: course.name, courseCode: course.code, activityTitle }, null) ?? [];
    }),
    names: studentNames(value.names),
    complete: value.complete === true,
  };
}

/** For example "2 of 5 submitted: Brian Reyes, Lea Cruz". */
export function submittedSummary(rows: readonly Pick<TeacherSubmissionRecord, "studentName" | "status">[]): string {
  if (!rows.length) return "No one is assigned yet";
  const submitted = rows.filter((row) => row.status === "submitted");
  const names = submitted.map((row) => row.studentName).filter((name) => name !== NAME_NOT_SHARED);
  const count = `${submitted.length} of ${rows.length} submitted`;
  if (!names.length) return count;
  const more = submitted.length - Math.min(names.length, 3);
  return `${count}: ${names.slice(0, 3).join(", ")}${more ? ` and ${more} more` : ""}`;
}
