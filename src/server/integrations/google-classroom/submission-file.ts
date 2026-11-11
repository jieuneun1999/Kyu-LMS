import { createHash } from "node:crypto";
import { GOOGLE_FILE_LIMIT } from "@/features/submissions/google-pilot";

const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const PDF = "application/pdf";

export class SubmissionFileError extends Error {
  readonly status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

function isDocx(bytes: Buffer) {
  if (bytes.length < 22 || bytes.readUInt32LE(0) !== 0x04034b50) return false;
  const end = bytes.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (end < 0 || end + 22 > bytes.length || end + 22 + bytes.readUInt16LE(end + 20) !== bytes.length) return false;
  const count = bytes.readUInt16LE(end + 10);
  const start = bytes.readUInt32LE(end + 16);
  if (bytes.readUInt32LE(end + 4) !== 0 || bytes.readUInt16LE(end + 8) !== count ||
    count > 1000 || start + bytes.readUInt32LE(end + 12) !== end) return false;
  const required = new Set(["[Content_Types].xml", "_rels/.rels", "word/document.xml"]);
  let cursor = start;
  let uncompressed = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > end || bytes.readUInt32LE(cursor) !== 0x02014b50) return false;
    const flags = bytes.readUInt16LE(cursor + 8);
    const compression = bytes.readUInt16LE(cursor + 10);
    const nameLength = bytes.readUInt16LE(cursor + 28);
    const local = bytes.readUInt32LE(cursor + 42);
    const next = cursor + 46 + nameLength + bytes.readUInt16LE(cursor + 30) + bytes.readUInt16LE(cursor + 32);
    uncompressed += bytes.readUInt32LE(cursor + 24);
    if ((flags & 1) || ![0, 8].includes(compression) || next > end || local + 30 > start ||
      bytes.readUInt32LE(local) !== 0x04034b50 || uncompressed > 24 * 1024 * 1024) return false;
    const name = bytes.subarray(cursor + 46, cursor + 46 + nameLength);
    const localNameLength = bytes.readUInt16LE(local + 26);
    const payloadStart = local + 30 + localNameLength + bytes.readUInt16LE(local + 28);
    if (payloadStart + bytes.readUInt32LE(cursor + 20) > start ||
      !name.equals(bytes.subarray(local + 30, local + 30 + localNameLength))) return false;
    const entry = name.toString("utf8");
    if (entry.split("/").includes("..") || entry.startsWith("/") || /[\\:\x00-\x1f]/.test(entry) ||
      /(^|\/)vbaProject\.bin$/i.test(entry)) return false;
    required.delete(entry);
    cursor = next;
  }
  return cursor === end && required.size === 0;
}

export function validateSubmissionFile(name: string, contentType: string, bytes: Buffer) {
  if (!name.trim() || name.length > 150 || /[\\/\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name)) {
    throw new SubmissionFileError("Choose a file with a valid name.");
  }
  if (bytes.length > GOOGLE_FILE_LIMIT) throw new SubmissionFileError("The file must be 2 MB or smaller.", 413);
  const mime = name.toLowerCase().endsWith(".docx") ? DOCX : name.toLowerCase().endsWith(".pdf") ? PDF : null;
  const valid = mime === DOCX ? isDocx(bytes) : mime === PDF &&
    /^%PDF-[12]\.\d/.test(bytes.subarray(0, 8).toString("ascii")) &&
    /%%EOF[\s\0]*$/.test(bytes.subarray(-1024).toString("latin1"));
  if (!mime || !valid || ![mime, "application/octet-stream"].includes(contentType)) {
    throw new SubmissionFileError("Choose a valid DOCX or PDF file.");
  }
  return { name, mime, bytes, size: bytes.length, hash: createHash("sha256").update(bytes).digest("hex") };
}

export async function readSubmissionFile(request: Request) {
  const declared = request.headers.get("content-length");
  if (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > GOOGLE_FILE_LIMIT)) {
    throw new SubmissionFileError("The file must be 2 MB or smaller.", 413);
  }
  let name: string;
  try { name = decodeURIComponent(request.headers.get("x-kyu-filename") ?? ""); }
  catch { throw new SubmissionFileError("Choose a file with a valid name."); }
  if (!request.body) throw new SubmissionFileError("Choose a DOCX or PDF file.");
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > GOOGLE_FILE_LIMIT) {
        void reader.cancel().catch(() => {});
        throw new SubmissionFileError("The file must be 2 MB or smaller.", 413);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  return validateSubmissionFile(name, request.headers.get("content-type") ?? "", Buffer.concat(chunks, size));
}
