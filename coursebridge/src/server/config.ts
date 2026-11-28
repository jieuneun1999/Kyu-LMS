import "server-only";
import { isAbsolute, join } from "node:path";
import { existsSync } from "node:fs";

export const PROVIDER = {
  id: "coursebridge",
  mode: "simulation",
  style: "teams_style",
  label: "CourseBridge — Teams-style Simulated LMS",
} as const;

export const SCOPES = ["coursework.read", "materials.read", "submissions.write", "enrollments.write"] as const;
export type Scope = (typeof SCOPES)[number];

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const ACCEPTED_MIME = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
} as const;

export function publicUrl(): string {
  const raw = process.env.COURSEBRIDGE_PUBLIC_URL ?? "http://127.0.0.1:3555";
  const url = new URL(raw);
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("COURSEBRIDGE_PUBLIC_URL must be http(s)");
  return url.origin;
}

export function dataDir(): string {
  const raw = process.env.COURSEBRIDGE_DATA_DIR ?? ".data";
  return isAbsolute(raw) ? raw : join(process.cwd(), raw);
}

export function backend(): "pglite" | "supabase" {
  const selected = process.env.COURSEBRIDGE_BACKEND ?? "pglite";
  if (selected !== "pglite" && selected !== "supabase") throw new Error("Invalid CourseBridge backend");
  if (selected === "pglite" && existsSync(join(dataDir(), "migration-to-shared-supabase.lock"))) {
    throw new Error("CourseBridge local data is paused for its verified Supabase migration");
  }
  if (selected === "pglite" && process.env.NODE_ENV === "production") {
    throw new Error("CourseBridge production requires the Supabase backend");
  }
  return selected;
}

export function faultsEnabled(): boolean {
  return process.env.COURSEBRIDGE_FAULTS === "1" && process.env.NODE_ENV !== "production";
}
