import { setTimeout as pause } from 'node:timers/promises';
import { knowledge, parseClaim, readDocumentSource, documentSourceAllowed, courseBridgePdfCourses } from '../src/server/ai/knowledge.ts';
import { nvidiaEmbedder } from '../src/server/ai/embeddings.ts';
import { indexDocument, embedChunks } from '../src/server/ai/index-document.ts';
import { syncSimulatedLms } from '../src/server/integrations/simulated-lms/sync.ts';
import { syncClassroomPdfMaterials } from '../src/server/integrations/google-classroom/sync.ts';
import { classroomPdfCourses, classroomPdfOwner } from '../src/server/integrations/google-classroom/pdf-policy.ts';

const embedder = nvidiaEmbedder();
if (!embedder) throw new Error('Configure the disabled-by-default NVIDIA provider before starting ingestion.');
const ownerIds = (process.env.KYU_AI_SYNTHETIC_OWNER_IDS ?? '').split(',').map(id => id.trim()).filter(Boolean);
const hashes = (process.env.KYU_AI_SYNTHETIC_FILE_HASHES ?? '').split(',').map(hash => hash.trim()).filter(Boolean);
const googleOwners = [...new Set((process.env.KYU_GOOGLE_PDF_OWNER_IDS ?? '').split(',').map(id => id.trim()).filter(classroomPdfOwner))];
const googleCourses = classroomPdfCourses();
const courseBridgeCourses = courseBridgePdfCourses();
const queues = [
  ...(ownerIds.length && hashes.length ? [['claim', { ownerIds, hashes }]] : []),
  ...(ownerIds.length && courseBridgeCourses.length ? [['claim_coursebridge_pdf', { ownerIds, courseIds: courseBridgeCourses }]] : []),
  ...(googleOwners.length && googleCourses.length ? [['claim_google', { ownerIds: googleOwners, courseIds: googleCourses }]] : []),
];
if (!queues.length || [googleOwners, googleCourses, courseBridgeCourses, ownerIds, hashes].some(values => values.length > 100) ||
    !ownerIds.every(id => /^[0-9a-f-]{36}$/i.test(id)) || !hashes.every(hash => /^[0-9a-f]{64}$/.test(hash))) {
  throw new Error('Configure approved indexing accounts and course or file lists before starting ingestion.');
}
const once = process.argv.includes('--once');
const syncFirst = process.argv.includes('--sync-first');
const backfill = process.argv.includes('--enqueue-embedding-backfill');
if (syncFirst && !once) throw new Error('Scheduled discovery requires --once.');
if (backfill && (!once || embedder.identity !== 'nvidia:nvidia/nemotron-3.5-embed-1b:2048')) {
  throw new Error('Run the one-time backfill with --once and the 2,048-dimensional NVIDIA 3.5 model.');
}
const shutdown = new AbortController();
process.on('SIGINT', () => shutdown.abort());
process.on('SIGTERM', () => shutdown.abort());

if (syncFirst) {
  for (const ownerId of new Set(ownerIds)) {
    if (shutdown.signal.aborted) break;
    try {
      await syncSimulatedLms(ownerId);
    } catch (error) {
      if (error?.code !== 'PROVIDER_REJECTED' || error?.status !== 409) {
        console.error('CourseBridge automatic discovery did not complete for an approved account.');
        process.exitCode = 1;
      }
    }
  }
  for (const ownerId of googleCourses.length ? googleOwners : []) {
    if (shutdown.signal.aborted) break;
    try {
      await syncClassroomPdfMaterials(ownerId);
    } catch (error) {
      const reconnect = error?.code === 'RECONNECT_REQUIRED' || error?.message === 'RECONNECT_REQUIRED';
      console.error(reconnect ? 'An approved Classroom account needs to reconnect for PDF access.' : 'Classroom PDF discovery did not complete.');
      process.exitCode = 1;
    }
  }
}

if (backfill) {
  const targets = [
    { provider: 'simulated_lms', ownerIds, courseIds: courseBridgeCourses, hashes },
    { provider: 'google_classroom', ownerIds: googleOwners, courseIds: googleCourses },
  ];
  for (const target of targets) {
    if (!target.ownerIds.length) continue;
    const result = await knowledge('enqueue_embedding_space', null, {
      ...target, model: embedder.identity, dimensions: embedder.dimensions,
    });
    console.log(JSON.stringify({ provider: target.provider, backfill: result }));
  }
}

const batchDeadline = once ? Date.now() + 180_000 : Infinity;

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
