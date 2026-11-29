import { isObject, isUuid } from "@/features/personal-tasks/contract";
import type {
  AcademicItem,
  ClassroomAttachment,
  ClassroomAttachmentKind,
  GoogleWorkType,
  OfficialSubmissionState,
  SubmissionReceipt,
} from "./types";
import type { Course } from "@/features/courses/types";
import { GOOGLE_SUBMISSION_STATES } from "@/features/submissions/google-pilot";
import { parseObservation } from "@/features/simulated-lms/contract";

const GOOGLE_ITEM_TYPES = ["assignment", "activity", "resource", "announcement"] as const;
const GOOGLE_WORK_TYPES: readonly GoogleWorkType[] = ["ASSIGNMENT", "SHORT_ANSWER_QUESTION", "MULTIPLE_CHOICE_QUESTION"];
const ATTACHMENT_KINDS: readonly ClassroomAttachmentKind[] = ["drive_file", "youtube", "link", "form", "unknown"];

function date(value: unknown, required = false): Date | undefined {
  if ((value === null || value === undefined) && !required) return undefined;
  if (typeof value !== "string" || !Number.isFinite(Date.parse(value))) throw new Error("Saved academic timestamps could not be read.");
  return new Date(value);
}

function classroomLink(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== "string") throw new Error("Invalid source link.");
  const url = new URL(value);
  if (url.origin !== "https://classroom.google.com" || url.username || url.password) throw new Error("Invalid source link.");
  return url.href;
}

function safeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 4096) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

