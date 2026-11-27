import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const A = 'a1000000-1111-4000-8000-000000000001';
const B = 'b1000000-1111-4000-8000-000000000002';

const bootstrapSQL = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  grant usage on schema auth, public to anon, authenticated, service_role;
  create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$
    select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), nullif(current_setting('request.jwt.claims', true), '')::jsonb->>'sub')::uuid
  $$;
  grant execute on function auth.uid() to public;
`;

const pg = new PGlite();

async function root() {
  await pg.exec('reset role');
}

async function user(id) {
  await root();
  await pg.query("select set_config('request.jwt.claim.sub', $1, false)", [id ?? '']);
  await pg.exec(id ? 'set role authenticated' : 'set role anon');
}

async function rpc(name, args) {
  const placeholders = args.map((_, i) => '$' + (i + 1)).join(',');
  return (await pg.query(`select public.${name}(${placeholders}) as value`, args)).rows[0].value;
}

test('personal task attachments enforce RLS, metadata projection, limits, and cascade delete', async (t) => {
  try {
    await pg.exec(bootstrapSQL);
    for (const file of [
      '20261107143000_m1_foundation.sql',
      '20261108110000_m3a_google_oauth.sql',
      '20261110120000_m2_personal_tasks.sql',
      '20261110130000_m2_nonretryable_conflicts.sql',
      '20261110150000_m3a_google_read_sync.sql',
      '20261112120000_m3b_simulated_lms_provider.sql',
      '20261128040000_personal_task_attachments.sql',
    ]) {
      await pg.exec(await readFile(new URL('../../supabase/migrations/' + file, import.meta.url), 'utf8'));
    }

    for (const [id, name] of [[A, 'A'], [B, 'B']]) {
      await pg.query(
        'insert into auth.users(id, email, raw_user_meta_data) values($1, $2, $3)',
        [id, `${name}@example.invalid`, JSON.stringify({ full_name: name })]
      );
    }

    await user(A);
    const task = await rpc('m2_create_personal_task', [
      randomUUID(),
      'Upload lab screenshots',
      'Attach router output and notes',
      '2026-11-30',
      'normal',
      'todo',
      null,
    ]);
    assert.deepEqual(task.attachments, []);

    const samplePngBase64 = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).toString('base64');
    const req1 = randomUUID();

    await t.test('owner uploads attachment idempotently and snapshot reflects metadata without base64', async () => {
      const updated = await rpc('m2_add_personal_task_attachment', [
        task.id,
        req1,
        'topology.png',
        'image/png',
        8,
        samplePngBase64,
      ]);
      assert.equal(updated.attachments.length, 1);
      assert.equal(updated.attachments[0].file_name, 'topology.png');
      assert.equal(updated.attachments[0].mime_type, 'image/png');
      assert.equal(updated.attachments[0].size_bytes, 8);
      assert.equal('content_base64' in updated.attachments[0], false);

      const replay = await rpc('m2_add_personal_task_attachment', [
        task.id,
        req1,
        'topology.png',
        'image/png',
        8,
        samplePngBase64,
      ]);
      assert.equal(replay.attachments.length, 1);

      const snapshot = await rpc('m3a_academic_snapshot', []);
      const snapTask = snapshot.tasks.find((item) => item.id === task.id);
      assert.equal(snapTask.attachments.length, 1);
      assert.equal(snapTask.attachments[0].file_name, 'topology.png');

      const downloaded = await rpc('m2_get_personal_task_attachment', [task.id, updated.attachments[0].id]);
      assert.equal(downloaded.content_base64, samplePngBase64);
    });

    await t.test('other users and anon cannot read, add, or delete owner attachments', async () => {
      const current = await rpc('m2_task_json', [task.id]);
      const attId = current.attachments[0].id;

      await user(B);
      assert.equal(await rpc('m2_get_personal_task_attachment', [task.id, attId]), null);
      assert.equal(
        await rpc('m2_add_personal_task_attachment', [task.id, randomUUID(), 'hijack.txt', 'text/plain', 3, 'YWJj']),
        null
      );
      assert.equal(await rpc('m2_delete_personal_task_attachment', [task.id, attId]), null);

      await user(null);
      await assert.rejects(() => rpc('m2_get_personal_task_attachment', [task.id, attId]));
    });

    await t.test('rejects unsupported MIME, oversized payloads, and >10 attachments per task', async () => {
      await user(A);
      await assert.rejects(
        () => rpc('m2_add_personal_task_attachment', [task.id, randomUUID(), 'xss.svg', 'image/svg+xml', 5, 'PHN2Zz4='])
      );
      await assert.rejects(
        () => rpc('m2_add_personal_task_attachment', [task.id, randomUUID(), 'huge.bin', 'text/plain', 5242881, 'YWJj'])
      );

      for (let i = 2; i <= 10; i++) {
        await rpc('m2_add_personal_task_attachment', [
          task.id,
          randomUUID(),
          `note-${i}.txt`,
          'text/plain',
          4,
          Buffer.from(`f-${i}`).toString('base64'),
        ]);
      }
      await assert.rejects(
        () => rpc('m2_add_personal_task_attachment', [task.id, randomUUID(), 'extra.txt', 'text/plain', 4, 'Zm91cg==']),
        (err) => err.code === '22023'
      );
    });

    await t.test('deleting individual attachment and cascading parent task delete both work', async () => {
      await user(A);
      const before = await rpc('m2_task_json', [task.id]);
      assert.equal(before.attachments.length, 10);

      const afterOneDelete = await rpc('m2_delete_personal_task_attachment', [task.id, before.attachments[0].id]);
      assert.equal(afterOneDelete.attachments.length, 9);

      const deletedTask = await rpc('m2_delete_personal_task', [task.id, afterOneDelete.version]);
      assert.equal(deletedTask, true);

      await root();
      const remaining = (
        await pg.query('select count(*)::int as cnt from public.personal_task_attachments where item_id = $1', [task.id])
      ).rows[0].cnt;
      assert.equal(remaining, 0);
    });
  } finally {
    await pg.close();
  }
});
