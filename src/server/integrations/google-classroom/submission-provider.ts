import { createHash, randomUUID } from "node:crypto";
import {
  GOOGLE_FILE_LIMIT, GOOGLE_SUBMISSION_STATES, STUDENT_WRITE_SCOPES,
  type GoogleCapability, type GoogleSubmissionState,
} from "@/features/submissions/google-pilot";
import { googleDueAt, GoogleReadError, submissionTurnInTime } from "./read";

export class ProviderError extends Error {
  readonly status: number;
  constructor(status: number) {
    super("Google could not confirm the operation.");
    this.status = status;
  }
}

export function providerRecord(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new ProviderError(502);
  return value as Record<string, unknown>;
}

export function providerId(value: unknown) {
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,256}$/.test(value)) throw new ProviderError(502);
  return value;
}

export class GoogleSubmissionProvider {
  readonly accessToken: string;
  readonly transport: typeof fetch;
  constructor(accessToken: string, transport: typeof fetch = fetch) {
    this.accessToken = accessToken;
    this.transport = transport;
  }

  private async response(service: "classroom" | "drive" | "upload" | "identity", path: string, init: RequestInit = {}) {
    const base = {
      classroom: "https://classroom.googleapis.com/v1/",
      drive: "https://www.googleapis.com/drive/v3/",
      upload: "https://www.googleapis.com/upload/drive/v3/",
      identity: "https://openidconnect.googleapis.com/v1/",
    }[service];
    let response;
    try {
      response = await this.transport(base + path, {
        ...init, headers: { ...init.headers, Authorization: `Bearer ${this.accessToken}` },
        cache: "no-store", redirect: "error", signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new ProviderError(503);
    }
    if (!response.ok) throw new ProviderError(response.status);
    return response;
  }

  async request(service: Parameters<GoogleSubmissionProvider["response"]>[0], path: string, init?: RequestInit) {
    const response = await this.response(service, path, init);
    try {
      return providerRecord(await response.json());
    } catch {
      throw new ProviderError(502);
    }
  }

  post(path: string, body: unknown) {
    return this.request("classroom", path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  }

  async driveFile(id: string, expected: { name: string; mime: string; hash: string; size: number }) {
    let file;
    try {
      file = await this.request("drive", `files/${providerId(id)}?fields=id,name,mimeType,size,sha256Checksum,ownedByMe,trashed`);
    } catch (error) {
      if (error instanceof ProviderError && error.status === 404) return false;
      throw error;
    }
    if (file.id !== id || file.name !== expected.name || file.mimeType !== expected.mime ||
      String(file.size) !== String(expected.size) ||
      file.ownedByMe !== true || file.trashed !== false) throw new ProviderError(422);
    const checksum = file.sha256Checksum ?? await this.driveChecksum(id, expected.size);
    if (checksum !== expected.hash) throw new ProviderError(422);
    return true;
  }

  private async driveChecksum(id: string, expectedSize: number) {
    const response = await this.response("drive", `files/${providerId(id)}?alt=media`);
    const reader = response.body?.getReader();
    if (!reader) throw new ProviderError(502);
    const hash = createHash("sha256");
    let size = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > expectedSize || size > GOOGLE_FILE_LIMIT) {
          void reader.cancel().catch(() => {});
          throw new ProviderError(422);
        }
        hash.update(value);
      }
    } finally {
      reader.releaseLock();
    }
    if (size !== expectedSize) throw new ProviderError(422);
    return hash.digest("hex");
  }

  async allocateDriveId() {
    const result = await this.request("drive", "files/generateIds?count=1&space=drive");
    if (!Array.isArray(result.ids) || result.ids.length !== 1) throw new ProviderError(502);
    return providerId(result.ids[0]);
  }

