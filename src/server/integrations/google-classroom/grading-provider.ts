import { isObject } from "@/features/personal-tasks/contract";
import { normalizeGoogleAttachments } from "./material-discovery";
import { submissionTurnInTime } from "./read";
import { GoogleSubmissionProvider, ProviderError, providerId } from "./submission-provider";

type Target = { courseId: string; workId: string; submissionId: string; studentId: string };
type GradeProvider = Pick<GoogleSubmissionProvider, "request" | "post">;

export function gradeValue(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 && Number(value.toFixed(2)) === value
    ? value : null;
}

export function classroomTeacherSubmission(raw: Record<string, unknown>, courseId: string, workId: string) {
  if (raw.courseId !== courseId || raw.courseWorkId !== workId ||
    !["NEW", "CREATED", "TURNED_IN", "RETURNED", "RECLAIMED_BY_STUDENT"].includes(String(raw.state))) {
    throw new ProviderError(502);
  }
  const updatedAt = typeof raw.updateTime === "string" && Number.isFinite(Date.parse(raw.updateTime)) ? raw.updateTime : null;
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
    associated: raw.associatedWithDeveloper === true,
    state: String(raw.state),
    updatedAt,
    draftGrade: gradeValue(raw.draftGrade),
    assignedGrade: gradeValue(raw.assignedGrade),
  };
}

export async function sendClassroomGrade(provider: GradeProvider, target: Target,
  score: number, expectedUpdatedAt: string) {
  const path = `courses/${providerId(target.courseId)}/courseWork/${providerId(target.workId)}/studentSubmissions/${providerId(target.submissionId)}`;
  async function inspect() {
    const raw = await provider.request("classroom", path);
    const sub = classroomTeacherSubmission(raw, target.courseId, target.workId);
    if (sub.id !== target.submissionId || sub.studentId !== target.studentId || !sub.associated) throw new ProviderError(409);
    return sub;
  }
  const matches = (sub: Awaited<ReturnType<typeof inspect>>) => sub.assignedGrade === score && sub.draftGrade === score;
  let before = await inspect();
  if (before.state === "RETURNED" && matches(before)) return { status: "returned" as const, submission: before };
  if (before.state !== "TURNED_IN" || before.updatedAt !== expectedUpdatedAt) return { status: "changed" as const };
  if (!matches(before) && before.assignedGrade !== null) return { status: "existing_grade" as const };

  if (!matches(before)) {
    try {
      await provider.request("classroom", `${path}?updateMask=draftGrade,assignedGrade`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draftGrade: score, assignedGrade: score }),
      });
    } catch {
      // The write may have succeeded upstream even if the HTTP response was lost.
    }
    const afterPatch = await inspect().catch(() => null);
    if (!afterPatch || !matches(afterPatch)) return { status: "unconfirmed" as const };
    if (afterPatch.state === "RETURNED") return { status: "returned" as const, submission: afterPatch };
    if (afterPatch.state !== "TURNED_IN") return { status: "changed" as const };
    before = afterPatch;
  }
  try {
    await provider.post(`${path}:return`, {});
  } catch {
    // Readback determines whether Classroom returned the work.
  }
  const after = await inspect().catch(() => null);
  if (after?.state === "RETURNED" && matches(after)) return { status: "returned" as const, submission: after };
  if (after?.state === before.state && matches(after)) return { status: "return_pending" as const };
  return { status: "unconfirmed" as const };
}
