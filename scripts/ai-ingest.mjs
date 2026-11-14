import { setTimeout as pause } from 'node:timers/promises';
import { knowledge, parseClaim, fetchCourseBridgeDocument } from '../src/server/ai/knowledge.ts';
import { embed, embeddingModel } from '../src/server/ai/embeddings.ts';
import { extractDocument, chunkSections, PARSER_VERSION, CHUNKER_VERSION } from '../src/server/ai/documents.ts';

const model = embeddingModel();
if (!model) throw new Error('Configure a local embedding model before starting the ingestion worker.');
const terminal = new Set(['EMPTY', 'CORRUPT', 'UNSUPPORTED', 'FILE_TOO_LARGE']);
const once = process.argv.includes('--once');
let stopped = false;
process.on('SIGINT', () => { stopped = true; });
process.on('SIGTERM', () => { stopped = true; });

do {
  try {
    const claimed = await knowledge('claim', null);
    if (!claimed) {
      if (once) break;
      await pause(1250);
      continue;
    }
    const job = parseClaim(claimed);
    const keys = { jobId: job.jobId, leaseId: job.leaseId, itemId: job.itemId };
    try {
      const bytes = await fetchCourseBridgeDocument(job.ownerId, job.accountId, job.materialId, job.hash, job.mimeType);
      let sections;
      try { sections = await extractDocument(bytes, job.mimeType); }
      catch (e) { throw new Error(terminal.has(e?.message) ? e.message : 'CORRUPT'); }
      const chunks = chunkSections(sections);
      const vectors = [];
      for (let start = 0; start < chunks.length; start += 16) {
        vectors.push(...await embed(chunks.slice(start, start + 16).map(chunk => chunk.text)));
      }
      await knowledge('finish', null, { ...keys, model, parser: PARSER_VERSION, chunker: CHUNKER_VERSION,
        chunks: chunks.map((chunk, i) => ({ ...chunk, vector: vectors[i] })) });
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
} while (!once && !stopped);
