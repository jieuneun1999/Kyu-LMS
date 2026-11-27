import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID, createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const A = randomUUID(), B = randomUUID(), studentA = randomUUID(), courseX = randomUUID(), asg1 = randomUUID(), asg2 = randomUUID(), mat1 = randomUUID(), ann1 = randomUUID(), sub1 = randomUUID();
const hash = (s) => createHash('sha256').update(s).digest('hex');
const pg = new PGlite();
async function root() { await pg.exec('reset role'); }
async function service() { await root(); await pg.exec('set role service_role'); }
async function role(id) { await root(); await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [id ?? '']); await pg.exec(id ? 'set role authenticated' : 'set role anon'); }
async function conn(action, owner, args = {}) { return (await pg.query('select public.kyu_simulated_lms_connection($1,$2,$3) as r', [action, owner, args])).rows[0].r; }
async function sync(action, owner, account, args = {}) { return (await pg.query('select public.kyu_simulated_lms_sync($1,$2,$3,$4) as r', [action, owner, account, args])).rows[0].r; }
async function submission(action, owner, item, args = {}) { return (await pg.query('select public.kyu_simulated_lms_submission($1,$2,$3,$4) as r', [action, owner, item, args])).rows[0].r; }

const course = { externalId: courseX, name: 'Networking Fundamentals', code: 'NET101', section: 'BSIT 2A', mode: 'simulation', style: 'teams_style', webUrl: 'http://127.0.0.1:3555/student/classes/x' };
const assignment = (id, changes = {}) => ({ externalId: `assignment:${id}`, courseExternalId: courseX, type: 'assignment', title: 'Static Routing Laboratory', description: 'Configure routes.', dueAt: '2026-11-16T15:59:00Z', sourceUrl: null, metadata: { mode: 'simulation', style: 'teams_style', webUrl: 'http://127.0.0.1:3555/student/assignments/' + id }, ...changes });
const material = { externalId: `resource:${mat1}`, courseExternalId: courseX, type: 'resource', title: 'Routing Fundamentals.pdf', description: '', dueAt: null, sourceUrl: null, metadata: { mode: 'simulation', category: 'pdf', version: 1 } };
const announcement = { externalId: `announcement:${ann1}`, courseExternalId: courseX, type: 'announcement', title: 'Lab schedule', description: 'Tuesday and Thursday.', dueAt: null, sourceUrl: null, metadata: { mode: 'simulation' } };
const batch = (runId, changes = {}) => ({ runId, courses: [course], items: [assignment(asg1), assignment(asg2, { title: 'Topology Report' }), material, announcement], submissions: [], ...changes });

