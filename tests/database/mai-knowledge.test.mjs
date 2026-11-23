import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';

test('knowledge leases, index activation, cross-user isolation and suppression', async () => {
  const db = new PGlite({ extensions: { vector } });
  try {
    await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin;
      create schema auth; create schema extensions; create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
      create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true),'')::uuid$$;
      grant usage on schema auth to anon, authenticated, service_role;`);
    await setupLectureRealtime(db);
    const migrations = new URL('../../supabase/migrations/', import.meta.url);
    for (const filename of (await readdir(migrations)).sort()) {
      if (filename.endsWith('.sql')) await db.exec(await readFile(new URL(filename, migrations), 'utf8'));
    }
    const [owner, other, account, course, item, externalClass, material] = Array.from({ length: 7 }, () => randomUUID());
    await db.query('insert into auth.users (id) values ($1),($2)', [owner, other]);
    await db.query(`insert into public.connected_accounts (id,user_id,provider,provider_user_id,connection_status,environment)
      values ($1,$2,'simulated_lms','native-fixture','connected','development')`, [account, owner]);
    await db.query(`insert into public.courses (id,user_id,provider,connected_account_id,external_course_id,name,stale)
      values ($1,$2,'simulated_lms',$3,$4,'Networking',false)`, [course, owner, account, externalClass]);
    await db.query(`insert into public.academic_items (id,user_id,course_id,provider,connected_account_id,external_id,type,title,stale,provider_metadata)
      values ($1,$2,$3,'simulated_lms',$4,$5,'resource','Routing guide',false,$6)`, [item, owner, course, account, material,
      { materialId: material, mimeType: 'application/pdf', sha256: 'a'.repeat(64), version: 1 }]);
    const call = async (action, args = {}, user = owner) => (await db.query('select public.kyu_ai_knowledge($1,$2,$3) result', [action, user, args])).rows[0].result;
    const discover = { accountId: account, namespace: 'disposable-coursebridge' };
    const vectorValue = [1, ...Array(383).fill(0)];
    const query = { courseId: course, query: 'routing', vector: vectorValue, model: 'test-only' };
    await db.exec('set role service_role');
    await call('discover', discover);
    await call('discover', discover);
    assert.equal(await call('claim', { ownerIds: [other], hashes: ['a'.repeat(64)] }), null);
    assert.equal(await call('claim', { ownerIds: [owner], hashes: ['b'.repeat(64)] }), null);
    const lease = await call('claim');
    assert.equal(lease.itemId, item);
    assert.equal(await call('claim'), null);
    const finish = { jobId: lease.jobId, leaseId: lease.leaseId, itemId: item, model: 'test-only', parser: 'test', chunker: 'test', chunks: [
      { sequence: 0, location: { page: 1 }, text: 'Routing chooses the longest prefix.', vector: vectorValue },
    ] };
    assert.deepEqual(await call('finish', finish), { accepted: true });
    assert.equal((await call('retrieve', query))[0].location.page, 1);
    assert.deepEqual(await call('retrieve', query, other), []);
    const lexical = { courseId: course, query: 'How does routing choose a prefix?' };
    assert.equal((await call('retrieve_lexical', lexical))[0].itemId, item);
    assert.deepEqual(await call('retrieve_lexical', lexical, other), []);
    assert.deepEqual(await call('retrieve_lexical', { ...lexical, query: 'orchid' }), []);
    assert.equal(await call('citation', { itemId: item }, other), null);
    assert.equal((await call('citation', { itemId: item })).materialId, material);
    const [{ sourceId }] = await call('lookup', { courseId: course });
    const backfill = { provider: 'simulated_lms', ownerIds: [owner], courseIds: [externalClass], hashes: [],
      model: 'nvidia:nvidia/nemotron-3.5-embed-1b:2048', dimensions: 2048 };
    assert.deepEqual(await call('enqueue_embedding_space', { ...backfill, ownerIds: [other] }, null), { eligible: 0, pending: 0, queued: 0 });
    assert.deepEqual(await call('enqueue_embedding_space', backfill, null), { eligible: 1, pending: 1, queued: 1 });
    assert.deepEqual(await call('enqueue_embedding_space', backfill, null), { eligible: 1, pending: 1, queued: 0 });
    assert.equal((await call('retrieve', query)).length, 1);
    const candidate = await call('claim');
    assert.notEqual(candidate.jobId, lease.jobId);
    assert.equal(candidate.operation, 'reembed');
    const reusable = await call('reuse_chunks', { jobId: candidate.jobId, leaseId: candidate.leaseId, itemId: item });
    assert.equal(reusable.chunks[0].text, finish.chunks[0].text);
    const wide = [1, ...Array(2047).fill(0)];
    assert.deepEqual(await call('finish', { ...finish, jobId: candidate.jobId, leaseId: candidate.leaseId,
      model: backfill.model, dimensions: 2048, chunks: [{ ...finish.chunks[0], vector: wide }] }), { accepted: true });
    assert.equal((await call('retrieve', { ...query, model: backfill.model, dimensions: 2048, vector: wide })).length, 1);
    assert.deepEqual(await call('enqueue_embedding_space', backfill, null), { eligible: 1, pending: 0, queued: 0 });
    assert.equal((await call('retrieve', query)).length, 1, 'another embedding space remains available until cutover');
    assert.deepEqual(await call('retrieve', { ...query, model: 'nvidia:test:2048' }), []);
    await db.exec('reset role');
    await db.query("update public.academic_items set provider_metadata = provider_metadata || $2::jsonb where id=$1",
      [item, { version: 2, sha256: 'b'.repeat(64) }]);
    await db.exec('set role service_role');
    await call('discover', discover);
    assert.deepEqual(await call('retrieve', query), [], 'the prior document revision stops serving immediately');
    assert.deepEqual(await call('retrieve_lexical', lexical), [], 'lexical search also excludes the replaced revision');
    assert.equal(await call('claim_coursebridge_pdf', { ownerIds: [owner], courseIds: [randomUUID()] }), null);
    const replacement = await call('claim_coursebridge_pdf', { ownerIds: [owner], courseIds: [externalClass] });
    assert.equal(replacement.hash, 'b'.repeat(64));
    await db.exec('reset role');
    await db.query('update public.courses set stale=true where id=$1', [course]);
    await db.exec('set role service_role');
    assert.deepEqual(await call('finish', { ...finish, jobId: replacement.jobId, leaseId: replacement.leaseId }), { accepted: false });
    assert.equal(await call('citation', { itemId: item }), null);
    await call('delete', { sourceId });
    await call('discover', discover);
    assert.equal(await call('claim'), null);
    assert.deepEqual(await call('retrieve', query), []);
    assert.equal(await call('citation', { itemId: item }), null);
    await db.exec('reset role');
    const [googleAccount, googleCourse] = [randomUUID(), randomUUID()];
    await db.query(`insert into public.connected_accounts (id,user_id,provider,provider_user_id,connection_status,environment)
      values ($1,$2,'google_classroom','google-fixture','read_only','development')`, [googleAccount, owner]);
    await db.query(`insert into public.courses (id,user_id,provider,connected_account_id,external_course_id,name,stale)
      values ($1,$2,'google_classroom',$3,'42','Discrete Mathematics',false)`, [googleCourse, owner, googleAccount]);
    const classroom = { accountId: googleAccount, completed: [{ courseId: '42', kind: 'material' }], materials: [
      { key: 'material:post:drive_id', courseId: '42', title: 'Lecture PDF', state: 'permission_required', hash: 'c'.repeat(64) },
    ] };
    await db.exec('set role service_role');
    const olderScan = await call('begin_google_discovery', { accountId: googleAccount });
    Object.assign(classroom, await call('begin_google_discovery', { accountId: googleAccount }));
    assert.deepEqual(await call('discover_google', classroom), { accepted: true });
    assert.deepEqual(await call('discover_google', { ...classroom, ...olderScan, materials: [] }), { accepted: false });
    assert.equal(await call('claim_google', { ownerIds: [other], courseIds: ['42'] }), null);
    assert.equal(await call('claim_google', { ownerIds: [owner], courseIds: ['43'] }), null);
    const googleLease = await call('claim_google', { ownerIds: [owner], courseIds: ['42'] });
    assert.equal(googleLease.materialId, '42:material:post:drive_id');
    assert.deepEqual(await call('finish', { ...finish, jobId: googleLease.jobId, leaseId: googleLease.leaseId, itemId: googleLease.itemId }), { accepted: true });
    await call('discover_google', classroom);
    assert.equal(await call('claim_google', { ownerIds: [owner], courseIds: ['42'] }), null);
    assert.equal((await call('lookup', { courseId: googleCourse })).length, 1);
    assert.equal((await call('retrieve', { ...query, courseId: googleCourse }))[0].itemId, googleLease.itemId);
    assert.equal(await call('citation', { itemId: googleLease.itemId }, other), null);
    assert.equal((await call('citation', { itemId: googleLease.itemId })).provider, 'google_classroom');
    await call('discover_google', { ...classroom, materials: classroom.materials.map(({ hash, ...material }) => ({ ...material, defer: true })) });
    assert.equal((await call('citation', { itemId: googleLease.itemId })).provider, 'google_classroom');
    await call('discover_google', { ...classroom, materials: [] });
    assert.equal(await call('citation', { itemId: googleLease.itemId }), null);
    assert.deepEqual(await call('retrieve', { ...query, courseId: googleCourse }), []);
    const activity = {
      ...classroom,
      completed: [{ courseId: '42', kind: 'assignment' }],
      materials: [{ ...classroom.materials[0], key: 'assignment:activity:drive_id' }],
    };
    await call('discover_google', activity);
    const activityLease = await call('claim_google', { ownerIds: [owner], courseIds: ['42'] });
    assert.equal(activityLease?.materialId, '42:assignment:activity:drive_id');
    assert.deepEqual(await call('finish', { ...finish, jobId: activityLease.jobId, leaseId: activityLease.leaseId, itemId: activityLease.itemId }), { accepted: true });
    assert.equal((await call('retrieve', { ...query, courseId: googleCourse }))[0].itemId, activityLease.itemId);
    await call('discover_google', { ...activity, materials: [] });
    assert.equal(await call('citation', { itemId: activityLease.itemId }), null);
    await db.exec('reset role; set role authenticated');
    await assert.rejects(call('retrieve', query), { code: '42501' });
  } finally { await db.close(); }
});
