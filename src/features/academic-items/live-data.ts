import { isObject, isUuid } from "@/features/personal-tasks/contract";
import type { AcademicItem, OfficialSubmissionState } from "./types";
import type { Course } from "@/features/courses/types";
import { GOOGLE_SUBMISSION_STATES } from "@/features/submissions/google-pilot";
import { parseObservation } from "@/features/simulated-lms/contract";

function date(value: unknown, required = false): Date | undefined {
  if ((value === null || value === undefined) && !required) return undefined;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("Saved academic timestamps could not be read.");
  return new Date(value);
}

function googleState(value: unknown) {
  return GOOGLE_SUBMISSION_STATES.find(state => state === value);
}

function officialStatus(state: ReturnType<typeof googleState>): OfficialSubmissionState {
  if (state === "TURNED_IN") return "submitted";
  if (state === "RETURNED") return "returned";
  return state ? "not_submitted" : "unknown";
}

function googleCompletion(state: ReturnType<typeof googleState>, submittedAt: Date | undefined): AcademicItem["providerCompletion"] {
  if (state === "TURNED_IN") return "done";
  if (state === "RETURNED") return submittedAt ? "done" : "unknown";
  return state ? "todo" : "unknown";
}

export function providerItems(input: unknown, courses: Course[], receiptInput: unknown = []): AcademicItem[] {
  if (!Array.isArray(input)) throw new Error("Your Google coursework could not be loaded.");
  const availableReceipts = receiptInput ?? [];
  if (!Array.isArray(availableReceipts)) throw new Error("Classroom status could not be loaded.");
  const receipts = new Map(availableReceipts.map(receipt => {
    if (!isObject(receipt) || !isUuid(receipt.item_id)) throw new Error("Classroom status could not be read.");
    const state = googleState(receipt.google_state);
    if (!state) throw new Error("Classroom status could not be read.");
    return [receipt.item_id, { state, verifiedAt: date(receipt.last_verified_at, true)!,
      submissionId: typeof receipt.provider_submission_id === "string" ? receipt.provider_submission_id : undefined }] as const;
  }));
  return input.map(row => {
    if (isObject(row) && row.provider === "simulated_lms") return simulatedItem(row, courses);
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
    const syncedAt = date(row.synced_at);
    const syncedState = receiptInput !== null && isObject(submission) && syncedAt ? googleState(submission.state) : undefined;
    const syncedChange = isObject(submission) && typeof submission.updatedAt === "string" ? Date.parse(submission.updatedAt) : NaN;
    const receipt = receipts.get(row.id);
    const syncedSubmittedAt = (syncedState === "TURNED_IN" || syncedState === "RETURNED") &&
      isObject(submission) && typeof submission.submittedAt === "string" && Number.isFinite(Date.parse(submission.submittedAt))
      ? new Date(submission.submittedAt) : undefined;
    const matchingHistory = receipt && receipt.state === syncedState && receipt.submissionId &&
      isObject(submission) && submission.id === receipt.submissionId &&
      typeof submission.observedAt === "string" && Date.parse(submission.observedAt) >= receipt.verifiedAt.getTime();
    // Sync completion can occur after a newer detail read. Compare the provider's state-change time.
    const observation = receipt && (!syncedState || !(syncedChange > receipt.verifiedAt.getTime()))
      ? { ...receipt, submittedAt: matchingHistory ? syncedSubmittedAt : undefined }
      : { state: syncedState, verifiedAt: syncedState ? syncedAt : undefined, submittedAt: syncedSubmittedAt };
    return { id: row.id, courseId: course.id, courseName: course.name, courseCode: course.code, type: "assignment", source: "google_classroom", title: row.title,
      description: row.description, dueAt: date(row.due_at), sourceUrl, createdAt: date(row.created_at, true)!, updatedAt: date(row.updated_at, true)!,
      personalProgress: row.progress, completedAt: date(row.completed_at), version: Number(row.version), isDemo: false,
      lastSyncedAt: syncedAt, stale: row.stale, officialStatus: officialStatus(observation.state), googleSubmissionState: observation.state,
      providerCompletion: googleCompletion(observation.state, observation.submittedAt), submittedAt: observation.submittedAt,
      lastVerifiedAt: observation.verifiedAt };
  });
}

const TYPES = ["assignment", "resource", "announcement"] as const;

/** CourseBridge rows: the course must be a simulated_lms course; official status stays unknown. */
function simulatedItem(row: Record<string, unknown>, courses: Course[]): AcademicItem {
  const meta = row.provider_metadata;
  const type = TYPES.find(t => t === row.type);
  if (!isUuid(row.id) || !isUuid(row.course_id) || typeof row.title !== "string" || typeof row.description !== "string" || !type ||
    (row.progress !== "todo" && row.progress !== "done") || !Number.isSafeInteger(row.version) || Number(row.version) < 1 ||
    typeof row.stale !== "boolean" || !isObject(meta) || meta.mode !== "simulation") throw new Error("Saved simulated coursework could not be read.");
  const course = courses.find(c => c.id === row.course_id && c.provider === "simulated_lms");
  if (!course) throw new Error("The saved simulated course is unavailable.");
  const link = typeof meta.webUrl === "string" && /^https?:\/\//.test(meta.webUrl) ? meta.webUrl : undefined;
  const material = type === "resource" && isUuid(meta.materialId)
    ? { materialId: meta.materialId, assignmentId: isUuid(meta.assignmentId) ? meta.assignmentId : null,
        category: typeof meta.category === "string" ? meta.category : "file", fileName: typeof meta.fileName === "string" ? meta.fileName : null,
        version: Number.isSafeInteger(meta.version) ? Number(meta.version) : 1 }
    : undefined;
  const simulated = type === "assignment" ? parseObservation(row.simulated) : undefined;
  return { id: row.id, courseId: course.id, courseName: course.name, courseCode: course.code, type, source: "simulated_lms", title: row.title,
    description: row.description, dueAt: date(row.due_at), createdAt: date(row.created_at, true)!, updatedAt: date(row.updated_at, true)!,
    personalProgress: row.progress, completedAt: date(row.completed_at), version: Number(row.version), isDemo: false,
    lastSyncedAt: date(row.synced_at), stale: row.stale, officialStatus: "unknown", simulated, providerLink: link, material,
    lastVerifiedAt: simulated?.verifiedAt ? new Date(simulated.verifiedAt) : undefined };
}
