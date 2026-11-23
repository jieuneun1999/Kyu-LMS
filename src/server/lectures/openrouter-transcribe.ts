import "server-only";
import { isObject } from "@/features/personal-tasks/contract";
import type { lectureSttConfig } from "./stt-config";

export class TranscriptionError extends Error {}

export function openRouterTranscriber(config: ReturnType<typeof lectureSttConfig>, transport = fetch) {
  return async (wav: Buffer, signal: AbortSignal) => {
    if (!config.enabled) throw new TranscriptionError("Transcription is disabled.");
    const response = await transport("https://openrouter.ai/api/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: config.model,
        input_audio: { format: "wav", data: wav.toString("base64") },
        provider: { data_collection: "deny" },
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([signal, AbortSignal.timeout(config.timeoutMs)]),
    }).catch(() => null);
    if (!response?.ok) {
      await response?.body?.cancel().catch(() => {});
      if (response?.status === 402) throw new TranscriptionError("Transcription credit is exhausted.");
      if (response?.status === 429) throw new TranscriptionError("The transcription provider is rate limiting requests.");
      throw new TranscriptionError("The transcription provider did not return a result.");
    }
    const reader = response.body?.getReader();
    if (!reader) throw new TranscriptionError("The transcription response was empty.");
    const decoder = new TextDecoder();
    let json = "", size = 0, body: unknown;
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 64_000) {
          await reader.cancel();
          throw new Error("Response limit");
        }
        json += decoder.decode(part.value, { stream: true });
      }
      body = JSON.parse(json + decoder.decode());
    } catch {
      throw new TranscriptionError("The transcription response could not be read.");
    }

    const content = isObject(body) && typeof body.text === "string" ? body.text.trim() : "";
    // An empty result is a paid, successful call on silence: it is settled as "empty", not as lost audio.
    if (content.length > 8000) throw new TranscriptionError("The transcription result was too long for one clip.");
    const usage = isObject(body) && isObject(body.usage) ? body.usage : {};
    const number = (value: unknown) => typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : undefined;
    const generation = response.headers.get("x-generation-id");
    return {
      content, seconds: number(usage.seconds), cost: number(usage.cost),
      generation: generation && /^[\w.-]{1,160}$/.test(generation) ? generation : undefined,
    };
  };
}
