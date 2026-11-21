import "server-only";
import { cache } from "react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database-client";
import { createClient } from "@/lib/supabase/server";
import type { LectureDetail } from "@/features/lectures/domain";
import { isUuid } from "@/features/personal-tasks/contract";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { isHiddenCourse } from "@/server/workspace-catalogue";
import { lectureSttConfig } from "./stt-config";

export type LectureClient = Awaited<ReturnType<typeof createClient>>;
export const lectureFields = "id,instructor_id,title,starts_at,ends_at,meet_url,status,ai_shared,incomplete,capture_started_at,capture_deadline,capture_ended_at,capture_source";
export const segmentFields = "sequence,offset_ms,duration_ms,content,source,model";

export const instructorCourses = cache(async (owner: string, requireRead = false) => {
  const client = await createClient();
  const memberships = await client.from("lecture_memberships").select("course_id")
    .eq("user_id", owner).eq("role", "instructor").is("revoked_at", null);
  if (requireRead) lectureDbError(memberships.error);
  if (memberships.error || !memberships.data?.length) return [];
  const courseIds = memberships.data.map(membership => membership.course_id).filter(id => !isHiddenCourse(owner, id));
  if (!courseIds.length) return [];
  const courses = await client.from("courses").select("id,name,code,provider,connected_account_id,external_course_id")
    .eq("user_id", owner).in("id", courseIds).order("name");
  if (requireRead) lectureDbError(courses.error);
  return courses.error ? [] : courses.data ?? [];
});

export function lectureMissing() {
  return new AcademicError("NOT_FOUND", "This lecture is unavailable in your workspace.", 404);
}

export function lectureInput(message: string) {
  return new AcademicError("INVALID_INPUT", message, 400);
}

export function lectureConflict(message: string) {
  return new AcademicError("CONFLICT", message, 409);
}

export function lectureDbError(error: { code: string } | null) {
  if (!error) return;
  if (error.code === "L0404") throw lectureMissing();
  if (error.code === "L0409" || error.code === "23505") throw lectureConflict("This lecture changed or another request is in progress. Refresh to continue.");
  throw new AcademicError("LECTURE_UNAVAILABLE", "Lecture services are unavailable. Try again shortly.");
}

export function lectureService() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new AcademicError("LECTURE_UNAVAILABLE", "Lecture publishing is unavailable.");
  return createSupabaseClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: { fetch: (input, init) => fetch(input, { ...init, redirect: "error", cache: "no-store", signal: AbortSignal.timeout(8000) }) },
  });
}

export async function lectureMembership(client: LectureClient, owner: string, courseId: string) {
  if (!isUuid(courseId) || isHiddenCourse(owner, courseId)) throw lectureMissing();
  const { data, error } = await client.from("lecture_memberships").select("scope_id,role")
    .eq("user_id", owner).eq("course_id", courseId).maybeSingle();
  lectureDbError(error);
  return data;
}

export async function authorizedLecture(client: LectureClient, owner: string, courseId: string, lectureId: string) {
  if (!isUuid(lectureId)) throw lectureMissing();
  const member = await lectureMembership(client, owner, courseId);
  if (!member) throw lectureMissing();
  const { data: lecture, error } = await client.from("lecture_sessions").select(lectureFields)
    .eq("id", lectureId).eq("scope_id", member.scope_id).maybeSingle();
  lectureDbError(error);
  if (!lecture) throw lectureMissing();
  return { lecture, canManage: member.role === "instructor" && lecture.instructor_id === owner };
}

export async function lectureDetail(client: LectureClient, owner: string, courseId: string, lectureId: string): Promise<LectureDetail> {
  const access = await authorizedLecture(client, owner, courseId, lectureId);
  const [segments, note, bookmarks, summary] = await Promise.all([
    client.from("lecture_segments").select(segmentFields).eq("lecture_id", lectureId).order("sequence").limit(360),
    client.from("lecture_notes").select("body,updated_at").eq("lecture_id", lectureId).eq("user_id", owner).maybeSingle(),
    client.from("lecture_bookmarks").select("id,note_text,segment_sequence").eq("lecture_id", lectureId).eq("user_id", owner).order("created_at").limit(200),
    client.from("lecture_summaries").select("content,citations,model,generated_at").eq("lecture_id", lectureId).maybeSingle(),
  ]);
  for (const result of [segments, note, bookmarks, summary]) lectureDbError(result.error);
  const saved = summary.data;
  const config = lectureSttConfig();
  return {
    ...access,
    captureLive: Boolean(access.lecture.capture_started_at && !access.lecture.capture_ended_at && Date.parse(access.lecture.capture_deadline ?? '') > Date.now()),
    sttEnabled: access.canManage && config.enabled,
    canStudy: process.env.KYU_LECTURE_AI_ENABLED === "true" && process.env.KYU_AI_KNOWLEDGE_ENABLED === "true" && access.lecture.ai_shared && Boolean(access.lecture.capture_ended_at),
    limits: { seconds: config.seconds, clipSeconds: config.clipSeconds, clipBytes: config.clipBytes },
    segments: segments.data ?? [], note: note.data, bookmarks: bookmarks.data ?? [],
    summary: saved?.content && saved.model && saved.generated_at && saved.citations
      ? { content: saved.content, model: saved.model, generated_at: saved.generated_at, citations: saved.citations } : null,
  };
}
