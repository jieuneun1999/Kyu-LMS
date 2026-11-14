import "server-only";
import { isObject } from "@/features/personal-tasks/contract";

export function embeddingModel() {
  const name = process.env.KYU_AI_EMBEDDING_MODEL;
  return name ? `local:${name}:384` : null;
}

/** Provider-compatible local endpoint. Requests never leave the configured loopback host. */
export async function embed(texts: string[]): Promise<number[][]> {
  const origin = new URL(process.env.KYU_AI_LOCAL_ORIGIN ?? "http://127.0.0.1:11434");
  const model = process.env.KYU_AI_EMBEDDING_MODEL;
  if (!model || !["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname) || origin.username || origin.password ||
      !["http:", "https:"].includes(origin.protocol) || texts.length === 0 || texts.length > 16) throw new Error("EMBEDDING_UNAVAILABLE");
  const response = await fetch(new URL("/api/embed", origin), {
    method: "POST", headers: { "Content-Type": "application/json" }, redirect: "error",
    body: JSON.stringify({ model, input: texts, truncate: false, dimensions: 384 }), signal: AbortSignal.timeout(30_000),
  });
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok || !isObject(payload) || !Array.isArray(payload.embeddings) || payload.embeddings.length !== texts.length) throw new Error("EMBEDDING_UNAVAILABLE");
  return payload.embeddings.map((vector: unknown) => {
    if (!Array.isArray(vector) || vector.length !== 384 || !vector.every(v => typeof v === "number" && Number.isFinite(v)) || !vector.some(v => v !== 0)) {
      throw new Error("EMBEDDING_INVALID");
    }
    return vector;
  });
}
