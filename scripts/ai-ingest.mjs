import { setTimeout as pause } from 'node:timers/promises';
import { knowledge, parseClaim, fetchCourseBridgeDocument, syntheticFile, syntheticOwner } from '../src/server/ai/knowledge.ts';
import { nvidiaEmbedder } from '../src/server/ai/embeddings.ts';
import { indexDocument, embedChunks } from '../src/server/ai/index-document.ts';

const embedder = nvidiaEmbedder();
if (!embedder) throw new Error('Configure the disabled-by-default NVIDIA provider before starting ingestion.');
const ownerIds = (process.env.KYU_AI_SYNTHETIC_OWNER_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean);
const hashes = (process.env.KYU_AI_SYNTHETIC_FILE_HASHES ?? '').split(',').map(hash => hash.trim()).filter(Boolean);
if (!ownerIds.length || !hashes.length || ownerIds.length > 100 || hashes.length > 100 ||
    !ownerIds.every(id => /^[0-9a-f-]{36}$/i.test(id)) || !hashes.every(hash => /^[0-9a-f]{64}$/.test(hash))) {
  throw new Error('Allowlist the QA owners and exact synthetic file hashes before starting ingestion.');
}
const once = process.argv.includes('--once');
const shutdown = new AbortController();
process.on('SIGINT', () => shutdown.abort());
process.on('SIGTERM', () => shutdown.abort());

do {
  try {
    const claimed = await knowledge('claim', null, { ownerIds, hashes });
    if (!claimed) {
      if (once) break;
      await pause(1250);
      continue;
    }
    const job = parseClaim(claimed);
    const keys = { jobId: job.jobId, leaseId: job.leaseId, itemId: job.itemId };
    try {
      if (!syntheticOwner(job.ownerId) || !syntheticFile(job.hash)) throw new Error('NOT_SYNTHETIC');
      const bytes = await fetchCourseBridgeDocument(job.ownerId, job.accountId, job.materialId, job.hash, job.mimeType);
      const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(230_000)]);
      const previous = job.operation === 'reembed' ? await knowledge('reuse_chunks', null, keys) : null;
      const indexed = previous?.chunks?.length
        ? await embedChunks(previous.chunks, previous.parser, previous.chunker, embedder, signal)
        : await indexDocument(bytes, job.mimeType, embedder, undefined, signal);
      signal.throwIfAborted();
      const result = await knowledge('finish', null, { ...keys, ...indexed });
      if (result?.accepted !== true) throw new Error('INDEX_NOT_ACTIVATED');
      console.log(JSON.stringify({ jobId: job.jobId, chunks: indexed.chunks.length, model: indexed.model, promptTokens: indexed.promptTokens }));
    } catch (error) {
      const failure = String(error?.message ?? 'RETRY').match(/^[A-Z_]{1,40}$/)?.[0] ?? 'RETRY';
      await knowledge('fail', null, { ...keys, failure });
      console.error(`Course knowledge job ${job.jobId}: ${failure}`);
      if (once) process.exitCode = 1;
    }
  } catch {
    console.error('Course knowledge worker could not reach its queue.');
    if (once) process.exitCode = 1;
    else await pause(5000);
  }
} while (!once && !shutdown.signal.aborted);
