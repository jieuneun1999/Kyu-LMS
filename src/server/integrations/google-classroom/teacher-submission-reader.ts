import { isObject } from "@/features/personal-tasks/contract";
import { normalizeGoogleAttachments } from "./material-discovery";
import { submissionTurnInTime } from "./read";
import { GoogleSubmissionProvider, ProviderError, providerId, providerRecord } from "./submission-provider";

type ReadProvider = Pick<GoogleSubmissionProvider, "request">;

const NAME_PAGES = 10;
const SUBMISSION_PAGES = 20;

const nextToken = (value: unknown) => typeof value === "string" && value && value.length <= 4096 ? value : null;

/** Names by Google user ID, or null when Google refuses the class list. */
export async function classroomStudentNames(provider: ReadProvider, courseId: string) {
  const params = new URLSearchParams({ pageSize: "100", fields: "students(courseId,userId,profile(id,name(fullName))),nextPageToken" });
  const names = new Map<string, string>();
  for (let page = 0; page < NAME_PAGES; page++) {
    const list = await provider.request("classroom", `courses/${providerId(courseId)}/students?${params}`).catch(() => null);
    if (!list) return page === 0 ? null : names;
    for (const student of Array.isArray(list.students) ? list.students : []) {
      if (!isObject(student) || student.courseId !== courseId || typeof student.userId !== "string" ||
        !isObject(student.profile) || student.profile.id !== student.userId || !isObject(student.profile.name) ||
        typeof student.profile.name.fullName !== "string") continue;
      const name = student.profile.name.fullName.trim();
      if (name) names.set(student.userId, name.slice(0, 300));
    }
    const token = nextToken(list.nextPageToken);
    if (!token) break;
    params.set("pageToken", token);
  }
  return names;
}

/** Reads a whole class in one list instead of one request per assignment. `complete` is false when pages remain. */
export async function classroomCourseSubmissions(provider: ReadProvider, courseId: string, workIds: ReadonlySet<string>) {
  const params = new URLSearchParams({ pageSize: "100",
    fields: "studentSubmissions(id,userId,courseId,courseWorkId,state,late,submissionHistory),nextPageToken" });
  const submissions: (ReturnType<typeof classroomTeacherSubmission> & { workId: string })[] = [];
  for (let page = 0; page < SUBMISSION_PAGES; page++) {
    const list = await provider.request("classroom", `courses/${providerId(courseId)}/courseWork/-/studentSubmissions?${params}`);
    const entries = list.studentSubmissions ?? [];
    if (!Array.isArray(entries)) throw new ProviderError(502);
    for (const entry of entries) {
      const raw = providerRecord(entry);
      const workId = providerId(raw.courseWorkId);
      if (raw.courseId !== courseId) throw new ProviderError(502);
      if (workIds.has(workId)) submissions.push({ ...classroomTeacherSubmission(raw, courseId, workId), workId });
    }
    const token = nextToken(list.nextPageToken);
    if (!token) return { submissions, complete: true };
    params.set("pageToken", token);
  }
  return { submissions, complete: false };
}

/** Who submitted and when. Grades are left out on purpose: professors grade in Google Classroom. */
export function classroomTeacherSubmission(raw: Record<string, unknown>, courseId: string, workId: string) {
  if (raw.courseId !== courseId || raw.courseWorkId !== workId ||
    !["NEW", "CREATED", "TURNED_IN", "RETURNED", "RECLAIMED_BY_STUDENT"].includes(String(raw.state))) {
    throw new ProviderError(502);
  }
  const id = providerId(raw.id);
  const attachments = isObject(raw.assignmentSubmission) && Array.isArray(raw.assignmentSubmission.attachments)
    ? raw.assignmentSubmission.attachments.slice(0, 20).map(entry =>
        isObject(entry) && isObject(entry.driveFile) ? { ...entry, driveFile: { driveFile: entry.driveFile } } : entry)
    : [];
  return {
    id,
    studentId: providerId(raw.userId),
    submittedAt: raw.state === "TURNED_IN" || raw.state === "RETURNED" ? submissionTurnInTime(raw.submissionHistory) : null,
    late: typeof raw.late === "boolean" ? raw.late : null,
    attachments: normalizeGoogleAttachments({ id, state: "PUBLISHED", courseId, materials: attachments }, courseId),
    state: String(raw.state),
  };
}
