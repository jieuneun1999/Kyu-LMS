import "server-only";
import { isObject } from "@/features/personal-tasks/contract";
import { AcademicError } from "@/server/integrations/google-classroom/request";
import type { StudyTurn } from "@/features/personal-tasks/study-chat";

type StudyInput = {
  mode: "learn" | "practice";
  query: string;
  passages: { source: number; text: string }[];
  previous?: StudyTurn;
  budgetMs?: number;
};

const unavailable = () => new AcademicError("MODEL_UNAVAILABLE", "The study model is unavailable. Try again later.");
const invalidCitation = () => new AcademicError("MODEL_CITATION_INVALID", "The response could not be matched to the course sources. Try asking a narrower question.");

function relayUrl(settings: { url: string; secret: string }) {
  let url: URL;
  try { url = new URL(settings.url); } catch { throw unavailable(); }
  const loopback = ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname);
  if ((url.protocol !== "https:" && !(loopback && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash || settings.secret.trim().length < 32) throw unavailable();
  return url;
}

export function createN8nAnswerClient(settings: { url: string; secret: string }, transport = fetch) {
  const url = relayUrl(settings);

  return async (input: StudyInput, signal?: AbortSignal) => {
    const budgetMs = Math.min(34_000, input.budgetMs ?? 34_000);
    if (budgetMs < 2000) throw unavailable();
    const response = await transport(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Kyu-Assistant-Token": settings.secret },
      body: JSON.stringify({ ...input, ...(input.budgetMs === undefined ? {} : { budgetMs }) }),
      cache: "no-store",
      redirect: "error",
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(budgetMs)]) : AbortSignal.timeout(budgetMs),
    }).catch(() => null);
    if (!response || (!response.ok && response.status !== 422)) {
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
    if (!response.ok) {
      if (isObject(result) && result.error === "MODEL_CITATION_INVALID") throw invalidCitation();
      throw unavailable();
    }
    if (isObject(result) && result.outcome === "insufficient") {
      return { content: "I don’t have enough information in the available course materials to answer that.", citations: [] };
    }
    if (isObject(result) && result.outcome === "out_of_scope") {
      return { content: "I can explain your course materials, offer original practice, and give study feedback. Use Plan for saved deadlines. I can’t handle unrelated requests, reveal private information, or change or submit your work.", citations: [] };
    }
    const content = isObject(result) ? result.content : null;
    if (typeof content !== "string" || !content.trim() || content.length > 8000) throw unavailable();
    const citations = [...new Set([...content.matchAll(/\[(\d+)\]/g)].map(match => Number(match[1])))].sort((a, b) => a - b);
    if (!citations.length || citations.some(citation => !input.passages.some(passage => passage.source === citation)) ||
        [...content.matchAll(/\[\s*\d+[^\]]*\]/g)].some(match => !/^\[\d+\]$/.test(match[0]))) {
      throw invalidCitation();
    }
    const model = isObject(result) ? result.model : null;
    return { content, citations, ...(model === "gemini-3.5-flash-lite" || model === "gemma-4-26b-a4b-it" ? { model } : {}) };
  };
}

function relaySettings() {
  const url = process.env.KYU_AI_N8N_WEBHOOK_URL;
  const secret = process.env.KYU_AI_N8N_WEBHOOK_SECRET;
  if (!url || !secret) throw unavailable();
  return { url, secret };
}

export function n8nAnswerClient() {
  return createN8nAnswerClient(relaySettings());
}

export async function n8nPlan(counts: { due: number; overdue: number; undated: number }, signal: AbortSignal) {
  const settings = relaySettings();
  const url = new URL("kyu-plan-local", relayUrl(settings));
  const unavailablePlan = () => new AcademicError("PLAN_UNAVAILABLE", "Kyu couldn’t prepare your plan. Try again shortly.");
  const response = await fetch(url, {
    method: "POST", headers: { "Content-Type": "application/json", "X-Kyu-Assistant-Token": settings.secret },
    body: JSON.stringify(counts), cache: "no-store", redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]),
  }).catch(() => null);
  if (!response?.ok) {
    await response?.body?.cancel().catch(() => null);
    throw unavailablePlan();
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!isObject(payload) || !Array.isArray(payload.lines) || payload.lines.length < 1 || payload.lines.length > 2 ||
      !payload.lines.every((line): line is string => typeof line === "string" && line.length > 0 && line.length <= 160)) throw unavailablePlan();
  return payload.lines;
}
