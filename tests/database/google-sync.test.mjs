import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const A = randomUUID(), B = randomUUID(), accountA = randomUUID(), accountB = randomUUID();
const versions = new Map([[A, randomUUID()], [B, randomUUID()]]);
const pg = new PGlite();
async function root() { await pg.exec('reset role'); }
async function role(id) { await root(); await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? '']); await pg.exec(id ? 'set role authenticated' : 'set role anon'); }
async function rpc(action, owner = A, account = accountA, args = {}) { return (await pg.query('select public.kyu_google_sync($1,$2,$3,$4) as result', [action, owner, account, args])).rows[0].result; }
async function begin(owner = A, account = accountA) { await root(); await pg.exec('set role service_role'); return rpc('begin', owner, account, { version: versions.get(owner) }); }
const course = { externalId: 'c1', name: 'Database Systems', section: 'BSIT 2A', state: 'ACTIVE', sourceUrl: 'https://classroom.google.com/c/abc', createdAt: null, updatedAt: null };
const item = { externalId: '["c1","w1"]', courseExternalId: 'c1', workId: 'w1', title: 'Normalization lab', description: 'Find functional dependencies.', workType: 'ASSIGNMENT', dueAt: '2026-11-17T15:59:00Z', sourceUrl: 'https://classroom.google.com/c/abc/a/def/details', createdAt: '2026-11-10T01:00:00Z', updatedAt: '2026-11-10T02:00:00Z', submission: null };
const batch = (runId, changes = {}) => ({ runId, courses: [course], items: [item], completedCourseIds: ['c1'], issues: [], ...changes });

