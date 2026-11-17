import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';

test('shared-project storage permits only its service identity and immutable CourseBridge objects', async () => {
  const db = new PGlite();
  try {
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create schema storage;
      create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
      create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
      grant usage on schema auth,storage to authenticated; grant execute on all functions in schema auth to authenticated;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;
      grant select,insert,update,delete on storage.objects to authenticated;
      create policy legacy_broad_fixture on storage.objects to authenticated using (true) with check (true);`);
    for (const file of ['20261114090000_coursebridge.sql', '20261114090100_private_storage.sql', '20261117090000_shared_project_isolation.sql']) {
      await db.transaction(async tx => tx.exec(await readFile(new URL('../../coursebridge/supabase/migrations/' + file, import.meta.url), 'utf8')));
    }
    const object = '11111111-1111-4111-8111-111111111111';
    await db.query('insert into coursebridge.cb_storage_principals(user_id) values($1)', [object]);
    await db.query("insert into storage.objects(bucket_id,name) values ('coursebridge-materials',$1),('coursebridge-submissions',$1),('kyu-private-materials',$1)", [object]);
    const asStorageUser = claims => db.transaction(async tx => {
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(claims)]);
      return tx.query('select bucket_id from storage.objects order by bucket_id');
    });
    const service = { sub: object, app_metadata: { coursebridge_storage: true } };
    assert.deepEqual((await asStorageUser(service)).rows.map(row => row.bucket_id),
      ['coursebridge-materials', 'coursebridge-submissions']);
    assert.deepEqual((await asStorageUser({ sub: object })).rows, []);
    for (const claims of [{}, { user_metadata: { coursebridge_storage: true } },
      { sub:'22222222-2222-4222-8222-222222222222',app_metadata:{coursebridge_storage:true} }]) {
      assert.deepEqual((await asStorageUser(claims)).rows.map(row => row.bucket_id), ['kyu-private-materials']);
    }
    await assert.rejects(db.transaction(async tx => {
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(service)]);
      await tx.query("insert into storage.objects(bucket_id,name) values ('kyu-private-materials',$1)", [object]);
    }), /row-level security/);
    await db.transaction(async tx => {
      await tx.exec('set local role authenticated');
      await tx.query("select set_config('request.jwt.claims',$1,true)", [JSON.stringify(service)]);
      assert.equal((await tx.query('update storage.objects set name=name returning id')).rows.length, 0);
      assert.equal((await tx.query("delete from storage.objects where bucket_id='coursebridge-materials' returning id")).rows.length, 1);
    });
    assert.equal((await db.query("select count(*)::int as count from storage.objects where bucket_id='kyu-private-materials'")).rows[0].count, 1);
    await db.query('update coursebridge.cb_storage_principals set enabled=false where user_id=$1', [object]);
    assert.deepEqual((await asStorageUser(service)).rows, []);
    const flags = (await db.query("select rolname,rolinherit,rolcanlogin,rolsuper,rolbypassrls from pg_roles where rolname in ('cb_app','cb_runtime')")).rows;
    assert.ok(flags.every(role => !role.rolinherit && !role.rolcanlogin && !role.rolsuper && !role.rolbypassrls));
  } finally { await db.close(); }
});
