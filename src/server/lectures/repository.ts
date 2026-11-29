import "server-only";
import { cache } from "react";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database-client";
import { createClient } from "@/lib/supabase/server";
import { recordingPhase, UPLOAD_GRACE_MS, type BookmarkView, type LectureDetail, type LectureRecording, type LectureRecordingRow } from "@/features/lectures/domain";
import { isUuid } from "@/features/personal-tasks/contract";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { isHiddenCourse } from "@/server/workspace-catalogue";
import { lectureSttConfig } from "./stt-config";

export type LectureClient = Awaited<ReturnType<typeof createClient>>;
export const lectureFields = "id,instructor_id,title,starts_at,ends_at,meet_url,status,ai_shared";
export const recordingFields = "id,status,capture_source,created_at,started_at,attempt_started_at,capture_deadline,ended_at,attempts,audio_lost,failed_clips,legacy";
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

export type RecordingSelection = { recording?: string | null; segment?: number | null };

// Abandoned captures and clips past their processing lease converge only when someone looks; the sweep is idempotent.
const SWEEP_AFTER_MS = UPLOAD_GRACE_MS + 120_000;
function needsSweep(rows: LectureRecordingRow[], now: number) {
  return rows.some(row => row.status === "processing" ? now - Date.parse(row.ended_at ?? row.capture_deadline) > 120_000
    : row.status === "recording" && now - Date.parse(row.capture_deadline) > SWEEP_AFTER_MS);
}

async function lectureRecordings(client: LectureClient, lectureId: string) {
  const read = () => client.from("lecture_recordings").select(recordingFields).eq("lecture_id", lectureId)
    .order("created_at", { ascending: false }).limit(100);
  let { data, error } = await read();
  lectureDbError(error);
  if (needsSweep(data ?? [], Date.now())) {
    lectureDbError((await lectureService().rpc("kyu_lecture_sweep", { p_lecture: lectureId })).error);
    ({ data, error } = await read());
    lectureDbError(error);
  }
  return data ?? [];
}

export async function selectedRecording(client: LectureClient, lectureId: string, rows: LectureRecordingRow[], selection: RecordingSelection) {
  if (selection.recording) return rows.find(row => row.id === selection.recording) ?? null;
  if (selection.segment) {
    const { data, error } = await client.from("lecture_segments").select("recording_id")
      .eq("lecture_id", lectureId).eq("sequence", selection.segment).maybeSingle();
    lectureDbError(error);
    const match = data && rows.find(row => row.id === data.recording_id);
    if (match) return match;
  }
  return rows.find(row => row.status === "recording" || row.status === "processing") ?? rows[0] ?? null;
}

export async function lectureDetail(client: LectureClient, owner: string, courseId: string, lectureId: string, selection: RecordingSelection = {}): Promise<LectureDetail> {
  const access = await authorizedLecture(client, owner, courseId, lectureId);
  const rows = await lectureRecordings(client, lectureId);
  const chosen = await selectedRecording(client, lectureId, rows, selection);
  if (selection.recording && !chosen) throw lectureMissing();
  const [index, segments, note, bookmarks, summary] = await Promise.all([
    client.from("lecture_segments").select("recording_id,offset_ms,duration_ms").eq("lecture_id", lectureId).limit(400),
    chosen ? client.from("lecture_segments").select(segmentFields).eq("lecture_id", lectureId).eq("recording_id", chosen.id).order("sequence").limit(360)
      : Promise.resolve({ data: [], error: null }),
    client.from("lecture_notes").select("body,updated_at").eq("lecture_id", lectureId).eq("user_id", owner).maybeSingle(),
    client.from("lecture_bookmarks").select("id,note_text,segment_sequence").eq("lecture_id", lectureId).eq("user_id", owner).order("created_at").limit(200),
    chosen ? client.from("lecture_summaries").select("content,citations,model,generated_at,published_at,coverage").eq("recording_id", chosen.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  for (const result of [index, segments, note, bookmarks, summary]) lectureDbError(result.error);
  const totals = new Map<string, { segment_count: number; duration_ms: number }>();
  for (const part of index.data ?? []) {
    const total = totals.get(part.recording_id) ?? { segment_count: 0, duration_ms: 0 };
    total.segment_count += 1;
    total.duration_ms = Math.max(total.duration_ms, part.offset_ms + part.duration_ms);
    totals.set(part.recording_id, total);
  }
  const recordings: LectureRecording[] = rows.map(row => ({ ...row, ...(totals.get(row.id) ?? { segment_count: 0, duration_ms: 0 }) }));
  const recording = chosen && recordings.find(row => row.id === chosen.id) || null;

  const wanted = (bookmarks.data ?? []).flatMap(entry => entry.segment_sequence === null ? [] : [entry.segment_sequence]);
  const marked = wanted.length ? await client.from("lecture_segments").select("sequence,content,offset_ms,recording_id")
    .eq("lecture_id", lectureId).in("sequence", wanted) : { data: [], error: null };
  lectureDbError(marked.error);
  const bySequence = new Map((marked.data ?? []).map(part => [part.sequence, part]));
  const bookmarkViews: BookmarkView[] = (bookmarks.data ?? []).map(entry => {
    const part = entry.segment_sequence === null ? undefined : bySequence.get(entry.segment_sequence);
    return { ...entry, segment: part ? { content: part.content, offset_ms: part.offset_ms, recording_id: part.recording_id } : null };
  });

  const config = lectureSttConfig();
  let usage: LectureDetail["usage"] = null;
  if (access.canManage) {
    const used = await lectureService().from("lecture_transcription_usage").select("duration_ms").eq("lecture_id", lectureId).limit(400);
    lectureDbError(used.error);
    usage = { usedMs: (used.data ?? []).reduce((sum, row) => sum + row.duration_ms, 0), limitMs: config.seconds * 1000 };
  }
  const saved = summary.data;
  const phase = recording && recordingPhase(recording);
  const lectureAi = process.env.KYU_LECTURE_AI_ENABLED === "true" && process.env.KYU_AI_KNOWLEDGE_ENABLED === "true";
  const finished = (phase === "completed" || phase === "incomplete") && (segments.data?.length ?? 0) > 0;
  return {
    ...access,
    recordings,
    recording,
    captureLive: phase === "recording",
    sttEnabled: access.canManage && config.enabled,
    canStudy: lectureAi && access.lecture.ai_shared && finished,
    canSummarize: lectureAi && access.canManage && finished,
    limits: { seconds: config.seconds, clipSeconds: config.clipSeconds, clipBytes: config.clipBytes },
    usage,
    segments: segments.data ?? [], note: note.data, bookmarks: bookmarkViews,
    // RLS already hides drafts from students; the check below keeps a draft out of any non-instructor response regardless.
    summary: saved?.content && saved.model && saved.generated_at && saved.citations && (saved.published_at || access.canManage)
      ? { content: saved.content, model: saved.model, generated_at: saved.generated_at, citations: saved.citations,
        published: Boolean(saved.published_at), coverage: saved.coverage === "sampled" ? "sampled" : "full" } : null,
  };
}
