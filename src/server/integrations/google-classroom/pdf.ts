import "server-only";
import { createHash } from "node:crypto";
import { isObject } from "@/features/personal-tasks/contract";
import { googleAttachments } from "./material-discovery";

const MAX_PDF_BYTES = 10 * 1024 * 1024;
const PDF_SOURCE = /^([A-Za-z0-9_-]{1,256}):material:([A-Za-z0-9_-]{1,256}):([A-Za-z0-9_-]{1,256})$/;
export const CLASSROOM_PDF_SCOPES = [
  "https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly",
  "https://www.googleapis.com/auth/drive.readonly",
] as const;

export function parseClassroomPdf(value: unknown) {
  const match = typeof value === "string" ? PDF_SOURCE.exec(value) : null;
  return match ? { courseId: match[1], postId: match[2], fileId: match[3] } : null;
}

type Source = NonNullable<ReturnType<typeof parseClassroomPdf>>;

export class ClassroomPdfReader {
  private readonly token: string;
  private readonly fetcher: typeof fetch;

  constructor(token: string, fetcher: typeof fetch = fetch) {
    this.token = token;
    this.fetcher = fetcher;
  }

  private async get(url: URL, signal?: AbortSignal) {
    const timeout = AbortSignal.timeout(12_000);
    const response = await this.fetcher(url, {
      headers: { Authorization: `Bearer ${this.token}` }, redirect: "error", cache: "no-store",
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    if ([401, 403, 404].includes(response.status)) throw new Error("ACCESS_REQUIRED");
    if (!response.ok) throw new Error("SOURCE_UNAVAILABLE");
    return response;
  }

  private driveUrl(source: Source) {
    const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(source.fileId)}`);
    url.searchParams.set("supportsAllDrives", "true");
    return url;
  }

  async approvedHash(source: Source, signal?: AbortSignal) {
    const url = this.driveUrl(source);
    url.searchParams.set("fields", "id,mimeType,trashed,size,sha256Checksum,capabilities(canDownload)");
    const value: unknown = await (await this.get(url, signal)).json();
    if (!isObject(value) || value.id !== source.fileId || value.mimeType !== "application/pdf" || value.trashed !== false ||
      !isObject(value.capabilities) || value.capabilities.canDownload !== true || typeof value.size !== "string" ||
      !/^\d{1,8}$/.test(value.size) || Number(value.size) < 5 || Number(value.size) > MAX_PDF_BYTES ||
      typeof value.sha256Checksum !== "string" || !/^[a-f0-9]{64}$/.test(value.sha256Checksum)) throw new Error("ACCESS_REQUIRED");
    return value.sha256Checksum;
  }

  async checkAccess(source: Source, hash: string, signal?: AbortSignal) {
    const course = new URL(`https://classroom.googleapis.com/v1/courses/${encodeURIComponent(source.courseId)}`);
    const post = new URL(`${course.href}/courseWorkMaterials/${encodeURIComponent(source.postId)}`);
    const [currentCourse, currentPost]: unknown[] = await Promise.all([course, post].map(async url => (await this.get(url, signal)).json()));
    if (!isObject(currentCourse) || currentCourse.id !== source.courseId || currentCourse.courseState !== "ACTIVE" ||
      !googleAttachments(currentPost, source.courseId, "material").some(material =>
        material.state === "permission_required" && material.key === `material:${source.postId}:${source.fileId}`)) throw new Error("ACCESS_REQUIRED");
    if (await this.approvedHash(source, signal) !== hash) throw new Error("SOURCE_CHANGED");
  }

  async download(source: Source, hash: string, signal?: AbortSignal) {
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
