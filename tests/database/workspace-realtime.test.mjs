import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { setupLectureRealtime } from '../helpers/lecture-realtime-sandbox.mjs';

test('workspace broadcasts reach only their owner, browsers cannot publish, and only the server can send', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
      grant usage on schema auth to anon, authenticated, service_role;
      grant execute on function auth.uid() to public;`);
    await setupLectureRealtime(db);
    await db.exec(await readFile(new URL('../../supabase/migrations/20261129130000_workspace_realtime.sql', import.meta.url), 'utf8'));
    const [alice, bob] = [randomUUID(), randomUUID()];

    await db.exec('set role service_role');
    await db.query('select public.kyu_workspace_notify($1)', [alice]);
    await db.query('select public.kyu_workspace_notify($1)', [bob]);
    await db.exec('reset role');

    const visible = async (user, topic) => {
      await db.exec('set role authenticated');
      await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('realtime.topic', $2, false)", [user, topic]);
      const { rows } = await db.query('select topic from realtime.messages');
      await db.exec('reset role');
      return rows.map((row) => row.topic);
    };
    assert.ok((await visible(alice, `kyu-workspace:${alice}`)).length > 0, 'a user may join their own workspace topic');
    assert.deepEqual(await visible(alice, `kyu-workspace:${bob}`), [], "another user's topic is denied");

    await db.exec('set role authenticated');
    await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('realtime.topic', $2, false)", [alice, `kyu-workspace:${alice}`]);
    await assert.rejects(db.query("insert into realtime.messages values ('broadcast', $1, true, '{}')", [`kyu-workspace:${alice}`]), /row-level security/);
    await assert.rejects(db.query('select public.kyu_workspace_notify($1)', [alice]), /permission denied/);
    await db.exec('reset role');
  } finally {
    await db.close();
  }
});