function parseAttachments(raw: unknown): ClassroomAttachment[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, 20).flatMap<ClassroomAttachment>(entry => {
    if (!isObject(entry) || typeof entry.title !== "string") return [];
    const kind = ATTACHMENT_KINDS.find(k => k === entry.kind) ?? "unknown";
    const url = entry.url === null || entry.url === undefined ? null : safeHttpsUrl(entry.url);
    const thumb = typeof entry.thumbnailUrl === "string" ? safeHttpsUrl(entry.thumbnailUrl) : null;
    return [{
      kind,
      ...(typeof entry.externalId === "string" && entry.externalId ? { externalId: entry.externalId } : {}),
      title: entry.title.slice(0, 300),
      url,
      ...(typeof entry.mimeType === "string" && entry.mimeType ? { mimeType: entry.mimeType } : {}),
      ...(thumb ? { thumbnailUrl: thumb } : {}),
    }];
  });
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
    let alternateLink: string | null | undefined;
    if (receipt.alternate_link !== undefined) {
      alternateLink = receipt.alternate_link === null ? null : (classroomLink(receipt.alternate_link) ?? null);
    }
    return [receipt.item_id, {
      state,
      verifiedAt: date(receipt.last_verified_at, true)!,
      submissionId: typeof receipt.provider_submission_id === "string" ? receipt.provider_submission_id : undefined,
      submittedAt: date(receipt.submitted_at),
      late: typeof receipt.late === "boolean" ? receipt.late : undefined,
      assignedGrade: typeof receipt.assigned_grade === "number" && Number.isFinite(receipt.assigned_grade) ? receipt.assigned_grade : undefined,
      draftGrade: typeof receipt.draft_grade === "number" && Number.isFinite(receipt.draft_grade) ? receipt.draft_grade : undefined,
      alternateLink,
    }] as const;
  }));
  return input.map(row => {
    if (isObject(row) && row.provider === "simulated_lms") return simulatedItem(row, courses);
    if (!isObject(row) || !isUuid(row.id) || !isUuid(row.course_id) || typeof row.title !== "string" || typeof row.description !== "string" ||
      (row.progress !== "todo" && row.progress !== "done") || !Number.isSafeInteger(row.version) || Number(row.version) < 1 || typeof row.stale !== "boolean" || !isObject(row.provider_metadata)) throw new Error("Saved coursework could not be read.");
    const itemType = row.type === undefined || row.type === null
      ? "assignment"
      : GOOGLE_ITEM_TYPES.find(t => t === row.type);
    if (!itemType) throw new Error("Saved coursework could not be read.");
    const course = courses.find(c => c.id === row.course_id && c.provider === "google_classroom");
    if (!course) throw new Error("The saved coursework course is unavailable.");
    const sourceUrl = classroomLink(row.source_url);
    const meta = row.provider_metadata;
    const rawSubtype = typeof row.subtype === "string" ? row.subtype : typeof meta.workType === "string" ? meta.workType : undefined;
    const workType = GOOGLE_WORK_TYPES.find(w => w === rawSubtype);
    const rawPoints = row.max_points ?? meta.maxPoints;
    const maxPoints = typeof rawPoints === "number" && Number.isFinite(rawPoints) && rawPoints >= 0 ? rawPoints : undefined;
    const topicId = isUuid(row.topic_id) ? row.topic_id : undefined;
    const topicName = typeof row.topic_name === "string" && row.topic_name.trim() ? row.topic_name : undefined;
    const authorName = typeof meta.authorName === "string" && meta.authorName.trim() ? meta.authorName : undefined;
    const rawAttachments = Array.isArray(row.attachments) ? row.attachments : Array.isArray(meta.attachments) ? meta.attachments : undefined;
    const attachments = rawAttachments ? parseAttachments(rawAttachments) : undefined;
    const syncedAt = date(row.synced_at);

    const isWork = itemType === "assignment" || itemType === "activity";
    if (!isWork) {
      return {
        id: row.id,
        courseId: course.id,
        courseName: course.name,
        courseCode: course.code,
        type: itemType,
        source: "google_classroom",
        title: row.title,
        description: row.description,
        dueAt: date(row.due_at),
        sourceUrl,
        createdAt: date(row.created_at, true)!,
        updatedAt: date(row.updated_at, true)!,
        personalProgress: row.progress,
        completedAt: date(row.completed_at),
        version: Number(row.version),
        isDemo: false,
        lastSyncedAt: syncedAt,
        stale: row.stale,
        officialStatus: "unknown",
        ...(topicId ? { topicId } : {}),
        ...(topicName ? { topicName } : {}),
        ...(authorName ? { authorName } : {}),
        ...(attachments && (attachments.length > 0 || Array.isArray(row.attachments)) ? { attachments } : {}),
      };
    }

    const submission = meta.submission;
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
    const receiptWins = Boolean(receipt && (!syncedState || !(syncedChange > receipt.verifiedAt.getTime())));
    const syncedSubmissionId = isObject(submission) && typeof submission.id === "string" ? submission.id : undefined;
    const syncedLate = isObject(submission) && typeof submission.late === "boolean" ? submission.late : undefined;
    const syncedAssignedGrade = isObject(submission) && typeof submission.assignedGrade === "number" && Number.isFinite(submission.assignedGrade)
      ? submission.assignedGrade : undefined;
    const syncedDraftGrade = isObject(submission) && typeof submission.draftGrade === "number" && Number.isFinite(submission.draftGrade)
      ? submission.draftGrade : undefined;
    const syncedAltLink = isObject(submission) && typeof submission.alternateLink === "string"
      ? (classroomLink(submission.alternateLink) ?? null) : undefined;

    const observation = receiptWins && receipt
      ? {
          state: receipt.state,
          verifiedAt: receipt.verifiedAt,
          submittedAt: receipt.submittedAt ?? (matchingHistory ? syncedSubmittedAt : undefined),
          submissionId: receipt.submissionId,
          late: receipt.late ?? syncedLate,
          assignedGrade: receipt.assignedGrade ?? syncedAssignedGrade,
          draftGrade: receipt.draftGrade ?? syncedDraftGrade,
          alternateLink: receipt.alternateLink !== undefined ? receipt.alternateLink : syncedAltLink,
        }
      : {
          state: syncedState,
          verifiedAt: syncedState ? syncedAt : undefined,
          submittedAt: syncedSubmittedAt,
          submissionId: syncedSubmissionId,
          late: syncedLate,
          assignedGrade: syncedAssignedGrade,
          draftGrade: syncedDraftGrade,
          alternateLink: syncedAltLink,
        };

    const status = officialStatus(observation.state);
    const submissionReceipt: SubmissionReceipt | undefined = observation.state && observation.verifiedAt
      ? {
          ...(observation.submissionId ? { submissionId: observation.submissionId } : {}),
          googleState: observation.state,
          officialStatus: status,
          ...(observation.late !== undefined ? { late: observation.late } : {}),
          ...(observation.submittedAt ? { submittedAt: observation.submittedAt } : {}),
          observedAt: observation.verifiedAt,
          ...(observation.assignedGrade !== undefined ? { assignedGrade: observation.assignedGrade } : {}),
          ...(observation.draftGrade !== undefined ? { draftGrade: observation.draftGrade } : {}),
          ...(observation.alternateLink !== undefined ? { alternateLink: observation.alternateLink } : {}),
        }
      : undefined;

    return {
      id: row.id,
      courseId: course.id,
      courseName: course.name,
      courseCode: course.code,
      type: itemType,
      source: "google_classroom",
      title: row.title,
      description: row.description,
      dueAt: date(row.due_at),
      sourceUrl,
      createdAt: date(row.created_at, true)!,
      updatedAt: date(row.updated_at, true)!,
      personalProgress: row.progress,
      completedAt: date(row.completed_at),
      version: Number(row.version),
      isDemo: false,
      lastSyncedAt: syncedAt,
      stale: row.stale,
      officialStatus: status,
      googleSubmissionState: observation.state,
      providerCompletion: googleCompletion(observation.state, observation.submittedAt),
      submittedAt: observation.submittedAt,
      lastVerifiedAt: observation.verifiedAt,
      ...(workType ? { workType } : {}),
      ...(rawSubtype ? { subtype: rawSubtype } : {}),
      ...(topicId ? { topicId } : {}),
      ...(topicName ? { topicName } : {}),
      ...(maxPoints !== undefined ? { maxPoints } : {}),
      ...(attachments && (attachments.length > 0 || Array.isArray(row.attachments)) ? { attachments } : {}),
      ...(submissionReceipt ? { submissionReceipt } : {}),
    };
  });
}

const TYPES = ["assignment", "resource", "announcement"] as const;

/** Simulated Microsoft Teams rows: the course must be a simulated_lms course; official status stays unknown. */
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
    lastSyncedAt: date(row.synced_at), stale: row.stale, officialStatus: "unknown", simulated,
    providerLink: link, material,
    lastVerifiedAt: simulated?.verifiedAt ? new Date(simulated.verifiedAt) : undefined };
}
