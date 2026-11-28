import { setTimeout as pause } from 'node:timers/promises';
import {
  knowledge,
  knowledgeEnabled,
  parseClaim,
  readDocumentSource,
  revokeGoogleAccess,
  documentSourceAllowed,
  courseBridgePdfCourses,
} from '../src/server/ai/knowledge.ts';
import { CANONICAL_EMBEDDING_IDENTITY, nvidiaEmbedder } from '../src/server/ai/embeddings.ts';
import { indexDocument, embedChunks } from '../src/server/ai/index-document.ts';

const embedder = nvidiaEmbedder();
if (!embedder) throw new Error('Configure the disabled-by-default NVIDIA provider before starting ingestion.');

const ownerIds = (process.env.KYU_AI_SYNTHETIC_OWNER_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean);
const hashes = (process.env.KYU_AI_SYNTHETIC_FILE_HASHES ?? '').split(',').map(hash => hash.trim()).filter(Boolean);
const courseBridgeCourses = courseBridgePdfCourses();

if ([courseBridgeCourses, ownerIds, hashes].some(values => values.length > 100) ||
    !ownerIds.every(id => /^[0-9a-f-]{36}$/i.test(id)) || !hashes.every(hash => /^[0-9a-f]{64}$/.test(hash))) {
  throw new Error('Invalid CourseBridge indexing configuration.');
}

const courseBridgePdfArgs = {
  ...(ownerIds.length ? { ownerIds } : {}),
  ...(courseBridgeCourses.length ? { courseIds: courseBridgeCourses } : {}),
};

// --only=google or --only=coursebridge limits a run to one provider's queue.
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice('--only='.length);
if (only !== undefined && only !== 'google' && only !== 'coursebridge') throw new Error('Use --only=google or --only=coursebridge.');
const queues = [
  ...(ownerIds.length && hashes.length && !only ? [['claim', { ownerIds, hashes }]] : []),
  ...(knowledgeEnabled() && only !== 'google' ? [['claim_coursebridge_pdf', courseBridgePdfArgs]] : []),
  ...(knowledgeEnabled() && only !== 'coursebridge' ? [['claim_google', {}]] : []),
];
if (!queues.length) {
  throw new Error('Enable KYU_AI_KNOWLEDGE_ENABLED=true or configure CourseBridge indexing lists before starting ingestion.');
}

const once = process.argv.includes('--once');
const backfill = process.argv.includes('--enqueue-embedding-backfill');
if (backfill && (!once || embedder.identity !== CANONICAL_EMBEDDING_IDENTITY)) {
  throw new Error('Run the one-time backfill with --once and the 2,048-dimensional NVIDIA 3.5 model.');
}

const shutdown = new AbortController();
process.on('SIGINT', () => shutdown.abort());
process.on('SIGTERM', () => shutdown.abort());

if (backfill && knowledgeEnabled()) {
  const simResult = await knowledge('enqueue_embedding_space', null, {
    provider: 'simulated_lms',
    ...(ownerIds.length ? { ownerIds } : {}),
    ...(courseBridgeCourses.length ? { courseIds: courseBridgeCourses } : {}),
    ...(hashes.length ? { hashes } : {}),
    model: embedder.identity,
    dimensions: embedder.dimensions,
  });
  console.log(JSON.stringify({ provider: 'simulated_lms', backfill: simResult }));
  const googleResult = await knowledge('enqueue_embedding_space', null, {
    provider: 'google_classroom',
    model: embedder.identity,
    dimensions: embedder.dimensions,
  });
  console.log(JSON.stringify({ provider: 'google_classroom', backfill: googleResult }));
}

const batchDeadline = once ? Date.now() + 180_000 : Infinity;

const REVOCATION_MAP = {
  ACCESS_REQUIRED: 'inaccessible',
  AWAITING_PERMISSION: 'awaiting_permission',
  SOURCE_CHANGED: 'superseded',
  UNSUPPORTED: 'unsupported',
};

async function processQueue(action, args) {
  try {
    const claimed = await knowledge(action, null, args);
    if (!claimed) return false;
    const job = parseClaim(claimed);
    const keys = { jobId: job.jobId, leaseId: job.leaseId, itemId: job.itemId };
    try {
      if (!documentSourceAllowed(job.ownerId, job)) throw new Error('ACCESS_REQUIRED');
      const signal = AbortSignal.any([shutdown.signal, AbortSignal.timeout(Math.max(1, Math.min(230_000, batchDeadline - Date.now())))]);
      const bytes = await readDocumentSource(job.ownerId, job, signal);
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
      if (job.provider === 'google_classroom' && Object.hasOwn(REVOCATION_MAP, failure)) {
        await revokeGoogleAccess(job.ownerId, {
          itemId: job.itemId,
          accountId: job.accountId,
          state: REVOCATION_MAP[failure],
          failureCode: failure,
        }).catch(() => {});
      }
      await knowledge('fail', null, { ...keys, failure });
      console.error(`Course knowledge job ${job.jobId}: ${failure}`);
      if (once) process.exitCode = 1;
    }
    return true;
  } catch {
    console.error('Course knowledge worker could not reach its queue.');
    if (once) process.exitCode = 1;
    return false;
  }
}

let scheduledRounds = 4;
do {
  let processed = false;
  for (const [action, args] of queues) {
    if (shutdown.signal.aborted || Date.now() + 15_000 >= batchDeadline) break;
    if (await processQueue(action, args)) processed = true;
  }
  if (once && (!processed || --scheduledRounds === 0)) break;
  if (!processed && !once && !shutdown.signal.aborted) await pause(1250, undefined, { signal: shutdown.signal }).catch(() => {});
} while (!shutdown.signal.aborted);
