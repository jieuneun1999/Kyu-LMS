import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { elapsedTime, type LectureSegment } from "@/features/lectures/domain";
import { buildSummaryPassages, coversTranscript, SUMMARY_QUERY } from "@/features/lectures/summary-passages";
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
  // Revoked study access or a removed membership stops the answer even if the model already replied.
  await approvedSegments(client, scope);
  return { content: answer.content, actions: answer.citations.map(n => citation(scope, selected[n - 1], n)), basis: "Approved Kyu lecture transcript" };
}

type SummaryScope = Scope & { recordingId: string };

function transcriptHash(segments: LectureSegment[]) {
  return createHash("sha256").update(JSON.stringify(segments.map(segment => [segment.sequence, segment.content]))).digest("hex");
}

// Summaries are the instructor's decision: only the managing instructor of a finished recording may generate one.
// This is independent of whether students may ask Kyu about the transcript (ai_shared).
async function summaryTranscript(client: LectureClient, scope: SummaryScope) {
  const { canManage } = await authorizedLecture(client, scope.owner, scope.courseId, scope.lectureId);
  if (!canManage) throw lectureMissing();
  if (!lectureAiEnabled()) throw lectureConflict("Lecture summaries are turned off in this environment.");
  const { data: recording, error: recordingError } = await client.from("lecture_recordings").select("id,status")
    .eq("lecture_id", scope.lectureId).eq("id", scope.recordingId).maybeSingle();
  lectureDbError(recordingError);
  if (!recording) throw lectureMissing();
  if (recording.status !== "completed" && recording.status !== "incomplete") {
    throw lectureConflict("A summary can be generated when the recording is complete.");
  }
  const { data, error } = await client.from("lecture_segments").select(segmentFields)
    .eq("lecture_id", scope.lectureId).eq("recording_id", scope.recordingId).order("sequence").limit(360);
  lectureDbError(error);
  if (!data?.length) throw lectureConflict("This recording has no transcript to summarize.");
  return { segments: data, hash: transcriptHash(data) };
}

export async function createLectureSummary(client: LectureClient, scope: SummaryScope, signal: AbortSignal) {
  const { segments, hash } = await summaryTranscript(client, scope);
  const service = lectureService();
  const claim = randomUUID();
  const previous = await service.from("lecture_summaries").select("generated_at").eq("recording_id", scope.recordingId).maybeSingle();
  lectureDbError(previous.error);
  if (previous.data?.generated_at) return { saved: true };
  const stale = await service.from("lecture_summaries").delete().eq("recording_id", scope.recordingId)
    .is("generated_at", null).lt("requested_at", new Date(Date.now() - 120000).toISOString());
  lectureDbError(stale.error);
  // One reservation per recording: a second click or tab gets a conflict instead of a second paid request.
  const reservation = await service.from("lecture_summaries").insert({
    lecture_id: scope.lectureId, recording_id: scope.recordingId, claim_id: claim, requested_by: scope.owner,
  });
  if (reservation.error?.code === "23505") throw lectureConflict("Kyu is already generating this summary.");
  lectureDbError(reservation.error);
  try {
    await rate(scope.owner, signal);
    const built = buildSummaryPassages(segments);
    const answer = await n8nAnswerClient()({ mode: "summary", query: SUMMARY_QUERY, passages: built.passages, budgetMs: 34_000 }, signal);
    // The model found no lecture content (a mic check, silence, small talk); retrying the same transcript cannot help.
    if (answer.outcome) throw lectureConflict("This recording doesn’t have lecture content to summarize yet. Kyu only summarizes what was taught, so record the lecture, then generate the summary.");
    if (!answer.citations.length || !answer.model) throw lectureConflict("Kyu couldn’t write a summary grounded in this transcript. Try again in a minute.");
    if (!coversTranscript(built.passages.length, answer.citations)) {
      throw lectureConflict("Kyu’s summary left out parts of the lecture, so it wasn’t saved. Generate it again.");
    }
    // Access, recording state and transcript are checked again before anything is saved.
    if ((await summaryTranscript(client, scope)).hash !== hash) throw lectureConflict("The transcript changed while Kyu was summarizing. Try again.");
    const saved = await service.from("lecture_summaries").update({
      content: answer.content, model: answer.model, citations: answer.citations.map(n => built.starts[n - 1]),
      generated_at: new Date().toISOString(), transcript_hash: hash, coverage: built.coverage,
    }).eq("recording_id", scope.recordingId).eq("claim_id", claim);
    lectureDbError(saved.error);
    return { saved: true };
  } catch (error) {
    await service.from("lecture_summaries").delete().eq("recording_id", scope.recordingId).eq("claim_id", claim).is("generated_at", null);
    throw error;
  }
}

/** Publishing makes the saved summary visible to the lecture's members; unpublishing hides it again. */
export async function setLectureSummaryPublished(client: LectureClient, scope: SummaryScope, published: boolean) {
  const { canManage } = await authorizedLecture(client, scope.owner, scope.courseId, scope.lectureId);
  if (!canManage) throw lectureMissing();
  const { data, error } = await lectureService().from("lecture_summaries")
    .update({ published_at: published ? new Date().toISOString() : null, published_by: published ? scope.owner : null })
    .eq("recording_id", scope.recordingId).eq("lecture_id", scope.lectureId).not("generated_at", "is", null)
    .select("recording_id");
  lectureDbError(error);
  if (!data?.length) throw lectureConflict("Generate the summary before publishing it.");
  return { published };
}
