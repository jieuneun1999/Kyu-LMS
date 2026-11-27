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
    for (const file of ['20261107143000_m1_foundation.sql','20261108110000_m3a_google_oauth.sql','20261110120000_m2_personal_tasks.sql','20261110130000_m2_nonretryable_conflicts.sql','20261110150000_m3a_google_read_sync.sql','20261111120000_m3a_google_submission_pilot.sql','20261112120000_m3b_simulated_lms_provider.sql','20261128090000_classroom_partial_snapshot_freshness.sql','20261128100000_kyu_stabilization_wave1_resources_and_progress.sql','20261128110000_kyu_stabilization_wave2_sync_and_entitlement.sql']) await pg.exec(await readFile(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'));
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
    await t.test('historical student progress survives syncs, provider progress RPC is blocked, personal task course links survive updates', async () => {
      await root();
      const historicalDoneAt = '2026-11-11T08:00:00.000Z';
      await pg.query("update public.personal_task_states set progress='done', completed_at=$2, progress_version=2 where item_id=$1", [canonical, historicalDoneAt]);
      await role(A);
      personal = (await pg.query("select public.m2_create_personal_task($1,'Review lab','Private notes','2026-11-18','high','todo',$2) as value", [randomUUID(), realCourse])).rows[0].value;
      await assert.rejects(pg.query("select public.m3a_set_provider_progress($1,2,'todo')", [canonical]), { code: '42501' });
      const lease = await begin(); await rpc('finish', A, accountA, batch(lease.runId, { items: [{ ...item, title: '🎓'.repeat(3000), description: 'd'.repeat(30000), dueAt: '2026-11-20T15:59:00Z' }] }));
      await role(A);
      const rows = (await pg.query('select a.id,a.title,s.progress,s.completed_at,s.progress_version from public.academic_items a join public.personal_task_states s on s.item_id=a.id where a.connected_account_id=$1', [accountA])).rows;
      assert.equal(rows.length, 1); assert.equal(rows[0].id, canonical); assert.equal(Array.from(rows[0].title).length, 3000); assert.equal(rows[0].progress, 'done'); assert.equal(rows[0].progress_version, 2); assert.equal(new Date(rows[0].completed_at).getTime(), new Date(historicalDoneAt).getTime());
      assert.equal((await pg.query('select public.m2_task_json($1) as value', [personal.id])).rows[0].value.course_id, realCourse);
      const snapshot = (await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value;
      assert.equal(snapshot.providerItems[0].id, canonical); assert.equal(snapshot.providerItems[0].progress, 'done'); assert.equal(snapshot.tasks[0].id, personal.id);
      await assert.rejects(pg.query("update public.academic_items set title=repeat('x',301) where id=$1", [personal.id]), { code: '23514' });
    });
    await t.test('B and anonymous cannot call privileged sync or inspect A; provider content remains student read-only', async () => {
      await role(B); assert.equal((await pg.query('select id from public.academic_items where id=$1', [canonical])).rows.length, 0);
      assert.deepEqual((await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value.providerItems, []);
      await assert.rejects(pg.query("select public.m3a_set_provider_progress($1,1,'done')", [canonical]), { code: '42501' });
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
    await t.test('Wave 1: course section/role, enrollmentCode strip, topics/materials/announcements, per-family completeness, and submission preservation', async () => {
      await root();
      const restoredVersion = randomUUID();
      versions.set(A, restoredVersion);
      await pg.query("update public.connected_accounts set connection_status='read_only' where id=$1", [accountA]);
      await pg.query('update kyu_private.google_connections set version=$1 where user_id=$2', [restoredVersion, A]);
      await pg.query('delete from kyu_private.google_sync_leases where account_id=$1', [accountA]);
      const lease = await begin();
      const submittedAt = '2026-11-12T04:30:00.000Z';
      const observedAt = new Date(Date.now() + 5000).toISOString();
      const richBatch = {
        runId: lease.runId,
        courses: [
          { ...course, classroomRole: 'student', enrollmentCode: 'SECRET123' },
          { externalId: 'c2', name: 'Taught Course', section: 'BSCS 3-B', state: 'ACTIVE', classroomRole: 'teacher', sourceUrl: 'https://classroom.google.com/c/taught', createdAt: null, updatedAt: null },
        ],
        topics: [{ externalId: 't1', courseExternalId: 'c1', name: 'Week 1: Relational Model', updatedAt: '2026-11-10T01:00:00Z' }],
        items: [
          {
            ...item,
            topicId: 't1',
            maxPoints: 100,
            attachments: [{ kind: 'drive_file', externalId: 'df1', title: 'Lab Spec.pdf', url: 'https://drive.google.com/file/d/df1/view' }],
            submission: { id: 'sub1', state: 'TURNED_IN', late: false, submittedAt, observedAt, assignedGrade: 95, alternateLink: 'https://classroom.google.com/c/abc/a/def/submissions/sub1' },
          },
          {
            externalId: '["c1","q1"]', courseExternalId: 'c1', workId: 'q1', topicId: 't1',
            title: 'Quick check-in', description: 'Pick one normal form.', workType: 'MULTIPLE_CHOICE_QUESTION',
            dueAt: null, sourceUrl: 'https://classroom.google.com/c/abc/a/q1/details',
            createdAt: '2026-11-10T03:00:00Z', updatedAt: '2026-11-10T03:00:00Z', submission: null,
          },
        ],
        materials: [
          {
            materialId: 'm1', courseExternalId: 'c1', topicId: 't1', title: 'Normalization Slides',
            description: 'Lecture deck', sourceUrl: 'https://classroom.google.com/c/abc/m/m1/details',
            attachments: [{ kind: 'link', title: 'External reference', url: 'https://example.edu/norm' }],
            createdAt: '2026-11-10T04:00:00Z', updatedAt: '2026-11-10T04:00:00Z',
          },
        ],
        announcements: [
          {
            announcementId: 'a1', courseExternalId: 'c1', description: 'Midterm review on Friday\nBring notes.',
            sourceUrl: 'https://classroom.google.com/c/abc/p/a1',
            attachments: [{ kind: 'youtube', title: 'Review video', url: 'https://www.youtube.com/watch?v=123' }],
            createdAt: '2026-11-10T05:00:00Z', updatedAt: '2026-11-10T05:00:00Z',
          },
        ],
        familyStatuses: [
          { courseExternalId: 'c1', family: 'course_work', status: 'complete' },
          { courseExternalId: 'c1', family: 'student_submissions', status: 'complete' },
          { courseExternalId: 'c1', family: 'materials', status: 'complete' },
          { courseExternalId: 'c1', family: 'announcements', status: 'complete' },
          { courseExternalId: 'c1', family: 'topics', status: 'complete' },
          { courseExternalId: 'c2', family: 'course_work', status: 'missing_scope', errorCode: 'FORBIDDEN' },
        ],
        completedCourseIds: ['c1', 'c2'],
        issues: [],
      };
      const done = await rpc('finish', A, accountA, richBatch);
      assert.equal(done.status, 'succeeded');

      await root();
      const c1Row = (await pg.query("select code, section, course_state, classroom_role, provider_metadata from public.courses where connected_account_id=$1 and external_course_id='c1'", [accountA])).rows[0];
      assert.equal(c1Row.code, null, 'raw Classroom section is not stuffed into courses.code');
      assert.equal(c1Row.section, 'BSIT 2A');
      assert.equal(c1Row.course_state, 'ACTIVE');
      assert.equal(c1Row.classroom_role, 'student');
      assert.equal('enrollmentCode' in c1Row.provider_metadata, false, 'enrollmentCode must be stripped');

      const subRow = (await pg.query("select official_state, google_state, submitted_at, late, assigned_grade from public.provider_submissions where item_id=$1", [canonical])).rows[0];
      assert.equal(subRow.official_state, 'submitted');
      assert.equal(subRow.google_state, 'TURNED_IN');
      assert.equal(new Date(subRow.submitted_at).toISOString(), submittedAt);
      assert.equal(subRow.late, false);
      assert.equal(Number(subRow.assigned_grade), 95);

      await role(A);
      const snap = (await pg.query('select public.m3a_academic_snapshot() as value')).rows[0].value;
      const c1Snap = snap.courses.find(c => c.external_course_id === 'c1' || c.section === 'BSIT 2A');
      assert.equal(c1Snap.topics.length, 1);
      assert.equal(c1Snap.resource_families.materials.status, 'complete');
      assert.ok(snap.providerItems.some(i => i.type === 'activity' && i.subtype === 'MULTIPLE_CHOICE_QUESTION' && i.topic_name === 'Week 1: Relational Model'));
      assert.ok(snap.providerItems.some(i => i.type === 'resource' && i.attachments.length === 1));
      assert.ok(snap.providerItems.some(i => i.type === 'announcement' && i.title === 'Midterm review on Friday'));

      // Now simulate failed student_submissions + failed materials/announcements: prior evidence & resources stay preserved and fresh.
      const lease2 = await begin();
      const partialRes = await rpc('finish', A, accountA, {
        runId: lease2.runId,
        courses: [{ ...course, classroomRole: 'student' }],
        topics: [],
        items: [{ ...item, topicId: 't1', submission: null }],
        materials: [],
        announcements: [],
        familyStatuses: [
          { courseExternalId: 'c1', family: 'course_work', status: 'complete' },
          { courseExternalId: 'c1', family: 'student_submissions', status: 'failed', errorCode: 'UNAVAILABLE' },
          { courseExternalId: 'c1', family: 'materials', status: 'failed', errorCode: 'UNAVAILABLE' },
          { courseExternalId: 'c1', family: 'announcements', status: 'missing_scope', errorCode: 'FORBIDDEN' },
          { courseExternalId: 'c1', family: 'topics', status: 'failed', errorCode: 'UNAVAILABLE' },
        ],
        completedCourseIds: ['c1'],
        issues: [{ courseId: 'c1', code: 'UNAVAILABLE' }],
      });
      assert.equal(partialRes.status, 'partial');

      await root();
      const preservedItem = (await pg.query("select provider_metadata from public.academic_items where id=$1", [canonical])).rows[0];
      assert.equal(preservedItem.provider_metadata.submission.state, 'TURNED_IN', 'failed studentSubmissions must not erase prior submission metadata');
      const preservedSub = (await pg.query("select google_state, submitted_at from public.provider_submissions where item_id=$1", [canonical])).rows[0];
      assert.equal(preservedSub.google_state, 'TURNED_IN');
      const preservedMat = (await pg.query("select stale from public.academic_items where connected_account_id=$1 and type='resource'", [accountA])).rows[0];
      assert.equal(preservedMat.stale, false, 'failed materials read must not mark prior materials stale');
      const preservedAnn = (await pg.query("select stale from public.academic_items where connected_account_id=$1 and type='announcement'", [accountA])).rows[0];
      assert.equal(preservedAnn.stale, false, 'missing_scope announcements read must not mark prior announcements stale');
      const preservedTopic = (await pg.query("select stale from public.course_topics where connected_account_id=$1", [accountA])).rows[0];
      assert.equal(preservedTopic.stale, false, 'failed topics read must not mark prior topics stale');
    });
    await t.test('Wave 2: topicId support, null submitted_at on TURNED_IN without history, leaseId decoupling, heartbeat, and skip-locked due claim', async () => {
      await root();
      // 1. TURNED_IN without submittedAt + GoogleTopic shape { externalId: '["c1","t2"]', topicId: 't2' }
      const lease = await begin();
      assert.ok(lease.leaseId);
      const hb = await rpc('heartbeat', A, accountA, { runId: lease.runId, leaseId: lease.leaseId, leaseSeconds: 240 });
      assert.equal(hb.ok, true);
      // Rotate credential version mid-sync: leaseId caller MUST still succeed!
      const nextVer = randomUUID();
      versions.set(A, nextVer);
      await root();
      await pg.query('update kyu_private.google_connections set version=$1 where user_id=$2', [nextVer, A]);
      await pg.exec('set role service_role');
      const done = await rpc('finish', A, accountA, {
        runId: lease.runId,
        leaseId: lease.leaseId,
        trigger: 'manual',
        syncWatermark: { lastCourseWorkAt: '2026-11-28T01:00:00Z' },
        courses: [{ ...course, classroomRole: 'student' }],
        topics: [{ externalId: '["c1","t2"]', courseExternalId: 'c1', topicId: 't2', name: 'Week 2: Joins', updatedAt: '2026-11-12T00:00:00Z' }],
        items: [{
          ...item, topicId: 't2',
          submission: { id: 'sub-no-history', state: 'TURNED_IN', late: false, observedAt: new Date(Date.now() + 10000).toISOString(), submittedAt: null },
        }],
        familyStatuses: [
          { courseExternalId: 'c1', family: 'course_work', status: 'complete' },
          { courseExternalId: 'c1', family: 'student_submissions', status: 'complete' },
          { courseExternalId: 'c1', family: 'topics', status: 'complete' },
        ],
        completedCourseIds: ['c1'],
        issues: [],
      });
      assert.equal(done.status, 'succeeded');

      await root();
      const subRow = (await pg.query("select official_state, google_state, submitted_at from public.provider_submissions where item_id=$1", [canonical])).rows[0];
      assert.equal(subRow.official_state, 'submitted');
      assert.equal(subRow.google_state, 'TURNED_IN');
      assert.equal(subRow.submitted_at, null, 'TURNED_IN without submissionHistory must keep submitted_at null instead of faking sync time');
      const topicRow = (await pg.query("select external_topic_id from public.course_topics where connected_account_id=$1 and external_topic_id='t2'", [accountA])).rows[0];
      assert.equal(topicRow.external_topic_id, 't2');

      // 2. Wrong/expired leaseId returns structured rejection object.
      await pg.exec('set role service_role');
      assert.deepEqual(await rpc('heartbeat', A, accountA, { runId: lease.runId, leaseId: randomUUID() }), { rejected: 'LEASE_EXPIRED' });

      // 3. kyu_sync_claim_due_account claims due accounts in LRU order and respects next_sync_at.
      await root();
      await pg.query("update public.connected_accounts set next_sync_at = now() + interval '1 hour', last_attempt_at = now() where id=$1", [accountA]);
      await pg.query("update public.connected_accounts set next_sync_at = now() - interval '1 minute', last_attempt_at = null where id=$1", [accountB]);
      await pg.exec('set role service_role');
      const claimed1 = (await pg.query("select public.kyu_sync_claim_due_account('worker-1', 180, array['google_classroom']) as v")).rows[0].v;
      assert.equal(claimed1.accountId, accountB);
      assert.ok(claimed1.runId);
      assert.ok(claimed1.leaseId);
      assert.equal((await pg.query("select public.kyu_sync_claim_due_account('worker-2', 180, array['google_classroom']) as v")).rows[0].v, null);

      // 4. Fail with preserveFreshness + expireConnection updates consecutive_failures & expires connection cleanly.
      const failRes = await rpc('fail', B, accountB, {
        runId: claimed1.runId, leaseId: claimed1.leaseId, code: 'RECONNECT_REQUIRED', expireConnection: true, preserveFreshness: true,
      });
      assert.equal(failRes.status, 'failed');
      await root();
      const bAcc = (await pg.query('select connection_status, consecutive_failures, next_sync_at from public.connected_accounts where id=$1', [accountB])).rows[0];
      assert.equal(bAcc.connection_status, 'expired');
      assert.equal(bAcc.consecutive_failures, 1);
      assert.equal(bAcc.next_sync_at, null);
    });
  } finally { await pg.close(); }
});
