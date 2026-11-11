import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve, sep } from "node:path";
import { ACCEPTED_MIME, MAX_UPLOAD_BYTES, dataDir } from "./config.ts";
import { sha256 } from "./crypto.ts";

export type FileKind = keyof typeof ACCEPTED_MIME;
export type ValidatedFile = { kind: FileKind; fileName: string; mimeType: string; bytes: Uint8Array; sizeBytes: number; sha256: string };
export type FileProblem = { code: "VALIDATION_FAILED" | "FILE_TOO_LARGE" | "UNSUPPORTED_TYPE"; message: string };

const OOXML_MAIN: Record<"docx" | "pptx", string> = { docx: "word/document.xml", pptx: "ppt/presentation.xml" };

function contains(bytes: Uint8Array, text: string): boolean {
  return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).includes(Buffer.from(text, "latin1"));
}

function sniff(bytes: Uint8Array): FileKind | null {
  if (bytes.length >= 5 && Buffer.from(bytes.subarray(0, 5)).toString("latin1") === "%PDF-") return "pdf";
  const isZip = bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  if (!isZip || !contains(bytes, "[Content_Types].xml")) return null;
  if (contains(bytes, OOXML_MAIN.docx)) return "docx";
  if (contains(bytes, OOXML_MAIN.pptx)) return "pptx";
  return null;
}

/** Extension, declared MIME type and the file's own signature must all agree. */
export async function validateUpload(file: unknown, maxBytes = MAX_UPLOAD_BYTES): Promise<ValidatedFile | FileProblem> {
  if (!(file instanceof File)) return { code: "VALIDATION_FAILED", message: "A file is required." };
  if (file.size === 0) return { code: "VALIDATION_FAILED", message: "The file is empty." };
  if (file.size > maxBytes) return { code: "FILE_TOO_LARGE", message: `Files must be ${Math.round(maxBytes / 1048576)} MB or smaller.` };
  const name = file.name.normalize("NFC").replace(/[\\/\u0000-\u001f]/g, "_").slice(0, 200);
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (!(ext in ACCEPTED_MIME)) return { code: "UNSUPPORTED_TYPE", message: "Only PDF, DOCX and PPTX files are accepted." };
  const kind = ext as FileKind;
  if (file.type && file.type !== ACCEPTED_MIME[kind]) return { code: "UNSUPPORTED_TYPE", message: "The file type does not match its extension." };
  const bytes = new Uint8Array(await file.arrayBuffer());
  if (bytes.byteLength !== file.size) return { code: "VALIDATION_FAILED", message: "The upload was incomplete." };
  if (sniff(bytes) !== kind) return { code: "UNSUPPORTED_TYPE", message: "The file contents do not match a valid " + kind.toUpperCase() + "." };
  return { kind, fileName: name, mimeType: ACCEPTED_MIME[kind], bytes, sizeBytes: bytes.byteLength, sha256: sha256(bytes) };
}

export function isFileProblem(v: ValidatedFile | FileProblem): v is FileProblem {
  return "code" in v;
}

const root = () => join(dataDir(), "storage");

function safePath(storagePath: string): string {
  const base = resolve(root());
  const full = resolve(base, storagePath);
  if (!full.startsWith(base + sep)) throw new Error("storage path escapes the private root");
  return full;
}

export async function putPrivate(bucket: "submissions" | "materials", bytes: Uint8Array): Promise<string> {
  const storagePath = `${bucket}/${randomUUID()}`;
  const full = safePath(storagePath);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
  return storagePath;
}

export async function readPrivate(storagePath: string): Promise<Uint8Array> {
  return new Uint8Array(await readFile(safePath(storagePath)));
}

export async function removePrivate(storagePath: string): Promise<void> {
  await rm(safePath(storagePath), { force: true });
}