  async uploadDriveFile(id: string, file: { name: string; mime: string; bytes: Buffer }) {
    const boundary = randomUUID();
    const meta = JSON.stringify({ id: providerId(id), name: file.name, mimeType: file.mime });
    const bytes = Buffer.concat([
      Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${file.mime}\r\n\r\n`),
      file.bytes, Buffer.from(`\r\n--${boundary}--\r\n`),
    ]);
    await this.request("upload", "files?uploadType=multipart&fields=id", {
      method: "POST", headers: { "Content-Type": `multipart/related; boundary=${boundary}` }, body: new Uint8Array(bytes),
    });
  }
}

export function courseworkPath(courseId: string, workId: string) {
  return `courses/${providerId(courseId)}/courseWork/${providerId(workId)}`;
}

export type VerifiedSubmission = {
  id: string; userId: string; state: GoogleSubmissionState; associated: boolean;
  attachmentIds: string[]; attachmentCount: number; verifiedAt: string;
  submittedAt?: string;
  assignedGrade?: number;
};

export async function getStudentSubmission(provider: GoogleSubmissionProvider, workPath: string,
  binding: { courseId: string; workId: string; id: string; userId: string },
): Promise<VerifiedSubmission> {
  const verifiedAt = new Date().toISOString();
  const data = await provider.request("classroom", `${workPath}/studentSubmissions/${providerId(binding.id)}`);
  const state = GOOGLE_SUBMISSION_STATES.find(s => s === data.state);
  if (!state || data.id !== binding.id || data.userId !== binding.userId || data.courseId !== binding.courseId ||
    data.courseWorkId !== binding.workId) throw new ProviderError(502);
  const assignment = data.assignmentSubmission === undefined ? {} : providerRecord(data.assignmentSubmission);
  const attachments = assignment.attachments ?? [];
  if (!Array.isArray(attachments) || attachments.length > 20) throw new ProviderError(502);
  const attachmentIds = attachments.flatMap(value => {
    const attachment = providerRecord(value);
    return attachment.driveFile === undefined ? [] : [providerId(providerRecord(attachment.driveFile).id)];
  });
  const submittedAt = state === "TURNED_IN" || state === "RETURNED" ? submissionTurnInTime(data.submissionHistory) : null;
  return { id: binding.id, userId: binding.userId, state, associated: data.associatedWithDeveloper === true,
    attachmentIds, attachmentCount: attachments.length, verifiedAt,
    ...(submittedAt ? { submittedAt } : {}),
    ...(state === "RETURNED" && typeof data.assignedGrade === "number" && Number.isFinite(data.assignedGrade)
      ? { assignedGrade: data.assignedGrade } : {}),
  };
}

export type SubmissionInspection = { capability: GoogleCapability; submission: VerifiedSubmission | null };

export async function writeAndReadStudentSubmission(provider: GoogleSubmissionProvider, target: { courseId: string; workId: string },
  before: VerifiedSubmission, action: "attach" | "turn_in", fileId: string,
): Promise<{ denied: boolean; actual: VerifiedSubmission | null }> {
  const workPath = courseworkPath(target.courseId, target.workId);
  const path = `${workPath}/studentSubmissions/${providerId(before.id)}`;
  let denied = false;
  try {
    if (action === "attach") {
      await provider.post(`${path}:modifyAttachments`, { addAttachments: [{ driveFile: { id: providerId(fileId) } }] });
    } else {
      await provider.request("classroom", `${path}:turnIn`, { method: "POST" });
    }
  } catch (error) {
    denied = error instanceof ProviderError && [400, 401, 403, 404].includes(error.status);
  }
  try {
    return { denied, actual: await getStudentSubmission(provider, workPath, { ...target, id: before.id, userId: before.userId }) };
  } catch {
    return { denied, actual: null };
  }
}

export async function inspectStudentSubmission(provider: GoogleSubmissionProvider, target: {
  courseId: string; workId: string; sub: string; scopes: readonly string[];
}): Promise<SubmissionInspection> {
  const workPath = courseworkPath(target.courseId, target.workId);
  try {
    const identity = await provider.request("identity", "userinfo");
    if (identity.sub !== target.sub) return { capability: "wrong_account", submission: null };
    const [course, work, submissions] = await Promise.all([
      provider.request("classroom", `courses/${target.courseId}`),
      provider.request("classroom", workPath),
      provider.request("classroom", `${workPath}/studentSubmissions?userId=me&pageSize=2`),
    ]);
    if (course.id !== target.courseId || work.courseId !== target.courseId || work.id !== target.workId) throw new ProviderError(502);
    const own = submissions.studentSubmissions ?? [];
    if (!Array.isArray(own) || own.length > 1 || submissions.nextPageToken) throw new ProviderError(502);
    if (!own.length) return { capability: "closed_or_not_modifiable", submission: null };
    const candidate = providerRecord(own[0]);
    // The list is filtered by Google's "me". Require the independent GET to agree with its owner and IDs.
    const submission = await getStudentSubmission(provider, workPath, {
      ...target, id: providerId(candidate.id), userId: providerId(candidate.userId),
    });
    const dueAt = googleDueAt(work.dueDate, work.dueTime);
    let capability: GoogleCapability = "eligible";
    if (submission.state === "TURNED_IN") capability = "already_submitted";
    else if (work.workType !== "ASSIGNMENT") capability = "unsupported_work_type";
    else if (work.associatedWithDeveloper !== true || !submission.associated) capability = "not_developer_associated";
    else if (course.courseState !== "ACTIVE" || work.state !== "PUBLISHED" || submission.state === "RETURNED" ||
      (dueAt && Date.parse(dueAt) <= Date.now())) capability = "closed_or_not_modifiable";
    else if (!STUDENT_WRITE_SCOPES.every(scope => target.scopes.includes(scope))) capability = "insufficient_scopes";
    return { capability, submission };
  } catch (error) {
    if (!(error instanceof ProviderError || error instanceof GoogleReadError)) throw error;
    const status = error instanceof ProviderError ? error.status : 502;
    return { capability: status === 401 ? "reconnect_required" : [403, 404].includes(status)
      ? "closed_or_not_modifiable" : "provider_unavailable", submission: null };
  }
}
