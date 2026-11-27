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
      materials: [{ ...classroom.materials[0], key: 'assignment:activity:assignment_drive_id', hash: 'd'.repeat(64) }],
    };
    await call('discover_google', activity);
    const activityLease = await call('claim_google', { ownerIds: [owner], courseIds: ['42'] });
    assert.equal(activityLease?.materialId, '42:assignment:activity:assignment_drive_id');
    assert.deepEqual(await call('finish', { ...finish, jobId: activityLease.jobId, leaseId: activityLease.leaseId, itemId: activityLease.itemId }), { accepted: true });
    assert.equal((await call('retrieve', { ...query, courseId: googleCourse }))[0].itemId, activityLease.itemId);
    await call('discover_google', { ...activity, materials: [] });
    assert.equal(await call('citation', { itemId: activityLease.itemId }), null);

    // Wave 2: OOP canonical reuse across two students without re-embedding, plus single-student revocation.
    await db.exec('reset role');
    const [studentBAcc, studentBCourse] = [randomUUID(), randomUUID()];
    await db.query(`insert into public.connected_accounts (id,user_id,provider,provider_user_id,connection_status,scopes,environment)
      values ($1,$2,'google_classroom','google-student-b','read_only',ARRAY['https://www.googleapis.com/auth/drive.readonly'],'development')`, [studentBAcc, other]);
    await db.query(`insert into public.courses (id,user_id,provider,connected_account_id,external_course_id,name,stale)
      values ($1,$2,'google_classroom',$3,'99','Object-Oriented Programming',false)`, [studentBCourse, other, studentBAcc]);
    await db.exec('set role service_role');
    const oopHash = 'e'.repeat(64);
    const oopScanA = await call('begin_google_discovery', { accountId: googleAccount });
    await call('discover_google', {
      accountId: googleAccount,
      scanId: oopScanA.scanId,
      completed: [{ courseId: '42', kind: 'material' }],
      materials: [{ key: 'material:oop_post_a:oop_drive_id', courseId: '42', title: 'OOP Encapsulation.pdf', state: 'permission_required', hash: oopHash }],
    });
    // Unscoped claim_google works without ownerIds/courseIds pilot lists.
    const oopLease = await call('claim_google', {});
    assert.equal(oopLease.driveFileId, 'oop_drive_id');
    assert.equal(oopLease.postKind, 'material');
    assert.equal(oopLease.postId, 'oop_post_a');
    assert.deepEqual(await call('finish', {
      jobId: oopLease.jobId, leaseId: oopLease.leaseId, itemId: oopLease.itemId,
      model: 'nvidia:nvidia/nemotron-3.5-embed-1b:2048', dimensions: 2048,
      parser: 'kyu-documents-v1', chunker: 'kyu-structure-v1',
      chunks: [{ sequence: 0, location: { page: 2 }, text: 'Encapsulation hides internal invariants behind methods.', vector: wide }],
    }), { accepted: true });

    // Student B discovers the same Drive file & SHA-256 in their own enrolled OOP course.
    const oopScanB = await call('begin_google_discovery', { accountId: studentBAcc }, other);
    assert.deepEqual(await call('discover_google', {
      accountId: studentBAcc,
      scanId: oopScanB.scanId,
      completed: [{ courseId: '99', kind: 'material' }],
      materials: [
        { key: 'material:oop_post_b:oop_drive_id', courseId: '99', title: 'OOP Encapsulation.pdf', state: 'permission_required', hash: oopHash },
        { key: 'material:oop_post_b:no_perm_file', courseId: '99', title: 'Locked Notes.pdf', state: 'awaiting_permission' },
      ],
    }, other), { accepted: true });
    assert.equal(await call('claim_google', {}), null, 'reused 2048d canonical source must not queue duplicate ingestion job');

    const bDiag = await call('course_diagnostics', { courseId: studentBCourse }, other);
    assert.equal(bDiag.counts.indexed, 1);
    assert.equal(bDiag.counts.awaitingPermission, 1);

    const bHits = await call('retrieve', {
      courseId: studentBCourse, query: 'encapsulation invariants',
      model: 'nvidia:nvidia/nemotron-3.5-embed-1b:2048', dimensions: 2048, vector: wide,
    }, other);
    assert.equal(bHits.length, 1);
    assert.equal(bHits[0].accountId, studentBAcc);
    assert.equal(bHits[0].externalCourse, '99');
    assert.equal(bHits[0].driveFileId, 'oop_drive_id');
    assert.equal(bHits[0].postId, 'oop_post_b');
    const bLex = await call('retrieve_lexical', { courseId: studentBCourse, query: 'encapsulation' }, other);
    assert.equal(bLex.length, 1);
    assert.equal(bLex[0].itemId, bHits[0].itemId);
    const bCit = await call('citation', { itemId: bHits[0].itemId }, other);
    assert.equal(bCit.accountId, studentBAcc);
    assert.equal(bCit.externalCourse, '99');

    // Revoke ONLY Student B's entitlement; Student A keeps serving from the canonical index.
    assert.deepEqual(await call('revoke_google_access', { itemId: bHits[0].itemId, state: 'inaccessible', failureCode: 'FORBIDDEN' }, other), { revoked: 1 });
    assert.deepEqual(await call('retrieve', {
      courseId: studentBCourse, query: 'encapsulation invariants',
      model: 'nvidia:nvidia/nemotron-3.5-embed-1b:2048', dimensions: 2048, vector: wide,
    }, other), []);
    assert.deepEqual(await call('retrieve_lexical', { courseId: studentBCourse, query: 'encapsulation' }, other), []);
    assert.equal(await call('citation', { itemId: bHits[0].itemId }, other), null);
    const bDiagAfter = await call('course_diagnostics', { courseId: studentBCourse }, other);
    assert.equal(bDiagAfter.counts.indexed, 0);
    assert.equal(bDiagAfter.counts.inaccessible, 1);

    const aHits = await call('retrieve', {
      courseId: googleCourse, query: 'encapsulation invariants',
      model: 'nvidia:nvidia/nemotron-3.5-embed-1b:2048', dimensions: 2048, vector: wide,
    }, owner);
    assert.equal(aHits.length, 1, 'canonical index remains intact for still-entitled Student A');
    assert.equal((await call('citation', { itemId: aHits[0].itemId }, owner)).driveFileId, 'oop_drive_id');
    await db.exec('reset role; set role authenticated');
    await assert.rejects(call('retrieve', query), { code: '42501' });
  } finally { await db.close(); }
});
