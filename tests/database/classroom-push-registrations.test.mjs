import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('push registrations are server-only and follow their connected account', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role bypassrls;
      create table public.connected_accounts (id uuid primary key);
      grant all on public.connected_accounts to service_role;`);
    await db.exec(await readFile(new URL('../../supabase/migrations/20261129140000_classroom_push_registrations.sql', import.meta.url), 'utf8'));
    await db.exec(`insert into public.connected_accounts values ('00000000-0000-4000-8000-000000000001')`);
    await db.exec('set role service_role');
    await db.exec(`insert into public.classroom_push_registrations (connected_account_id, external_course_id, registration_id, expires_at)
      values ('00000000-0000-4000-8000-000000000001', '893820325898', 'r1', now() + interval '7 days')`);
    await assert.rejects(db.exec(`insert into public.classroom_push_registrations (connected_account_id, external_course_id, registration_id, expires_at)
      values ('00000000-0000-4000-8000-000000000001', 'abc', 'r2', now())`), /check constraint/);
    await db.exec('reset role');
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await assert.rejects(db.query('select * from public.classroom_push_registrations'), /permission denied/, role);
      await db.exec('reset role');
    }
    await db.exec(`delete from public.connected_accounts`);
    assert.equal((await db.query('select count(*)::int as n from public.classroom_push_registrations')).rows[0].n, 0);
  } finally {
    await db.close();
  }
});
