import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, join, resolve, sep } from "node:path";
import { ACCEPTED_MIME, MAX_UPLOAD_BYTES, backend, dataDir } from "./config.ts";
import { sha256 } from "./crypto.ts";
import { storageToken } from "./storage-auth.ts";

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

type Bucket = "submissions" | "materials";

function objectPath(storagePath: string) {
  if (!/^(submissions|materials)\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(storagePath)) {
    throw new Error("Invalid CourseBridge storage object path");
  }
  return storagePath;
}

async function storageRequest(method: "GET" | "POST" | "DELETE", path: string, bytes?: Uint8Array) {
  const raw = process.env.COURSEBRIDGE_SUPABASE_URL;
  const key = process.env.COURSEBRIDGE_SUPABASE_PUBLISHABLE_KEY;
  if (!raw || !key) throw new Error("CourseBridge private Storage configuration is missing");
  const origin = new URL(raw);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) && process.env.NODE_ENV !== "production";
  if (origin.origin !== raw || (origin.protocol !== "https:" && !(local && origin.protocol === "http:"))) {
    throw new Error("CourseBridge Storage requires an HTTPS origin");
  }
  const object = objectPath(path);
  const token = await storageToken();
  const endpoint = method === "GET" ? "/storage/v1/object/authenticated/" : "/storage/v1/object/";
  const response = await fetch(new URL(endpoint + "coursebridge-" + object, origin), {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token}`,
      ...(bytes ? { "Content-Type": "application/octet-stream", "x-upsert": "false" } : {}) },
    body: bytes ? new Uint8Array(bytes) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok && !(method === "DELETE" && response.status === 404)) throw new Error(`CourseBridge private Storage ${method} failed (${response.status})`);
  return response;
}

export async function putPrivate(bucket: Bucket, bytes: Uint8Array): Promise<string> {
  const storagePath = `${bucket}/${randomUUID()}`;
  if (backend() === "supabase") {
    await storageRequest("POST", storagePath, bytes);
    return storagePath;
  }
  const full = safePath(storagePath);
  await mkdir(dirname(full), { recursive: true });
  await writeFile(full, bytes, { flag: "wx" });
  return storagePath;
}

export async function readPrivate(storagePath: string, expectedHash: string | null): Promise<Uint8Array> {
  const bytes = backend() === "supabase"
    ? new Uint8Array(await (await storageRequest("GET", storagePath)).arrayBuffer())
    : new Uint8Array(await readFile(safePath(storagePath)));
  if (expectedHash && sha256(bytes) !== expectedHash) throw new Error("CourseBridge file integrity check failed");
  return bytes;
}

export async function removePrivate(storagePath: string): Promise<void> {
  if (backend() === "supabase") {
    await storageRequest("DELETE", storagePath);
    return;
  }
  await rm(safePath(storagePath), { force: true });
}
