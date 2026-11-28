import "server-only";
import { setTimeout as pause } from "node:timers/promises";
import { isObject } from "@/features/personal-tasks/contract";

const BASE = "https://integrate.api.nvidia.com/v1";
const MODEL = "nvidia/nemotron-3-embed-1b";
const PREVIEW = "nvidia/nemotron-3.5-embed-1b";
export const DEFAULT_EMBEDDING_MODEL = PREVIEW;
export const DEFAULT_EMBEDDING_DIMENSIONS = 2048;
export const CANONICAL_EMBEDDING_IDENTITY = `nvidia:${DEFAULT_EMBEDDING_MODEL}:${DEFAULT_EMBEDDING_DIMENSIONS}`;
export const EMBEDDING_BATCH = 16;
export const MAX_EMBED_INPUT_BYTES = 4_000;
type InputType = "query" | "passage";
type Config = { baseUrl: string; model: string; dimensions: number; apiKey: string };
type Relay = { url: URL; secret: string };

export function createNvidiaEmbedder(config: Config, transport = fetch, relay?: Relay) {
  const { baseUrl, model, dimensions, apiKey } = config;
  if (baseUrl.replace(/\/$/, "") !== BASE || (!apiKey.trim() && !relay) || !Number.isInteger(dimensions) ||
      (model === MODEL ? dimensions !== 2048 : model !== PREVIEW || dimensions < 1 || dimensions > 2048)) throw new Error("EMBEDDING_CONFIG");
  const identity = `nvidia:${model}:${dimensions}`;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (relay) headers["X-Kyu-Assistant-Token"] = relay.secret;
  else headers.Authorization = `Bearer ${apiKey}`;
  return { identity, dimensions, async embed(texts: string[], mode: InputType, signal?: AbortSignal) {
    if ((mode !== "query" && mode !== "passage") || !texts.length || texts.length > EMBEDDING_BATCH ||
        texts.some(text => !text.trim() || Buffer.byteLength(text, "utf8") > MAX_EMBED_INPUT_BYTES)) throw new Error("EMBEDDING_INPUT_LIMIT");
    const body = JSON.stringify({ model, input: texts, input_type: mode, truncate: "NONE",
      ...(model === PREVIEW ? { dimensions, embedding_type: "float" } : { encoding_format: "float" }) });
    for (let attempt = 0; attempt < 3; attempt++) {
      signal?.throwIfAborted();
      const timeout = AbortSignal.timeout(12_000);
      const response = await transport(relay?.url ?? new URL(BASE + "/embeddings"), {
        method: "POST", headers,
        redirect: "error", cache: "no-store", body, signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      }).catch(() => null);
      if (response?.ok) {
        const payload: unknown = await response.json().catch(() => null);
        if (!isObject(payload) || payload.model !== model || !Array.isArray(payload.data) || payload.data.length !== texts.length) throw new Error("EMBEDDING_INVALID");
        const vectors = new Array<number[]>(texts.length);
        for (const row of payload.data as unknown[]) {
          if (!isObject(row) || typeof row.index !== "number" || !Number.isInteger(row.index) || row.index < 0 ||
              row.index >= texts.length || vectors[row.index] || !Array.isArray(row.embedding) || row.embedding.length !== dimensions ||
              !row.embedding.every((x: unknown) => typeof x === "number" && Number.isFinite(x) && Number.isFinite(Math.fround(x))) ||
              !row.embedding.some(x => Math.fround(x) !== 0)) throw new Error("EMBEDDING_INVALID");
          vectors[row.index] = row.embedding as number[];
        }
        const count = isObject(payload.usage) ? payload.usage.prompt_tokens : null;
        return { vectors, promptTokens: typeof count === "number" && Number.isSafeInteger(count) && count >= 0 ? count : null };
      }
      const status = response?.status;
      const retryAfter = response?.headers.get("Retry-After");
      await response?.body?.cancel().catch(() => null);
      if (status === 401 || status === 403) throw new Error("EMBEDDING_AUTH");
      if (status && status < 500 && status !== 429) throw new Error("EMBEDDING_REJECTED");
      const requestedDelay = retryAfter ? (/^\d+(\.\d+)?$/.test(retryAfter) ? Number(retryAfter) * 1000 : Date.parse(retryAfter) - Date.now()) : 0;
      if (attempt === 2 || requestedDelay > 5_000) throw new Error(status === 429 ? "EMBEDDING_RATE_LIMIT" : "EMBEDDING_UNAVAILABLE");
      await pause(Math.max(250 * 2 ** attempt, Number.isFinite(requestedDelay) ? requestedDelay : 0), undefined, { signal });
    }
    throw new Error("EMBEDDING_UNAVAILABLE");
  } };
}

export function nvidiaEmbedder() {
  if (process.env.NVIDIA_EMBEDDING_ENABLED !== "true") return null;
  const apiKey = process.env.NVIDIA_API_KEY ?? "";
  const relayUrl = process.env.KYU_AI_N8N_EMBEDDING_URL;
  const secret = process.env.KYU_AI_N8N_WEBHOOK_SECRET;
  let relay: Relay | undefined;
  if (!apiKey && relayUrl && secret && secret.trim().length >= 32) {
    try {
      const url = new URL(relayUrl);
      // Loopback only; the port varies because Windows can reserve n8n's default.
      if (url.protocol === "http:" && url.hostname === "127.0.0.1" && /^\/webhook(?:-test)?\/kyu-[a-z0-9-]+$/.test(url.pathname) &&
          !url.username && !url.password && !url.search && !url.hash) relay = { url, secret };
    } catch { return null; }
  }
  if (!apiKey && !relay) return null;
  return createNvidiaEmbedder({
    baseUrl: process.env.NVIDIA_EMBEDDING_BASE_URL || BASE,
    model: process.env.NVIDIA_EMBEDDING_MODEL || DEFAULT_EMBEDDING_MODEL,
    dimensions: Number(process.env.NVIDIA_EMBEDDING_DIMENSIONS || DEFAULT_EMBEDDING_DIMENSIONS),
    apiKey,
  }, fetch, relay);
}
