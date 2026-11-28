import { isObject, isUuid } from "@/features/personal-tasks/contract";

export const ASSIGNMENT_TITLE_MAX = 300;
export const ASSIGNMENT_DESCRIPTION_MAX = 30_000;
export const ASSIGNMENT_POINTS_MAX = 1000;

/** What a teacher submits to post a Classroom assignment through Kyu. */
export type TeacherAssignmentDraft = {
  courseId: string;
  title: string;
  description: string;
  dueAt: string | null;
  maxPoints: number | null;
};

export type TeacherAssignmentReceipt = {
  courseId: string;
  workId: string;
  title: string;
  alternateLink: string | null;
};

export class AssignmentDraftError extends Error {}

export function parseTeacherAssignmentDraft(value: unknown, now = Date.now()): TeacherAssignmentDraft {
  if (!isObject(value)) throw new AssignmentDraftError("Fill in the assignment details.");
  if (!isUuid(value.courseId)) throw new AssignmentDraftError("Choose a class you teach.");
  const title = typeof value.title === "string" ? value.title.trim() : "";
  if (!title || title.length > ASSIGNMENT_TITLE_MAX) throw new AssignmentDraftError(`Add a title of up to ${ASSIGNMENT_TITLE_MAX} characters.`);
  const description = typeof value.description === "string" ? value.description.trim() : "";
  if (description.length > ASSIGNMENT_DESCRIPTION_MAX) throw new AssignmentDraftError("Shorten the instructions.");

  let dueAt: string | null = null;
  if (value.dueAt !== null && value.dueAt !== undefined && value.dueAt !== "") {
    const time = typeof value.dueAt === "string" ? Date.parse(value.dueAt) : Number.NaN;
    if (!Number.isFinite(time)) throw new AssignmentDraftError("Choose a valid due date and time.");
    if (time <= now) throw new AssignmentDraftError("Choose a due date in the future.");
    dueAt = new Date(time).toISOString();
  }

  let maxPoints: number | null = null;
  if (value.maxPoints !== null && value.maxPoints !== undefined && value.maxPoints !== "") {
    const points = typeof value.maxPoints === "number" ? value.maxPoints : Number(value.maxPoints);
    if (!Number.isInteger(points) || points < 0 || points > ASSIGNMENT_POINTS_MAX) {
      throw new AssignmentDraftError(`Points must be a whole number from 0 to ${ASSIGNMENT_POINTS_MAX}.`);
    }
    maxPoints = points;
  }

  return { courseId: value.courseId, title, description, dueAt, maxPoints };
}

/** Classroom stores due dates as separate UTC date and time parts. */
export function classroomDue(dueAt: string | null) {
  if (!dueAt) return {};
  const due = new Date(dueAt);
  return {
    dueDate: { year: due.getUTCFullYear(), month: due.getUTCMonth() + 1, day: due.getUTCDate() },
    dueTime: { hours: due.getUTCHours(), minutes: due.getUTCMinutes() },
  };
}