test('M3B simulated_lms provider: additive schema, private connection, atomic sync and honest receipts', async t => {
  await pg.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth,public to anon,authenticated,service_role; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant execute on function auth.uid() to public;");
  for (const file of ['20261107143000_m1_foundation.sql', '20261108110000_m3a_google_oauth.sql', '20261110120000_m2_personal_tasks.sql', '20261110130000_m2_nonretryable_conflicts.sql', '20261110150000_m3a_google_read_sync.sql', '20261111120000_m3a_google_submission_pilot.sql', '20261112120000_m3b_simulated_lms_provider.sql', '20261128090000_classroom_partial_snapshot_freshness.sql', '20261128100000_kyu_stabilization_wave1_resources_and_progress.sql', '20261128110000_kyu_stabilization_wave2_sync_and_entitlement.sql']) {
    await pg.exec(await readFile(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'));
  }
  for (const owner of [A, B]) await pg.query('insert into auth.users(id) values($1)', [owner]);

  let account, version, run, item1, item2;
  await t.test('connection: state is single-use, save binds the CourseBridge student, read returns ciphertext only to service role', async () => {
    await service();
    const state = hash('state-a');
    const flow = await conn('begin', A, { state_hash: state, ciphertext: 'sealed-verifier' });
    assert.ok(flow.flow_id);
    assert.equal(await conn('consume', A, { state_hash: hash('wrong') }), null);
    const consumed = await conn('consume', A, { state_hash: state });
    assert.equal(consumed.ciphertext, 'sealed-verifier');
    assert.equal(await conn('consume', A, { state_hash: state }), null, 'state replay rejected');
    assert.equal(await conn('save', A, { flow_id: flow.flow_id, ciphertext: 'sealed-tokens', student_id: 'not-a-uuid', scopes: [] }), null);
    account = (await conn('save', A, { flow_id: flow.flow_id, ciphertext: 'sealed-tokens', student_id: studentA, display_name: 'Alex Reyes', scopes: ['coursework.read', 'submissions.write'] })).account_id;
    assert.ok(account);
    const read = await conn('read', A);
    assert.equal(read.ciphertext, 'sealed-tokens'); assert.equal(read.student_id, studentA); assert.equal(read.status, 'connected');
    version = read.version;
    const refreshed = await conn('refresh', A, { version, ciphertext: 'sealed-tokens-2' });
    assert.ok(refreshed.version); assert.notEqual(refreshed.version, version);
    assert.equal(await conn('refresh', A, { version, ciphertext: 'stale' }), null, 'old credential generation rejected');
    version = refreshed.version;
    await root();
    const row = (await pg.query('select provider, environment from public.connected_accounts where id=$1', [account])).rows[0];
    assert.deepEqual(row, { provider: 'simulated_lms', environment: 'development' });
    await role(A);
    await assert.rejects(pg.query('select * from kyu_private.simulated_lms_connections'), { code: '42501' });
    await assert.rejects(conn('read', A), { code: '42501' });
  });

  await t.test('sync: lease, upsert of courses/assignments/materials/announcements, deadline edit keeps the same Kyu item', async () => {
    await service();
    assert.equal(await sync('begin', A, account, { version: randomUUID() }), null);
    run = (await sync('begin', A, account, { version })).runId;
    assert.ok(run);
    assert.deepEqual(await sync('begin', A, account, { version }), { busy: true });
    const done = await sync('finish', A, account, batch(run));
    assert.equal(done.status, 'succeeded'); assert.equal(done.courseCount, 1); assert.equal(done.itemCount, 4);
    await root();
    const items = (await pg.query("select id, external_id, type, provider, due_at, source_url from public.academic_items where connected_account_id=$1 order by external_id", [account])).rows;
    assert.equal(items.length, 4);
    assert.ok(items.every((i) => i.provider === 'simulated_lms' && i.source_url === null));
    item1 = items.find((i) => i.external_id === `assignment:${asg1}`).id;
    item2 = items.find((i) => i.external_id === `assignment:${asg2}`).id;
    await service();
    run = (await sync('begin', A, account, { version })).runId;
    await sync('finish', A, account, batch(run, { items: [assignment(asg1, { dueAt: '2026-11-20T15:59:00Z' }), material, announcement] }));
    await root();
    const after = (await pg.query('select id, due_at, stale from public.academic_items where connected_account_id=$1 order by external_id', [account])).rows;
    assert.equal(after.length, 4, 'no duplicate after deadline edit');
    const edited = after.find((i) => i.id === item1);
    assert.equal(new Date(edited.due_at).toISOString(), '2026-11-20T15:59:00.000Z'); assert.equal(edited.stale, false);
    assert.equal(after.find((i) => i.id === item2).stale, true, 'missing assignment becomes stale, not deleted');
  });

  await t.test('sync: invalid row rolls back the whole batch; failure keeps prior data', async () => {
    await service();
    run = (await sync('begin', A, account, { version })).runId;
    await assert.rejects(sync('finish', A, account, batch(run, { items: [assignment(asg1, { title: 'Renamed' }), assignment(asg2, { sourceUrl: 'http://127.0.0.1:3555/x' })] })), { code: '22023' });
    await root();
    assert.equal((await pg.query('select title from public.academic_items where id=$1', [item1])).rows[0].title, 'Static Routing Laboratory');
    await service();
    assert.deepEqual(await sync('begin', A, account, { version }), { busy: true }, 'lease stays held until the adapter reports failure');
    assert.deepEqual(await sync('fail', A, account, { runId: run, code: 'PROVIDER_UNAVAILABLE' }), { status: 'failed' });
    await root();
    const acc = (await pg.query('select sync_state, last_sync_error from public.connected_accounts where id=$1', [account])).rows[0];
    assert.deepEqual(acc, { sync_state: 'failed', last_sync_error: 'PROVIDER_UNAVAILABLE' });
  });

  await t.test('honesty: simulated rows can never carry an official state; Google rows cannot carry simulated fields', async () => {
    await root();
    await assert.rejects(pg.query("insert into public.provider_submissions(user_id,item_id,provider,provider_submission_id,official_state,last_verified_at,submitted_at,simulated_state) values($1,$2,'simulated_lms',$3,'submitted',now(),now(),'turned_in')", [A, item1, sub1]), { code: '23514' });
    await assert.rejects(pg.query("insert into public.provider_submissions(user_id,item_id,provider,provider_submission_id,official_state,last_verified_at) values($1,$2,'simulated_lms',$3,'unknown',now())", [A, item1, sub1]), { code: '23514' });
  });

  await t.test('receipt: confirm only after readback; later sync keeps confirmation while still turned in, clears it on unsubmit', async () => {
    await service();
    assert.equal(await submission('context', B, item1), null, 'other owner cannot address the item');
    const ctx = await submission('context', A, item1);
    assert.equal(ctx.externalId, `assignment:${asg1}`); assert.equal(ctx.status, 'connected');
    assert.equal(await submission('confirm', A, item1, { submissionId: 'bad', state: 'turned_in' }), null);
    const confirmed = await submission('confirm', A, item1, { submissionId: sub1, state: 'turned_in' });
    assert.equal(confirmed.confirmed, true);
    run = (await sync('begin', A, account, { version })).runId;
    await sync('finish', A, account, batch(run, { submissions: [{ submissionId: sub1, assignmentExternalId: asg1, state: 'returned', feedback: { comment: 'Good work', points: 45, maxPoints: 50 } }] }));
    await root();
    let row = (await pg.query('select official_state, simulated_state, simulation_confirmed_at, simulated_feedback from public.provider_submissions where item_id=$1', [item1])).rows[0];
    assert.equal(row.official_state, 'unknown'); assert.equal(row.simulated_state, 'returned'); assert.ok(row.simulation_confirmed_at);
    assert.equal(row.simulated_feedback.comment, 'Good work');
    await service();
    run = (await sync('begin', A, account, { version })).runId;
    await sync('finish', A, account, batch(run, { submissions: [{ submissionId: sub1, assignmentExternalId: asg1, state: 'assigned' }] }));
    await root();
    row = (await pg.query('select simulated_state, simulation_confirmed_at from public.provider_submissions where item_id=$1', [item1])).rows[0];
    assert.deepEqual(row, { simulated_state: 'assigned', simulation_confirmed_at: null });
  });

  await t.test('snapshot and progress: owner sees simulated items with observation; other users and anon see nothing', async () => {
    await role(A);
    const snap = (await pg.query('select public.m3a_academic_snapshot() as v')).rows[0].v;
    const mine = snap.providerItems.find((i) => i.id === item1);
    assert.equal(mine.provider, 'simulated_lms'); assert.equal(mine.type, 'assignment'); assert.equal(mine.simulated.state, 'assigned'); assert.equal(mine.simulated.officialState, 'unknown');
    assert.ok(snap.courses.some((c) => c.provider === 'simulated_lms' && c.provider_metadata.style === 'teams_style'));
    await assert.rejects(pg.query("select public.m3a_set_provider_progress($1,1,'done')", [item1]), { code: '42501' });
    await assert.rejects(pg.query('select public.kyu_simulated_lms_sync($1,$2,$3,$4)', ['begin', A, account, {}]), { code: '42501' });
    await role(B);
    const other = (await pg.query('select public.m3a_academic_snapshot() as v')).rows[0].v;
    assert.deepEqual(other.providerItems, []); assert.deepEqual(other.courses, []);
    await assert.rejects(pg.query("select public.m3a_set_provider_progress($1,2,'todo')", [item1]), { code: '42501' });
    await role(null);
    await assert.rejects(pg.query('select public.kyu_simulated_lms_submission($1,$2,$3,$4)', ['context', A, item1, {}]), { code: '42501' });
  });

  await t.test('Wave 2: scheduler claim, leaseId heartbeat/decoupling, watermark, and structured rejection', async () => {
    await root();
    await pg.query("update public.connected_accounts set next_sync_at = now() - interval '1 minute' where id=$1", [account]);
    await service();
    const claimed = (await pg.query("select public.kyu_sync_claim_due_account('cb-worker', 180, array['simulated_lms']) as v")).rows[0].v;
    assert.equal(claimed.accountId, account);
    assert.equal(claimed.provider, 'simulated_lms');
    assert.ok(claimed.leaseId);
    assert.equal((await sync('heartbeat', A, account, { runId: claimed.runId, leaseId: claimed.leaseId, leaseSeconds: 200 })).ok, true);
    assert.deepEqual(await sync('heartbeat', A, account, { runId: claimed.runId, leaseId: randomUUID() }), { rejected: 'LEASE_EXPIRED' });
    const done = await sync('finish', A, account, batch(claimed.runId, { leaseId: claimed.leaseId, trigger: 'scheduled', syncWatermark: { cursor: 'v2' } }));
    assert.equal(done.status, 'succeeded');
    await root();
    const acc = (await pg.query('select last_sync_trigger, sync_watermark, consecutive_failures from public.connected_accounts where id=$1', [account])).rows[0];
    assert.equal(acc.last_sync_trigger, 'scheduled');
    assert.equal(acc.sync_watermark.cursor, 'v2');
    assert.equal(acc.consecutive_failures, 0);
  });

  await t.test('disconnect clears credentials; sync is refused afterwards', async () => {
    await service();
    const out = await conn('disconnect', A);
    assert.equal(out.disconnected, true); assert.equal(out.ciphertext, 'sealed-tokens-2'); assert.equal(out.student_id, studentA);
    assert.equal(await conn('read', A), null);
    assert.equal(await sync('begin', A, account, { version }), null);
    await root();
    assert.equal((await pg.query('select count(*)::int as n from public.academic_items where connected_account_id=$1', [account])).rows[0].n, 4, 'synced records retained, marked via account status');
  });
});