test('G2 forward migration, atomic service-only sync and separate student progress', async t => {
  try {
    await pg.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth,public to anon,authenticated,service_role; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant execute on function auth.uid() to public;");
    for (const file of ['20261107143000_m1_foundation.sql','20261108110000_m3a_google_oauth.sql','20261110120000_m2_personal_tasks.sql','20261110130000_m2_nonretryable_conflicts.sql','20261110150000_m3a_google_read_sync.sql','20261111120000_m3a_google_submission_pilot.sql','20261112120000_m3b_simulated_lms_provider.sql','20261128090000_classroom_partial_snapshot_freshness.sql']) await pg.exec(await readFile(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'));
    for (const [owner, account] of [[A, accountA], [B, accountB]]) {
      await pg.query('insert into auth.users(id) values($1)', [owner]);
      await pg.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id,connection_status) values($1,$2,'google_classroom',$3,'read_only')", [account, owner, owner]);
      await pg.query("insert into kyu_private.google_connections(user_id,account_id,token_ciphertext,version) values($1,$2,'encrypted-test-only',$3)", [owner, account, versions.get(owner)]);
    }
    let canonical, realCourse, personal;
    await t.test('wrong account/generation are rejected; a second lease is busy; successful batch initializes stable records', async () => {
      await root(); await pg.exec('set role service_role');
      assert.equal(await rpc('begin', A, accountB, { version: versions.get(A) }), null);
      assert.equal(await rpc('begin', A, accountA, { version: randomUUID() }), null);
      const lease = await begin(); assert.ok(lease.runId);
      assert.deepEqual(await rpc('begin', A, accountA, { version: versions.get(A) }), { busy: true });
      const result = await rpc('finish', A, accountA, batch(lease.runId));
      assert.equal(result.status, 'succeeded'); assert.equal(result.canSubmit, false); assert.ok(result.syncedAt);
      await root(); canonical = (await pg.query('select id from public.academic_items where connected_account_id=$1', [accountA])).rows[0].id;
      realCourse = (await pg.query('select id from public.courses where connected_account_id=$1', [accountA])).rows[0].id;
    });
    await t.test('student progress persists independently, personal task course links survive teacher updates, same ID without duplicates', async () => {
      await role(A);
      personal = (await pg.query("select public.m2_create_personal_task($1,'Review lab','Private notes','2026-11-18','high','todo',$2) as value", [randomUUID(), realCourse])).rows[0].value;
      const done = (await pg.query("select public.m3a_set_provider_progress($1,1,'done') as value", [canonical])).rows[0].value;
      assert.equal(done.progress, 'done'); assert.equal(done.version, 2);
      const lease = await begin(); await rpc('finish', A, accountA, batch(lease.runId, { items: [{ ...item, title: '🎓'.repeat(3000), description: 'd'.repeat(30000), dueAt: '2026-11-20T15:59:00Z' }] }));
      await role(A);
      const rows = (await pg.query('select a.id,a.title,s.progress,s.completed_at,s.progress_version from public.academic_items a join public.personal_task_states s on s.item_id=a.id where a.connected_account_id=$1', [accountA])).rows;
      assert.equal(rows.length, 1); assert.equal(rows[0].id, canonical); assert.equal(Array.from(rows[0].title).length, 3000); assert.equal(rows[0].progress, 'done'); assert.equal(rows[0].progress_version, 2); assert.equal(new Date(rows[0].completed_at).getTime(), new Date(done.completed_at).getTime());
      assert.equal((await pg.query('select public.m2_task_json($1) as value', [personal.id])).rows[0].value.course_id, realCourse);
      const snapshot = (await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value;
      assert.equal(snapshot.providerItems[0].id, canonical); assert.equal(snapshot.providerItems[0].progress, 'done'); assert.equal(snapshot.tasks[0].id, personal.id);
      await assert.rejects(pg.query("select public.m3a_set_provider_progress($1,1,'todo')", [canonical]), { code: 'PT409' });
      await assert.rejects(pg.query("update public.academic_items set title=repeat('x',301) where id=$1", [personal.id]), { code: '23514' });
    });
    await t.test('B and anonymous cannot call privileged sync or inspect A; provider content remains student read-only', async () => {
      await role(B); assert.equal((await pg.query('select id from public.academic_items where id=$1', [canonical])).rows.length, 0);
      assert.deepEqual((await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value.providerItems, []);
      assert.equal((await pg.query("select public.m3a_set_provider_progress($1,1,'done') as value", [canonical])).rows[0].value, null);
      await assert.rejects(rpc('begin'), { code: '42501' });
      await role(A); assert.equal((await pg.query("update public.academic_items set title='Tamper' where id=$1 returning id", [canonical])).rows.length, 0);
      await assert.rejects(pg.query("insert into public.academic_items(user_id,course_id,connected_account_id,provider,external_id,type,title) values($1,$2,$3,'google_classroom','forged','assignment','Forged')", [A, realCourse, accountA]), { code: '42501' });
      await role(null); await assert.rejects(rpc('begin'), { code: '42501' });
    });
    await t.test('same external IDs for B remain separate and cross-owner FK association is rejected', async () => {
      const lease = await begin(B, accountB); await rpc('finish', B, accountB, batch(lease.runId));
      await root(); const other = (await pg.query('select id from public.academic_items where connected_account_id=$1', [accountB])).rows[0].id;
      assert.notEqual(other, canonical);
      await assert.rejects(pg.query('update public.academic_items set course_id=$1 where id=$2', [realCourse, other]), { code: '23503' });
    });
    await t.test('partial/failed/missing/archived reads retain records and progress without advancing success time', async () => {
      await root(); const last = (await pg.query('select last_sync_at from public.connected_accounts where id=$1', [accountA])).rows[0].last_sync_at;
      let lease = await begin(); const partial = await rpc('finish', A, accountA, batch(lease.runId, { items: [], completedCourseIds: [], issues: [{ courseId: 'c1', code: 'FORBIDDEN' }] }));
      assert.equal(partial.status, 'partial'); assert.equal(partial.syncedAt, null);
      await root(); assert.equal((await pg.query('select stale from public.academic_items where id=$1', [canonical])).rows[0].stale, true);
      assert.equal(new Date((await pg.query('select last_sync_at from public.connected_accounts where id=$1', [accountA])).rows[0].last_sync_at).getTime(), new Date(last).getTime());
      lease = await begin(); await rpc('fail', A, accountA, { runId: lease.runId });
      lease = await begin(); await rpc('finish', A, accountA, batch(lease.runId, { courses: [{ ...course, state: 'ARCHIVED' }], items: [], completedCourseIds: [] }));
      await root(); assert.equal((await pg.query('select progress from public.personal_task_states where item_id=$1', [canonical])).rows[0].progress, 'done');
      assert.equal((await pg.query('select stale from public.courses where id=$1', [realCourse])).rows[0].stale, true);
    });
    await t.test('a failed teaching-course read does not make successfully refreshed student rows stale', async () => {
      const lease = await begin();
      const submittedAt = '2026-11-10T01:15:00.000Z';
      const result = await rpc('finish', A, accountA, batch(lease.runId, {
        courses: [{ ...course, classroomRole: 'student', ownerId: 'owner-1' }],
        items: [{ ...item, submission: { id: 's1', state: 'RETURNED', submittedAt } }],
        issues: [{ courseId: null, code: 'FORBIDDEN' }],
      }));
      assert.equal(result.status, 'partial');
      await role(A);
      const snapshot = (await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value;
      assert.equal(snapshot.courses[0].stale, false);
      assert.equal(snapshot.providerItems[0].stale, false);
      assert.equal(snapshot.courses[0].provider_metadata.ownerId, 'owner-1');
      assert.equal(snapshot.providerItems[0].provider_metadata.submission.submittedAt, submittedAt);
      const disconnected = await begin();
      await rpc('fail', A, accountA, { runId: disconnected.runId });
      await role(A);
      const afterFailure = (await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value;
      assert.equal(afterFailure.courses[0].stale, true);
      assert.equal(afterFailure.providerItems[0].stale, true);
    });
    await t.test('invalid later row rolls back earlier writes and timestamps atomically', async () => {
      const lease = await begin();
      await assert.rejects(rpc('finish', A, accountA, batch(lease.runId, { courses: [{ ...course, name: 'Must roll back' }], items: [item, { ...item, workId: 'w2', externalId: '["c1","w2"]', title: '' }] })), { code: '23514' });
      await root(); assert.equal((await pg.query('select name from public.courses where id=$1', [realCourse])).rows[0].name, course.name);
      await pg.exec('set role service_role'); await rpc('fail', A, accountA, { runId: lease.runId });
    });
    await t.test('disconnect or credential-generation change rejects an in-flight result', async () => {
      const lease = await begin(); await root(); await pg.query('update kyu_private.google_connections set version=$1 where user_id=$2', [randomUUID(), A]);
      await pg.exec('set role service_role'); assert.equal(await rpc('finish', A, accountA, batch(lease.runId)), null);
      await root(); await pg.query("update public.connected_accounts set connection_status='not_connected' where id=$1", [accountA]); await pg.exec('set role service_role'); assert.equal(await rpc('finish', A, accountA, batch(lease.runId)), null);
    });
  } finally { await pg.close(); }
});
