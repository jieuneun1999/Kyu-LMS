import { setupLectureRealtime } from "../helpers/lecture-realtime-sandbox.mjs";
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';

test('submission migration contains privileged writes and recovers the same attempt without changing personal progress', async t => {
  const db = new PGlite({ extensions: { vector } });
  const owner = randomUUID(), other = randomUUID(), account = randomUUID(), item = randomUUID(), course = randomUUID();
  const version = randomUUID(), sub = '123456';
  const args = { version, sub };
  const rpc = async (action, extra = {}, user = owner) => (await db.query(
    'select public.kyu_google_submission($1,$2,$3,$4,$5) as value',
    [action, user, item, account, { ...args, ...extra }],
  )).rows[0].value;
  try {
    await db.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth,public to anon,authenticated,service_role; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant execute on function auth.uid() to public;");
    await setupLectureRealtime(db);
    const migrations = new URL('../../supabase/migrations/', import.meta.url);
    for (const file of (await readdir(migrations)).filter(name => name.endsWith('.sql')).sort()) {
      await db.exec(await readFile(new URL(file, migrations), 'utf8'));
    }
    for (const user of [owner, other]) await db.query('insert into auth.users(id) values($1)', [user]);
    await db.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id,connection_status,scopes) values($1,$2,'google_classroom',$3,'read_only',$4)", [account, owner, sub, [
      'https://www.googleapis.com/auth/classroom.coursework.me', 'https://www.googleapis.com/auth/drive.file',
    ]]);
    await db.query("insert into kyu_private.google_connections(user_id,account_id,token_ciphertext,version) values($1,$2,'fixture',$3)", [owner, account, version]);
    await db.query("insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name) values($1,$2,$3,'google_classroom','123','Pilot')", [course, owner, account]);
    await db.query("insert into public.academic_items(id,user_id,course_id,connected_account_id,provider,external_id,type,title) values($1,$2,$3,$4,'google_classroom','work','assignment','Pilot')", [item, owner, course, account]);
    await db.query("insert into public.personal_task_states(user_id,item_id,progress,completed_at) values($1,$2,'done',now())", [owner, item]);
    await db.exec('set role service_role');
    const id = 'drive_123';
    const file = { id, name: 'lab.pdf', mime: 'application/pdf', size: 100, hash: 'a'.repeat(64) };
    const observe = (state, attachmentIds, extra = {}) => rpc('observe', {
      state, attachmentIds, submissionId: 'submission_123', verifiedAt: new Date().toISOString(), ...extra,
    });

    await t.test('wrong owner, subject, credential version and concurrent requests are blocked', async () => {
      assert.equal(await rpc('claim', {}, other), null);
      assert.equal(await rpc('claim', { sub: 'different' }), null);
      assert.equal(await rpc('claim', { version: randomUUID() }), null);
      const { lease } = await rpc('claim');
      assert.ok(lease);
      assert.deepEqual(await rpc('claim'), { busy: true });
      assert.deepEqual(await observe('CREATED', []), { busy: true });
      assert.equal(await rpc('reserve', { ...file, lease: randomUUID() }), null);
      assert.equal((await rpc('reserve', { ...file, lease })).driveId, id);
      assert.equal(await rpc('reserve', { ...file, id: 'other_drive', lease }), null);
      assert.equal((await rpc('uploaded', { lease })).resource, 'uploaded');
      assert.equal((await rpc('release', { lease })).resource, 'uploaded');
    });

    await t.test('uncertain attachment and turn in reconcile only on independent observed state', async () => {
      let { lease } = await rpc('claim');
      assert.equal((await rpc('mark', { lease, operation: 'attach' })).pending, true);
      assert.equal(await rpc('mark', { lease, operation: 'attach' }), null);
      await rpc('release', { lease });
      assert.equal((await observe('CREATED', [])).pending, true);
      assert.equal((await observe('CREATED', [id])).resource, 'attached');
      assert.equal((await rpc('inspect')).pending, false);
      ({ lease } = await rpc('claim'));
      await rpc('mark', { lease, operation: 'turn_in' });
      await rpc('release', { lease });
      assert.equal((await observe('CREATED', [id])).pending, true);
      assert.equal((await observe('RECLAIMED_BY_STUDENT', [id])).pending, true);
      assert.equal((await observe('TURNED_IN', [id])).pending, false);
      await db.exec('reset role');
      assert.equal((await db.query('select count(*)::int as count from public.submission_resources')).rows[0].count, 1);
      await db.exec('set role service_role');
      const stale = await observe('CREATED', [], { verifiedAt: new Date(Date.now() - 1000).toISOString() });
      assert.deepEqual(stale, { superseded: true });
      await db.exec('reset role');
      const [saved] = (await db.query('select official_state,google_state,submitted_at from public.provider_submissions')).rows;
      assert.equal(saved.google_state, 'TURNED_IN');
      assert.equal(saved.official_state, 'submitted');
      assert.ok(saved.submitted_at);
      await observe('RETURNED', [id]);
      assert.equal((await db.query('select official_state from public.provider_submissions')).rows[0].official_state, 'returned');
      await observe('RECLAIMED_BY_STUDENT', [id]);
      assert.equal((await db.query('select google_state from public.provider_submissions')).rows[0].google_state, 'RECLAIMED_BY_STUDENT');
      assert.equal((await db.query('select progress from public.personal_task_states')).rows[0].progress, 'done');
    });

    await t.test('browser roles cannot mutate provider receipts or see another student’s records', async () => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [other]);
      await db.exec('set role authenticated');
      assert.deepEqual((await db.query('select id from public.provider_submissions')).rows, []);
      await assert.rejects(rpc('claim'), { code: '42501' });
      await assert.rejects(db.query('select drive_id from kyu_private.google_submission_slots'), { code: '42501' });
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [owner]);
      await db.exec('set role authenticated');
      assert.equal((await db.query('select google_state from public.provider_submissions')).rows[0].google_state, 'RECLAIMED_BY_STUDENT');
      await assert.rejects(db.exec("update public.provider_submissions set google_state='TURNED_IN'"), { code: '42501' });
    });
  } finally {
    await db.close();
  }
});
