import "server-only";
import { isObject, isUuid } from "@/features/personal-tasks/contract";

const CLASSROOM_ID = /^[0-9]{1,32}$/;
const MAX_STUDENTS = 500;
const CHUNK = 100;
/** Saved when Google returned no name at sign-in. */
const NO_GOOGLE_NAME = "Google account";

async function rows(table: string, query: Record<string, string>): Promise<Record<string, unknown>[]> {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!base || !key) return [];
  const url = new URL(`/rest/v1/${table}`, base);
  url.search = new URLSearchParams(query).toString();
  const response = await fetch(url, {
    headers: { apikey: key, ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5_000),
  }).catch(() => null);
  const body: unknown = response?.ok ? await response.json().catch(() => null) : null;
  return Array.isArray(body) ? body.filter(isObject) : [];
}

/**
 * Names Kyu already has for students in one class, by Google user ID. Each comes from the student's own Google sign-in.
 * A student is included only if their latest sync shows them in this class and their Google ID is in `studentIds`.
 *
 * Only call this after Google has confirmed that the professor teaches the class, with IDs from that class's
 * submissions. It returns no names if anything fails, because the submission list must still load.
 */
export async function kyuStudentNames(courseId: string, studentIds: readonly string[]): Promise<Map<string, string>> {
  const names = new Map<string, string>();
  const wanted = new Set(studentIds.filter((id) => CLASSROOM_ID.test(id)).slice(0, MAX_STUDENTS));
  if (!CLASSROOM_ID.test(courseId) || !wanted.size) return names;

  const enrollments = await rows("courses", {
    provider: "eq.google_classroom", external_course_id: `eq.${courseId}`, classroom_role: "eq.student", stale: "is.false",
    select: "connected_account_id", limit: String(MAX_STUDENTS),
  });
  const accountIds = [...new Set(enrollments.map((row) => row.connected_account_id).filter(isUuid))];
  for (let start = 0; start < accountIds.length; start += CHUNK) {
    const accounts = await rows("connected_accounts", {
      id: `in.(${accountIds.slice(start, start + CHUNK).join(",")})`, provider: "eq.google_classroom",
      connection_status: "in.(connected,read_only)", select: "provider_user_id,display_name",
    });
    for (const account of accounts) {
      if (typeof account.provider_user_id !== "string" || !wanted.has(account.provider_user_id) || typeof account.display_name !== "string") continue;
      const name = account.display_name.trim();
      // Show a real name, never an email address or the placeholder.
      if (name && name !== NO_GOOGLE_NAME && !name.includes("@")) names.set(account.provider_user_id, name.slice(0, 300));
    }
  }
  return names;
}

/**
 * Adds names to submissions: Google's class list first, then names from Kyu for anyone still missing.
 * `names` is "shared" when nobody is missing, so the professor is asked for permission only when it would help.
 */
export async function nameSubmissions<T extends { studentId: string }>(
  rowsToName: T[],
  source: { google: Map<string, string> | null; canReadNames: boolean; kyu: (missing: string[]) => Promise<Map<string, string>> },
) {
  const missing = [...new Set(rowsToName.map((row) => row.studentId))].filter((id) => !source.google?.has(id));
  const kyu = missing.length ? await source.kyu(missing) : new Map<string, string>();
  const submissions = rowsToName.map((row) => ({ ...row, studentName: source.google?.get(row.studentId) ?? kyu.get(row.studentId) ?? null }));
  const everyoneNamed = rowsToName.length > 0 && submissions.every((row) => row.studentName);
  return {
    names: source.google || everyoneNamed ? "shared" as const : source.canReadNames ? "unavailable" as const : "permission" as const,
    submissions,
  };
}
