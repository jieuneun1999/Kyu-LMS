import "server-only";
import { chunkSections, extractDocument, CHUNKER_VERSION, PARSER_VERSION } from "./documents";
import { EMBEDDING_BATCH, type createNvidiaEmbedder } from "./embeddings";

type Embedder = ReturnType<typeof createNvidiaEmbedder>;
type Chunk = ReturnType<typeof chunkSections>[number];
type ChunkProfile = Parameters<typeof chunkSections>[1];

export const CANONICAL_PARSER_VERSION = PARSER_VERSION;
export function canonicalChunkerVersion(profile?: ChunkProfile) {
  return `${CHUNKER_VERSION}:${profile?.target ?? 400}:${profile?.overlap ?? 60}`;
}
export const CANONICAL_CHUNKER_VERSION = canonicalChunkerVersion();

export async function indexDocument(
  bytes: Uint8Array,
  mime: string,
  embedder: Embedder,
  profile?: ChunkProfile,
  signal?: AbortSignal,
) {
  let extracted;
  try { extracted = await extractDocument(bytes, mime); }
  catch (error) {
    const code = error instanceof Error ? error.message : "";
    throw new Error(["EMPTY", "CORRUPT", "UNSUPPORTED", "FILE_TOO_LARGE", "NO_TEXT_LAYER"].includes(code) ? code : "CORRUPT");
  }
  const chunks = chunkSections(extracted, profile);
  return embedChunks(chunks, CANONICAL_PARSER_VERSION, canonicalChunkerVersion(profile), embedder, signal);
}

export async function embedChunks(
  chunks: Chunk[],
  parser: string,
  chunker: string,
  embedder: Embedder,
  signal?: AbortSignal,
) {
  if (!parser.trim() || !chunker.trim()) throw new Error("INVALID_INDEX");
  const vectors: number[][] = [];
  let promptTokens: number | null = 0;
  for (let start = 0; start < chunks.length; start += EMBEDDING_BATCH) {
    const batch = await embedder.embed(chunks.slice(start, start + EMBEDDING_BATCH).map(chunk => chunk.text), "passage", signal);
    vectors.push(...batch.vectors);
    promptTokens = promptTokens === null || batch.promptTokens === null ? null : promptTokens + batch.promptTokens;
  }
  return {
    model: embedder.identity,
    dimensions: embedder.dimensions,
    parser,
    chunker,
    promptTokens,
    chunks: chunks.map((chunk, i) => ({ ...chunk, vector: vectors[i] })),
  };
}
