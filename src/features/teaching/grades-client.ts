import type { ClassroomAttachment } from "@/features/academic-items/types";
import { isObject } from "@/features/personal-tasks/contract";
import { normalizeTeacherSubmissionStatus, type TeacherSubmissionRecord } from "./workspace-data";

export type ActivityContext = { itemId: string; courseId: string; courseName: string; courseCode: string; activityTitle: string };

export type ClassroomSubmissionPage = {
  rows: TeacherSubmissionRecord[];
  maxPoints: number | null;
  canGrade: boolean;
  classroomUrl: string | null;
  nextPageToken: string | null;
};

const score = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
const date = (value: unknown) => typeof value === "string" && Number.isFinite(Date.parse(value)) ? new Date(value) : undefined;

/** Maps one page of `GET /api/teaching/grades` onto Mae's teacher rows. Only the assigned grade is shown, never a draft. */
export function classroomSubmissionPage(value: unknown, activity: ActivityContext): ClassroomSubmissionPage {
  if (!isObject(value) || !Array.isArray(value.submissions)) throw new Error("Google Classroom returned an unexpected submission list.");
  const maxPoints = score(value.maxPoints);
  const canGrade = value.canGrade === true;
  const classroomUrl = typeof value.classroomUrl === "string" && value.classroomUrl.startsWith("https://classroom.google.com/") ? value.classroomUrl : null;
  const rows = value.submissions.flatMap((raw): TeacherSubmissionRecord[] => {
    if (!isObject(raw) || typeof raw.id !== "string" || typeof raw.studentId !== "string" || typeof raw.state !== "string") return [];
    const assignedGrade = score(raw.assignedGrade);
    const updatedAt = typeof raw.updatedAt === "string" ? raw.updatedAt : null;
    return [{
      id: raw.id,
      itemId: activity.itemId,
      courseId: activity.courseId,
      courseName: activity.courseName,
      courseCode: activity.courseCode,
      activityTitle: activity.activityTitle,
      studentName: typeof raw.studentName === "string" && raw.studentName.trim() ? raw.studentName : "Name not shared by Classroom",
      provider: "google_classroom",
      rawState: raw.state,
      status: normalizeTeacherSubmissionStatus(raw.state, assignedGrade),
      submittedAt: date(raw.submittedAt),
      ...(typeof raw.late === "boolean" ? { late: raw.late } : {}),
      assignedGrade,
      ...(maxPoints !== null ? { maxPoints } : {}),
      attachments: Array.isArray(raw.attachments) ? raw.attachments.filter(isObject) as unknown as ClassroomAttachment[] : [],
      ...(classroomUrl ? { reviewUrl: classroomUrl } : {}),
      ...(canGrade && raw.state === "TURNED_IN" && updatedAt ? { grading: { studentId: raw.studentId, expectedUpdatedAt: updatedAt } } : {}),
    }];
  });
  const nextPageToken = typeof value.nextPageToken === "string" && value.nextPageToken ? value.nextPageToken : null;
  return { rows, maxPoints, canGrade, classroomUrl, nextPageToken };
}

/** A returned submission without an assigned score: the teacher returned it with feedback only. */
export const returnedWithoutGrade = (row: Pick<TeacherSubmissionRecord, "rawState" | "assignedGrade">) =>
  row.rawState.toUpperCase() === "RETURNED" && (row.assignedGrade === null || row.assignedGrade === undefined);
