import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { nvidiaEmbedder } from '../src/server/ai/embeddings.ts';
import { indexDocument } from '../src/server/ai/index-document.ts';

const live = process.argv.includes('--live-nvidia');
const adapter = live ? nvidiaEmbedder() : {
  identity: 'test:lexical-only', dimensions: 2,
  async embed(texts, mode) { return { vectors: texts.map(() => mode === 'query' ? [0, 1] : [1, 0]), promptTokens: null }; },
};
if (!adapter) throw new Error('Enable NVIDIA and provide the Kyu server credential before running the live synthetic evaluation.');
const root = new URL('../tests/fixtures/mai-lessons/', import.meta.url);
const manifest = JSON.parse(await readFile(new URL('rag_evaluation_manifest.json', root), 'utf8'));
const owner = randomUUID(), account = randomUUID(), other = randomUUID();
const db = new PGlite({ extensions: { vector } });
const profiles = [{ target: 400, overlap: 60 }, { target: 600, overlap: 80 }];
const queryVectors = [];
const tally = (total, n) => total === null || n === null ? null : total + n;
const call = async (action, args, user = owner) => (await db.query(
  'select public.kyu_ai_knowledge($1,$2,$3) as value', [action, user, args],
)).rows[0].value;
try {
  const queryTokens = [];
  for (let i = 0; i < manifest.eval_cases.length; i += 16) {
    const { vectors, promptTokens } = await adapter.embed(manifest.eval_cases.slice(i, i + 16).map(c => c.question), 'query');
    queryVectors.push(...vectors);
    queryTokens.push(promptTokens);
  }
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;`);
  const migrations = new URL('../supabase/migrations/', import.meta.url);
  for (const file of (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(file, migrations), 'utf8'));
  await db.query('insert into auth.users(id) values($1),($2)', [owner, other]);
  await db.query(`insert into public.connected_accounts(id,user_id,provider,provider_user_id,connection_status,environment)
    values($1,$2,'simulated_lms','synthetic-qa','connected','development')`, [account, owner]);
  const catalogue = new Map();
  for (const entry of manifest.courses) {
    assert.match(entry.pdf, /^[A-Za-z0-9_]+\.pdf$/);
    const bytes = await readFile(new URL(entry.pdf, root));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), entry.sha256);
    const [courseId,itemId,material] = Array.from({ length: 3 }, () => randomUUID());
    await db.query(`insert into public.courses(id,user_id,provider,connected_account_id,external_course_id,name,stale)
      values($1,$2,'simulated_lms',$3,$4,$5,false)`, [courseId, owner, account, entry.code, entry.title]);
    await db.query(`insert into public.academic_items(id,user_id,course_id,provider,connected_account_id,external_id,type,title,stale,provider_metadata)
      values($1,$2,$3,'simulated_lms',$4,$5,'resource',$6,false,$7)`, [itemId, owner, courseId, account, material,
      entry.pdf,{ materialId: material, mimeType:'application/pdf', sha256:entry.sha256, version:1 }]);
    catalogue.set(entry.code, { ...entry, bytes, courseId, itemId, material });
  }
  await db.exec('set role service_role');
  await call('discover', { accountId: account, namespace: 'synthetic-evaluation' });
  for (const [i, profile] of profiles.entries()) {
    if (i) for (const entry of catalogue.values()) {
      const [source] = await call('lookup', { courseId: entry.courseId });
      assert.deepEqual(await call('rechunk', { sourceId: source.sourceId }), { accepted: true });
    }
    const documents = [];
    let passageTokens = 0;
    for (const entry of catalogue.values()) {
      const job = await call('claim', { ownerIds:[owner], hashes:[entry.sha256] }, null);
      assert.ok(job && job.itemId === entry.itemId);
      const indexed = await indexDocument(entry.bytes, 'application/pdf', adapter, profile);
      assert.deepEqual(await call('finish', { ...indexed, jobId: job.jobId, leaseId: job.leaseId, itemId: job.itemId }, null), { accepted: true });
      passageTokens = tally(passageTokens, indexed.promptTokens);
      documents.push({ course: entry.code, pages: entry.pages, chunks: indexed.chunks.length, tokenEstimate: indexed.chunks.reduce((n,c)=>n+c.tokenEstimate,0) });
    }
    assert.equal(await call('claim', {}, null), null);
    const cases = [];
    const disabled = { courseId: randomUUID(), query: 'What does this course cover?', model: adapter.identity,
      dimensions: adapter.dimensions, vector: queryVectors[0] };
    assert.deepEqual(await call('retrieve', disabled), []);
    for (const [i, c] of manifest.eval_cases.entries()) {
      const expected = catalogue.get(c.course_code);
      const args = { courseId: expected.courseId, query: c.question, model: adapter.identity, dimensions: adapter.dimensions, vector: queryVectors[i] };
      const results = await call('retrieve', args);
      assert.ok(results.every(r => r.courseId === expected.courseId && r.itemId === expected.itemId));
      assert.ok(results.every(r => r.location.page >= 1 && (r.location.pageEnd ?? r.location.page) <= expected.pages));
      assert.deepEqual(await call('retrieve', args, other), []);
      const relevant = r => c.expected_support_pages.some(p => p >= r.location.page && p <= (r.location.pageEnd ?? r.location.page));
      cases.push({ case: i+1, course: c.course_code, targetPageRank: results.findIndex(relevant) + 1,
        pages: results.map(r=>r.location.pageEnd ? [r.location.page,r.location.pageEnd] : [r.location.page]) });
    }
    await db.exec('reset role');
    const [size] = (await db.query(`select coalesce(sum(pg_column_size(c.embedding)),0)::int as bytes
      from kyu_private.ai_document_chunks c join kyu_private.ai_active_spaces v on v.version_id = c.version_id`)).rows;
    await db.exec('set role service_role');
    console.log(JSON.stringify({ evidence: live ? 'NVIDIA + disposable pgvector' : 'lexical-only control + disposable pgvector',
      model: adapter.identity, profile, documents, passageCount: documents.reduce((n,d)=>n+d.chunks,0),
      vectorBytes: size.bytes, passageTokens, queryTokens: queryTokens.reduce(tally,0),
      supportPageRecallAt5: cases.filter(c=>c.targetPageRank).length/cases.length,
      supportPageMrr: cases.reduce((n,c)=>n+(c.targetPageRank ? 1/c.targetPageRank : 0),0)/cases.length,
      meanChunksPerDocument: documents.reduce((n,d)=>n+d.chunks,0)/documents.length,
      authorizedCourseOnly: true, unrelatedUserDenied: true, noSourceCourseEmpty: true, cases }));
  }
} finally { await db.close(); }
