import { isUuid } from "@/features/personal-tasks/contract";
import { academicRequest, AcademicError } from "@/server/integrations/google-classroom/request";
import { authorizedLecture, lectureConflict, lectureDbError, lectureInput, lectureMissing, lectureService } from "@/server/lectures/repository";
import { lectureSttConfig } from "@/server/lectures/stt-config";
import { ClipError, decodeLectureClip } from "@/server/lectures/audio";
import { openRouterTranscriber, TranscriptionError } from "@/server/lectures/openrouter-transcribe";

export const runtime = "nodejs";
let processing = false;

async function boundedClip(request: Request, maxBytes: number) {
  const reader = request.body?.getReader();
  if (!reader || Number(request.headers.get("content-length")) > maxBytes) {
    throw lectureInput("Send a short audio clip within the upload limit.");
  }
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(10000)]);
  const cancel = () => { void reader.cancel().catch(() => {}); };
  const chunks: Buffer[] = [];
  let size = 0;
  signal.addEventListener("abort", cancel, { once: true });
  try {
    for (;;) {
      if (signal.aborted) throw lectureInput("The clip upload ended or timed out.");
      const part = await reader.read();
      if (signal.aborted) throw lectureInput("The clip upload ended or timed out.");
      if (part.done) break;
      size += part.value.byteLength;
      if (size > maxBytes) {
        cancel();
        throw lectureInput("This audio clip exceeds the upload limit.");
      }
      chunks.push(Buffer.from(part.value));
    }
    return Buffer.concat(chunks);
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}

export async function POST(request: Request, context: { params: Promise<{ courseId: string; lectureId: string }> }) {
  return academicRequest(request, true, async (owner, client) => {
    const { courseId, lectureId } = await context.params;
    if (!(await authorizedLecture(client, owner, courseId, lectureId)).canManage) throw lectureMissing();
    const config = lectureSttConfig();
    if (!config.enabled) throw lectureConflict("Transcription is disabled in this environment.");
    const publisher = request.headers.get("x-kyu-publisher");
    const clip = request.headers.get("x-kyu-clip");
    const sequence = Number(request.headers.get("x-kyu-sequence"));
    if (!isUuid(publisher) || !isUuid(clip) || !Number.isInteger(sequence) || sequence < 1 || sequence > 360) throw lectureInput("This clip has invalid recording metadata.");
    const service = lectureService();
    const { data: active, error: activeError } = await service.from("lecture_sessions")
      .select("id").eq("id", lectureId).eq("publisher_token", publisher).eq("instructor_id", owner)
      .is("capture_ended_at", null).gt("capture_deadline", new Date().toISOString()).maybeSingle();
    lectureDbError(activeError);
    if (!active) throw lectureConflict("This capture session is no longer active.");

    if (processing) throw lectureConflict("Another audio clip is being processed.");
    processing = true;
    try {
      const wav = await decodeLectureClip(await boundedClip(request, config.clipBytes), config.clipSeconds, request.signal).catch(error => {
        if (error instanceof ClipError) throw lectureInput(error.message);
        throw error;
      });
      const args = {
        p_actor: owner, p_lecture: lectureId, p_publisher: publisher, p_clip: clip, p_sequence: sequence,
        p_duration_ms: wav.durationMs, p_model: config.model, p_budget_ms: config.seconds * 1000,
        p_budget_usd: config.budgetCents / 100,
      };
      const reservation = await service.rpc("kyu_lecture_clip", args);
      lectureDbError(reservation.error);
      if (reservation.data === "saved") return { sequence };
      if (reservation.data !== "reserved") {
        if (reservation.data === "budget") throw lectureConflict("The recording has reached its transcription limit.");
        throw lectureConflict("This clip could not be processed. End capture and review the retained transcript.");
      }

      const answer = await openRouterTranscriber(config)(wav.wav, request.signal).catch(async error => {
        await service.rpc("kyu_lecture_clip", { ...args, p_outcome: "failed" });
        throw new AcademicError("TRANSCRIPTION_FAILED", error instanceof TranscriptionError ? error.message : "This clip could not be transcribed.");
      });
      const saved = await service.rpc("kyu_lecture_clip", {
        ...args, p_outcome: "saved", p_text: answer.content, p_seconds: answer.seconds,
        p_cost: answer.cost, p_generation: answer.generation,
      });
      lectureDbError(saved.error);
      if (saved.data !== "saved") throw lectureConflict("Capture ended before this clip could be saved.");
      return { sequence };
    } finally {
      processing = false;
    }
  });
}
