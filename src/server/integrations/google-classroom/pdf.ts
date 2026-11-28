import "server-only";
import { createHash } from "node:crypto";
import { isObject } from "@/features/personal-tasks/contract";
import { classroomPdfPosts, googleAttachments, type ClassroomPdfPostKind } from "./material-discovery";

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const ID_SEGMENT = /^[A-Za-z0-9_-]{1,256}$/;
const PDF_SOURCE = /^([A-Za-z0-9_-]{1,256}):(material|assignment):([A-Za-z0-9_-]{1,256}):([A-Za-z0-9_-]{1,256})$/;
export { CLASSROOM_PDF_SCOPES } from "./scopes";

export type ClassroomPdfSource = { courseId: string; kind: ClassroomPdfPostKind; postId: string; fileId: string };

export function parseClassroomPdf(value: unknown): ClassroomPdfSource | null {
  const match = typeof value === "string" ? PDF_SOURCE.exec(value) : null;
  if (!match) return null;
  const [, courseId, kind, postId, fileId] = match;
  if (kind !== "material" && kind !== "assignment") return null;
  return { courseId, kind, postId, fileId };
}

/**
 * Resolves the requesting user's Classroom course/post/Drive coordinates first
 * (for reused canonical indexes across students/courses), falling back to
 * legacy `materialId` strings (`courseId:kind:postId:fileId`).
 */
export function buildClassroomPdfSource(entry: unknown): ClassroomPdfSource | null {
  if (typeof entry === "string") return parseClassroomPdf(entry);
  if (!isObject(entry)) return null;
  const courseId = typeof entry.externalCourse === "string" && ID_SEGMENT.test(entry.externalCourse) ? entry.externalCourse : null;
  const kind = entry.postKind === "material" || entry.postKind === "assignment" ? entry.postKind : null;
  const postId = typeof entry.postId === "string" && ID_SEGMENT.test(entry.postId) ? entry.postId : null;
  const fileId = typeof entry.driveFileId === "string" && ID_SEGMENT.test(entry.driveFileId) ? entry.driveFileId : null;
  if (courseId && kind && postId && fileId) return { courseId, kind, postId, fileId };
  return parseClassroomPdf(entry.materialId);
}

export class ClassroomPdfReader {
  private readonly token: string;
  private readonly fetcher: typeof fetch;

  constructor(token: string, fetcher: typeof fetch = fetch) {
    this.token = token;
    this.fetcher = fetcher;
  }

  private async get(url: URL, signal?: AbortSignal) {
    const timeout = AbortSignal.timeout(12_000);
    const combined = signal ? AbortSignal.any([timeout, signal]) : timeout;
    let response: Response;
    try {
      response = await this.fetcher(url, {
        headers: { Authorization: `Bearer ${this.token}` },
        redirect: "error",
        cache: "no-store",
        signal: combined,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new Error("SOURCE_UNAVAILABLE");
    }
    if ([401, 403, 404].includes(response.status)) throw new Error("ACCESS_REQUIRED");
    if (!response.ok) throw new Error("SOURCE_UNAVAILABLE");
    return response;
  }

  private driveUrl(source: ClassroomPdfSource) {
    const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(source.fileId)}`);
    url.searchParams.set("supportsAllDrives", "true");
    return url;
  }

  async approvedHash(source: ClassroomPdfSource, signal?: AbortSignal) {
    const url = this.driveUrl(source);
    url.searchParams.set("fields", "id,mimeType,trashed,size,sha256Checksum,capabilities(canDownload)");
    let value: unknown;
    try {
      value = await (await this.get(url, signal)).json();
    } catch (error) {
      if (error instanceof Error && ["ACCESS_REQUIRED", "SOURCE_UNAVAILABLE"].includes(error.message)) throw error;
      if (signal?.aborted) throw error;
      throw new Error("SOURCE_UNAVAILABLE");
    }
    if (!isObject(value)) throw new Error("SOURCE_UNAVAILABLE");
    if (value.id !== source.fileId || value.trashed !== false ||
      !isObject(value.capabilities) || value.capabilities.canDownload !== true) {
      throw new Error("ACCESS_REQUIRED");
    }
    if (value.mimeType !== "application/pdf" || typeof value.size !== "string" || !/^\d{1,12}$/.test(value.size)) {
      throw new Error("UNSUPPORTED");
    }
    const size = Number(value.size);
    if (!Number.isFinite(size) || size < 5 || size > MAX_PDF_BYTES) {
      throw new Error("UNSUPPORTED");
    }
    if (typeof value.sha256Checksum !== "string" || !/^[a-f0-9]{64}$/.test(value.sha256Checksum)) {
      throw new Error("UNSUPPORTED");
    }
    return value.sha256Checksum;
  }

  async checkAccess(source: ClassroomPdfSource, hash: string, signal?: AbortSignal) {
    const course = new URL(`https://classroom.googleapis.com/v1/courses/${encodeURIComponent(source.courseId)}`);
    const post = new URL(`${course.href}/${classroomPdfPosts[source.kind].endpoint}/${encodeURIComponent(source.postId)}`);
    const [currentCourse, currentPost]: unknown[] = await Promise.all([course, post].map(async url => (await this.get(url, signal)).json()));
    if (!isObject(currentCourse) || currentCourse.id !== source.courseId || currentCourse.courseState !== "ACTIVE" ||
      !googleAttachments(currentPost, source.courseId, source.kind).some(material =>
        material.state === "permission_required" && material.key === `${source.kind}:${source.postId}:${source.fileId}`)) {
      throw new Error("ACCESS_REQUIRED");
    }
    if (await this.approvedHash(source, signal) !== hash) throw new Error("SOURCE_CHANGED");
  }

  async download(source: ClassroomPdfSource, hash: string, signal?: AbortSignal) {
    await this.checkAccess(source, hash, signal);
    const url = this.driveUrl(source);
    url.searchParams.set("alt", "media");
    const response = await this.get(url, signal);
    if (!response.body || response.headers.get("content-type")?.split(";")[0] !== "application/pdf") throw new Error("SOURCE_UNAVAILABLE");
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let bytesRead = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      bytesRead += part.value.byteLength;
      if (bytesRead > MAX_PDF_BYTES) { await reader.cancel(); throw new Error("FILE_TOO_LARGE"); }
      chunks.push(part.value);
    }
    const bytes = Buffer.concat(chunks);
    if (bytes.subarray(0, 5).toString() !== "%PDF-" || createHash("sha256").update(bytes).digest("hex") !== hash) throw new Error("SOURCE_CHANGED");
    return bytes;
  }
}
