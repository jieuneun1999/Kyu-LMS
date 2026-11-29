import "server-only";
import { createHash } from "node:crypto";
import { isUuid } from "@/features/personal-tasks/contract";

/** One lecture space per Google Classroom class, shared by its teacher and students, derived from Google's class ID. */
export function lectureScopeId(externalCourseId: string): string {
  const hex = createHash("sha256").update(`kyu:lecture-scope:google_classroom:${externalCourseId}`).digest("hex");
  // Shape as a version-4-style UUID so it fits the uuid column.
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-${((parseInt(hex[16], 16) & 3) | 8).toString(16)}${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

type Course = { id: string; name: string; external_course_id: string; classroom_role: string | null; stale: boolean };

function service() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return null;
  return { url, headers: { apikey: key, "Content-Type": "application/json", ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}) } };
}

async function rest(path: string, init: RequestInit & { search?: Record<string, string> } = {}) {
  const cfg = service();
  if (!cfg) return null;
  const url = new URL(`/rest/v1/${path}`, cfg.url);
  if (init.search) url.search = new URLSearchParams(init.search).toString();
  return fetch(url, { ...init, headers: { ...cfg.headers, ...(init.headers ?? {}) }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(8_000) }).catch(() => null);
}

/**
 * Gives a user lecture access that matches their synced Google Classroom role: the class's teacher becomes the
 * lecture instructor and its students become lecture students. Memberships for classes they no longer have are revoked.
 * Idempotent; runs after each successful Google sync.
 */
export async function provisionLectureAccess(userId: string) {
  if (!isUuid(userId)) return;
  const response = await rest("courses", { search: {
    user_id: `eq.${userId}`, provider: "eq.google_classroom", select: "id,name,external_course_id,classroom_role,stale",
  } });
  if (!response?.ok) return;
  const courses = (await response.json().catch(() => [])) as Course[];
  const live = courses.filter(course => !course.stale && course.external_course_id && (course.classroom_role === "teacher" || course.classroom_role === "student"));

  if (live.length) {
    await rest("lecture_scopes", {
      method: "POST", search: { on_conflict: "id" }, headers: { Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify(live.map(course => ({ id: lectureScopeId(course.external_course_id), label: course.name.slice(0, 200) || "Class" }))),
    });
    await rest("lecture_memberships", {
      method: "POST", search: { on_conflict: "scope_id,user_id" }, headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(live.map(course => ({
        scope_id: lectureScopeId(course.external_course_id), user_id: userId, course_id: course.id,
        role: course.classroom_role === "teacher" ? "instructor" : "student", granted_by: userId, revoked_at: null,
      }))),
    });
  }
  const gone = courses.filter(course => !live.includes(course)).map(course => course.id).filter(isUuid);
  if (gone.length) {
    await rest("lecture_memberships", {
      method: "PATCH", search: { user_id: `eq.${userId}`, course_id: `in.(${gone.join(",")})`, revoked_at: "is.null" },
      headers: { Prefer: "return=minimal" }, body: JSON.stringify({ revoked_at: new Date().toISOString() }),
    });
  }
}
