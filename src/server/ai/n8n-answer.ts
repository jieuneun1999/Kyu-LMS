import "server-only";
import { isObject } from "@/features/personal-tasks/contract";
import { AcademicError } from "@/server/integrations/google-classroom/request";

type StudyInput = {
  mode: "learn" | "practice";
  query: string;
  passages: { source: number; text: string }[];
};

const unavailable = () => new AcademicError("MODEL_UNAVAILABLE", "The study model is unavailable. Try again later.");

export function createN8nAnswerClient(settings: { url: string; secret: string }, transport = fetch) {
  let url: URL;
  try { url = new URL(settings.url); } catch { throw unavailable(); }
  const loopback = ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash || settings.secret.trim().length < 32) throw unavailable();

  return async (input: StudyInput, signal?: AbortSignal) => {
    const response = await transport(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Kyu-Assistant-Token": settings.secret },
      body: JSON.stringify(input),
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(48_000)]) : AbortSignal.timeout(48_000),
    }).catch(() => null);
    if (!response?.ok) {
      await response?.body?.cancel().catch(() => null);
      throw unavailable();
    }
    const reader = response.body?.getReader();
    if (!reader) throw unavailable();
    const decoder = new TextDecoder("utf-8", { fatal: true });
    let raw = "", bytes = 0;
    let result: unknown;
    try {
      for (;;) {
        const part = await reader.read();
        if (part.done) break;
        bytes += part.value.length;
        if (bytes > 32_000) { await reader.cancel(); throw unavailable(); }
        raw += decoder.decode(part.value, { stream: true });
      }
      result = JSON.parse(raw + decoder.decode());
    } catch { throw unavailable(); }
    const content = isObject(result) ? result.content : null;
    if (typeof content !== "string" || !content.trim() || content.length > 8000) throw unavailable();
    const citations = [...new Set([...content.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1])))].sort((a, b) => a - b);
    if (!citations.length || citations.some(citation => !input.passages.some(passage => passage.source === citation))) {
      throw new AcademicError("MODEL_CITATION_INVALID", "The response could not be matched to the course sources. Try asking a narrower question.");
    }
    return { content, citations };
  };
}

export function n8nAnswerClient() {
  const url = process.env.KYU_AI_N8N_WEBHOOK_URL;
  const secret = process.env.KYU_AI_N8N_WEBHOOK_SECRET;
  if (!url || !secret) throw unavailable();
  return createN8nAnswerClient({ url, secret });
}
