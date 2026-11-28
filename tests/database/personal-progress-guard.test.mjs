import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const A = randomUUID();
const B = randomUUID();
const googleAccA = randomUUID();
const simAccA = randomUUID();
const googleCourseA = randomUUID();
const simCourseA = randomUUID();
const googleItemA = randomUUID();
const googleResourceA = randomUUID();
const simItemA = randomUUID();
const personalItemA = randomUUID();

const migrations = [
  '20261107143000_m1_foundation.sql',
  '20261108110000_m3a_google_oauth.sql',
  '20261110120000_m2_personal_tasks.sql',
  '20261110130000_m2_nonretryable_conflicts.sql',
  '20261110150000_m3a_google_read_sync.sql',
  '20261111120000_m3a_google_submission_pilot.sql',
  '20261112120000_m3b_simulated_lms_provider.sql',
  '20261128040000_personal_task_attachments.sql',
  '20261128090000_classroom_partial_snapshot_freshness.sql',
  '20261128100000_kyu_stabilization_wave1_resources_and_progress.sql',
];

test('Wave 1 personal-progress guard, historical state preservation, and topic/family RLS', async (t) => {
  const pg = new PGlite();
  async function root() { await pg.exec('reset role'); }
  async function asUser(id) {
    await root();
    await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
    await pg.exec(id ? 'set role authenticated' : 'set role anon');
  }

  try {
    await pg.exec(
      "create role anon; create role authenticated; create role service_role bypassrls; " +
      "create schema auth; grant usage on schema auth,public to anon,authenticated,service_role; " +
      "create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}'); " +
      "create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$; " +
      "grant execute on function auth.uid() to public;",
    );

    // Apply pre-Wave-1 migrations first so we can seed historical provider progress rows.
    for (const file of migrations.slice(0, -1)) {
      await pg.exec(await readFile(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'));
    }

    await pg.query('insert into auth.users(id) values ($1), ($2)', [A, B]);
    await pg.query(
      "insert into public.connected_accounts(id, user_id, provider, provider_user_id, connection_status) values " +
      "($1, $3, 'google_classroom', 'g-a', 'read_only'), ($2, $3, 'simulated_lms', 's-a', 'connected')",
      [googleAccA, simAccA, A],
    );
    await pg.query(
      "insert into public.courses(id, user_id, connected_account_id, provider, external_course_id, name, stale) values " +
      "($1, $3, $4, 'google_classroom', 'gc1', 'CS 101', false), ($2, $3, $5, 'simulated_lms', 'sc1', 'NET 101', false)",
      [googleCourseA, simCourseA, A, googleAccA, simAccA],
    );
    await pg.query(
      "insert into public.academic_items(id, user_id, course_id, connected_account_id, provider, external_id, type, title, provider_metadata, stale) values " +
      "($1, $4, $5, $6, 'google_classroom', '[\"gc1\",\"w1\"]', 'assignment', 'Google Lab', '{}', false), " +
      "($2, $4, $7, $8, 'simulated_lms', 'assignment:s1', 'assignment', 'CB Lab', '{\"mode\":\"simulation\"}', false), " +
      "($3, $4, null, null, 'personal', null, 'personal_task', 'Personal Study', '{}', false)",
      [googleItemA, simItemA, personalItemA, A, googleCourseA, googleAccA, simCourseA, simAccA],
    );
    await pg.query(
      "insert into public.personal_task_states(user_id, item_id, progress, completed_at, progress_version) values " +
      "($1, $2, 'done', '2026-11-10T01:00:00Z', 3), " +
      "($1, $3, 'done', '2026-11-10T02:00:00Z', 2), " +
      "($1, $4, 'todo', null, 1)",
      [A, googleItemA, simItemA, personalItemA],
    );

    // Apply Wave 1 migration on top of populated historical data.
    await pg.exec(await readFile(new URL('../../supabase/migrations/' + migrations.at(-1), import.meta.url), 'utf8'));

    // Also add a Google resource item with NO personal_task_states row to verify LEFT JOIN in snapshot.
    await pg.query(
      "insert into public.academic_items(id, user_id, course_id, connected_account_id, provider, external_id, type, title, provider_metadata, stale) values " +
      "($1, $2, $3, $4, 'google_classroom', 'material:gc1:m1', 'resource', 'Syllabus PDF', '{}', false)",
      [googleResourceA, A, googleCourseA, googleAccA],
    );

    await t.test('historical personal_task_states survive intact and resource rows project via LEFT JOIN', async () => {
      await asUser(A);
      const snap = (await pg.query('select public.m3a_academic_snapshot() as v')).rows[0].v;
      const gItem = snap.providerItems.find((i) => i.id === googleItemA);
      const sItem = snap.providerItems.find((i) => i.id === simItemA);
      const rItem = snap.providerItems.find((i) => i.id === googleResourceA);
      assert.equal(gItem.progress, 'done');
      assert.equal(gItem.version, 3);
      assert.equal(sItem.progress, 'done');
      assert.equal(sItem.version, 2);
      assert.equal(rItem.type, 'resource');
      assert.equal(rItem.progress, 'todo');
    });

    await t.test('authenticated & anon cannot mutate provider progress via RPC or direct personal_task_states DML', async () => {
      await asUser(A);
      await assert.rejects(pg.query("select public.m3a_set_provider_progress($1, 3, 'todo')", [googleItemA]), { code: '42501' });
      await assert.rejects(pg.query("select public.m3a_set_provider_progress($1, 2, 'todo')", [simItemA]), { code: '42501' });

      // Direct INSERT into personal_task_states for provider resource fails RLS / trigger.
      await assert.rejects(
        pg.query("insert into public.personal_task_states(user_id, item_id, progress, completed_at) values ($1, $2, 'done', now())", [A, googleResourceA]),
        { code: '42501' },
      );

      // Direct UPDATE/DELETE on existing provider personal_task_states rows updates/deletes 0 rows (RLS blocks).
      const upd = await pg.query("update public.personal_task_states set progress='todo', completed_at=null where item_id=$1 returning item_id", [googleItemA]);
      assert.equal(upd.rows.length, 0);
      const del = await pg.query("delete from public.personal_task_states where item_id=$1 returning item_id", [simItemA]);
      assert.equal(del.rows.length, 0);

      // Verify historical rows are still 'done'.
      await root();
      const states = (await pg.query('select item_id, progress from public.personal_task_states where item_id = any($1) order by item_id', [[googleItemA, simItemA]])).rows;
      assert.equal(states.length, 2);
      assert.ok(states.every((row) => row.progress === 'done'));

      await asUser(null);
      await assert.rejects(pg.query("select public.m3a_set_provider_progress($1, 3, 'todo')", [googleItemA]), { code: '42501' });
    });

    await t.test('personal tasks remain writable via m2_* RPCs and direct RLS; CourseBridge confirmation still works', async () => {
      await asUser(A);
      const created = (await pg.query("select public.m2_create_personal_task($1, 'Extra reading', 'Chapter 1', '2026-11-20', 'normal', 'todo', $2) as v", [randomUUID(), googleCourseA])).rows[0].v;
      const toggled = (await pg.query("select public.m2_set_personal_progress($1, 1, 'done') as v", [created.id])).rows[0].v;
      assert.equal(toggled.progress, 'done');
      assert.equal(toggled.version, 2);

      // Direct personal_task_states update for personal task remains permitted for owner.
      const direct = await pg.query("update public.personal_task_states set priority='high' where item_id=$1 returning priority", [personalItemA]);
      assert.equal(direct.rows[0].priority, 'high');

      // CourseBridge service_role confirmation still works cleanly.
      await root();
      await pg.exec('set role service_role');
      const confirmed = (await pg.query(
        "select public.kyu_simulated_lms_submission('confirm', $1, $2, $3) as v",
        [A, simItemA, { submissionId: randomUUID(), state: 'turned_in' }],
      )).rows[0].v;
      assert.equal(confirmed.confirmed, true);
    });

    await t.test('integration restricts upload to the validated server path and restores owner cascade delete', async () => {
      await root();
      await pg.exec(await readFile(new URL('../../supabase/migrations/20261128130000_integration_attachment_boundaries.sql', import.meta.url), 'utf8'));
      const privileges = (await pg.query(`
        select has_table_privilege('authenticated', 'public.personal_task_attachments', 'INSERT') as direct_insert,
          has_column_privilege('authenticated', 'public.personal_task_attachments', 'content_base64', 'SELECT') as direct_content,
          has_function_privilege('authenticated', 'public.m2_add_validated_task_attachment(uuid,uuid,uuid,text,text,integer,text)', 'EXECUTE') as direct_rpc
      `)).rows[0];
      assert.deepEqual(privileges, { direct_insert: false, direct_content: false, direct_rpc: false });
      const args = [A, personalItemA, randomUUID(), 'notes.txt', 'text/plain', 3, 'YWJj'];
      const add = async params => (await pg.query('select public.m2_add_validated_task_attachment($1,$2,$3,$4,$5,$6,$7) as v', params)).rows[0].v;
      await pg.exec('set role service_role');
      assert.equal(await add([B, ...args.slice(1)]), null);
      assert.equal(await add([A, googleItemA, ...args.slice(2)]), null);
      const saved = await add(args);
      assert.equal(saved.attachments.length, 1);
      assert.equal(saved.attachments[0].content_base64, undefined);
      assert.deepEqual(await add(args), saved);
      await assert.rejects(add([...args.slice(0, -1), 'eHl6']), { code: 'PT409' });

      await asUser(B);
      assert.equal((await pg.query('select public.m2_get_personal_task_attachment($1, $2) as v',
        [personalItemA, saved.attachments[0].id])).rows[0].v, null);
      await asUser(A);
      await assert.rejects(pg.query('select public.m2_delete_personal_task($1, $2)', [personalItemA, saved.version - 1]), { code: 'PT409' });
      assert.equal((await pg.query('select public.m2_delete_personal_task($1, $2) as v', [personalItemA, saved.version])).rows[0].v, true);
      await root();
      assert.equal((await pg.query('select id from public.personal_task_attachments where item_id = $1', [personalItemA])).rows.length, 0);
    });

    await t.test('course_topics and course_sync_families enforce owner read-only RLS and safe topic deletion', async () => {
      await root();
      const topicId = randomUUID();
      await pg.query(
        "insert into public.course_topics(id, user_id, course_id, connected_account_id, provider, external_topic_id, name, stale) values " +
        "($1, $2, $3, $4, 'google_classroom', 'top1', 'Unit 1', false)",
        [topicId, A, googleCourseA, googleAccA],
      );
      await pg.query("update public.academic_items set topic_id = $1 where id = $2", [topicId, googleItemA]);
      await pg.query(
        "insert into public.course_sync_families(course_id, user_id, connected_account_id, family, status) values " +
        "($1, $2, $3, 'topics', 'complete')",
        [googleCourseA, A, googleAccA],
      );

      await asUser(A);
      assert.equal((await pg.query('select id from public.course_topics')).rows.length, 1);
      assert.equal((await pg.query('select family from public.course_sync_families')).rows.length, 1);
      await assert.rejects(pg.query("update public.course_topics set name='Hacked'"), { code: '42501' });
      await assert.rejects(pg.query("delete from public.course_sync_families"), { code: '42501' });

      await asUser(B);
      assert.equal((await pg.query('select id from public.course_topics')).rows.length, 0);
      assert.equal((await pg.query('select family from public.course_sync_families')).rows.length, 0);

      // Deleting a topic sets academic_items.topic_id = null without deleting the item.
      await root();
      await pg.query('delete from public.course_topics where id = $1', [topicId]);
      const itemRow = (await pg.query('select id, topic_id from public.academic_items where id = $1', [googleItemA])).rows[0];
      assert.equal(itemRow.id, googleItemA);
      assert.equal(itemRow.topic_id, null);
    });
  } finally {
    await pg.close();
  }
});
