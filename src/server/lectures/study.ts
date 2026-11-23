import "server-only";
import { randomUUID } from "node:crypto";
import { elapsedTime, type LectureSegment } from "@/features/lectures/domain";
import { isObject } from "@/features/personal-tasks/contract";
import { knowledge, knowledgeEnabled } from "@/server/ai/knowledge";
import { n8nAnswerClient } from "@/server/ai/n8n-answer";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import { authorizedLecture, lectureConflict, lectureDbError, lectureMissing, lectureService, segmentFields, type LectureClient } from "./repository";

export const lectureAiEnabled = () => process.env.KYU_LECTURE_AI_ENABLED === "true" && knowledgeEnabled();

type Scope = { owner: string; courseId: string; lectureId: string; recordingId?: string };

// AI context never spans recordings: one finished recording is resolved and only its segments are used.
async function approvedSegments(client: LectureClient, scope: Scope) {
  const { lecture } = await authorizedLecture(client, scope.owner, scope.courseId, scope.lectureId);
  const unavailable = () => lectureConflict("Lecture AI is available after a recording finishes and the instructor enables study access.");
  if (!lectureAiEnabled() || !lecture.ai_shared) throw unavailable();
  let query = client.from("lecture_recordings").select("id").eq("lecture_id", scope.lectureId).in("status", ["completed", "incomplete"]);
  query = scope.recordingId ? query.eq("id", scope.recordingId) : query.order("created_at", { ascending: false });
  const { data: recordings, error: recordingError } = await query.limit(1);
  lectureDbError(recordingError);
  const recordingId = recordings?.[0]?.id;
  if (!recordingId) throw unavailable();
  const { data, error } = await client.from("lecture_segments").select(segmentFields)
    .eq("lecture_id", scope.lectureId).eq("recording_id", recordingId).order("sequence").limit(360);
  lectureDbError(error);
  if (!data?.length) throw lectureMissing();
  return { recordingId, segments: data };
}

async function rate(owner: string, signal: AbortSignal) {
  const result = await knowledge("rate", owner, {}, signal);
  if (!isObject(result) || !result.allowed) {
    throw new AcademicError("RATE_LIMITED", "You’ve reached the study question limit. Try again in a few minutes.", 429);
  }
}

function passages(segments: LectureSegment[]) {
  return segments.map((segment, index) => ({ source: index + 1, text: segment.content }));
}

function citation(scope: Scope, segment: LectureSegment, source: number) {
  return {
    label: "[" + source + "] Lecture · " + elapsedTime(segment.offset_ms),
    href: "/courses/" + scope.courseId + "/lectures/" + scope.lectureId + "#segment-" + segment.sequence,
  };
}

export async function askLecture(client: LectureClient, scope: Scope, mode: "learn" | "practice", query: string, signal: AbortSignal, deadline: number) {
  const { segments } = await approvedSegments(client, scope);
  await rate(scope.owner, signal);
  const terms = Array.from(new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) ?? [])).slice(0, 24);
  const score = (segment: LectureSegment) => {
    const text = segment.content.toLowerCase();
    return terms.reduce((total, term) => total + Number(text.includes(term)), 0);
  };
  const selected = segments.map(segment => ({ segment, score: score(segment) }))
    .sort((a, b) => b.score - a.score || a.segment.sequence - b.segment.sequence)
    .slice(0, 5).map(item => item.segment);
  const answer = await n8nAnswerClient()({ mode, query, passages: passages(selected), budgetMs: deadline - Date.now() }, signal);
  await authorizedLecture(client, scope.owner, scope.courseId, scope.lectureId);
  return { content: answer.content, actions: answer.citations.map(n => citation(scope, selected[n - 1], n)), basis: "Approved Kyu lecture transcript" };
}

export async function createLectureSummary(client: LectureClient, scope: Scope & { recordingId: string }, signal: AbortSignal) {
  const { recordingId, segments } = await approvedSegments(client, scope);
  const service = lectureService();
  const claim = randomUUID();
  const previous = await service.from("lecture_summaries").select("generated_at").eq("recording_id", recordingId).maybeSingle();
  lectureDbError(previous.error);
  if (previous.data?.generated_at) return { saved: true };
  const stale = await service.from("lecture_summaries").delete().eq("recording_id", recordingId)
    .is("generated_at", null).lt("requested_at", new Date(Date.now() - 120000).toISOString());
  lectureDbError(stale.error);
  const reservation = await service.from("lecture_summaries").insert({ lecture_id: scope.lectureId, recording_id: recordingId, claim_id: claim });
  lectureDbError(reservation.error);
  try {
    await rate(scope.owner, signal);
    const count = Math.min(5, segments.length);
    const selected = Array.from({ length: count }, (_, i) =>
      segments[count === 1 ? 0 : Math.round(i * (segments.length - 1) / (count - 1))]);
    const answer = await n8nAnswerClient()({
      mode: "learn", query: "Summarize the concepts in the supplied lecture excerpts for review. Cite each concept with its source number.",
      passages: passages(selected),
    }, signal);
    if (!answer.citations.length || !answer.model) throw lectureConflict("Kyu did not receive a source-grounded summary with model information.");
    await approvedSegments(client, scope);
    const saved = await service.from("lecture_summaries").update({
      content: answer.content, model: answer.model,
      citations: selected.map(segment => segment.sequence), generated_at: new Date().toISOString(),
    }).eq("recording_id", recordingId).eq("claim_id", claim);
    lectureDbError(saved.error);
    return { saved: true };
  } catch (error) {
    await service.from("lecture_summaries").delete().eq("recording_id", recordingId).eq("claim_id", claim).is("generated_at", null);
    throw error;
  }
}
