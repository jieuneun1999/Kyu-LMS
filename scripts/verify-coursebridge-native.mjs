import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer } from 'node:net';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { createRequire } from 'node:module';
import EmbeddedPostgres from 'embedded-postgres';

const run = promisify(execFile);
const evidence = new URL('../docs/evidence/local/final-core/', import.meta.url);
const suffix = randomBytes(6).toString('hex');
const path = new URL(`postgres/${suffix}/`, evidence);
await mkdir(path, {recursive:true});
const reservation = createServer();
await new Promise(resolve => reservation.listen(0,'127.0.0.1',resolve));
const port = reservation.address().port;
await new Promise(resolve => reservation.close(resolve));
const password = randomBytes(32).toString('hex');
const pg = new EmbeddedPostgres({databaseDir:fileURLToPath(path),port,user:'postgres',password,
  persistent:true,createPostgresUser:false,autoRehydrateSymlinks:true,authMethod:'scram-sha-256',
  postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:message=>console.error(String(message))});
const runtime = `coursebridge_fixture_runtime_${suffix}`;
const seed = `coursebridge_fixture_seed_${suffix}`;
let started = false;
try {
  await pg.initialise();
  await pg.start();
  started = true;
  const admin = pg.getPgClient('postgres','127.0.0.1');
  await admin.connect();
  await admin.query('create role anon; create role authenticated; create role service_role;');
  await admin.end();
  for (const name of [runtime,seed]) {
    await pg.createDatabase(name);
    const db = pg.getPgClient(name,'127.0.0.1');
    await db.connect();
    try {
      await db.query(`create schema auth; create schema storage;
        create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
        create function auth.uid() returns uuid language sql stable as $$select (auth.jwt()->>'sub')::uuid$$;
        create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
        create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
        alter table storage.objects enable row level security;
        create table public.kyu_isolation_sentinel(id integer primary key,secret text);
        insert into public.kyu_isolation_sentinel values(1,'synthetic Kyu record');`);
      for (const file of ['20261114090000_coursebridge.sql','20261114090100_private_storage.sql','20261117090000_shared_project_isolation.sql']) {
        await db.query('begin');
        await db.query(await readFile(new URL('../coursebridge/supabase/migrations/'+file,import.meta.url),'utf8'));
        await db.query('commit');
      }
      if (name === runtime) {
        await db.query(await readFile(new URL('../coursebridge/scripts/prepare-postgres-test.sql',import.meta.url),'utf8'));
        await db.query(`alter role cb_test_login password '${password}'`);
      }
      await db.query("begin");
      await db.query(await readFile(new URL("../coursebridge/supabase/migrations/20261129110000_submission_grades.sql", import.meta.url), "utf8"));
      await db.query("commit");
    } finally { await db.end(); }
  }
  const target = new URL(`postgresql://cb_test_login@127.0.0.1:${port}/${runtime}`);
  target.password = password;
  const seedTarget = new URL(`postgresql://postgres@127.0.0.1:${port}/${seed}`);
  seedTarget.password = password;
  const {stdout,stderr} = await run(process.execPath,
    ['--conditions=react-server','--test','tests/postgres.test.mjs','tests/academic-seed.test.mjs'],
    {cwd:fileURLToPath(new URL('../coursebridge/',import.meta.url)),timeout:180_000,maxBuffer:2_000_000,
      env:{...process.env,COURSEBRIDGE_TEST_DATABASE_URL:target.href,COURSEBRIDGE_SEED_TEST_DATABASE_URL:seedTarget.href}});
  await writeFile(new URL('native-postgres-tests.log',evidence),stdout+stderr);
  assert.match(stdout, /# pass 2/);
  assert.match(stdout, /# skipped 0/);
  const {Client} = createRequire(new URL('../coursebridge/package.json',import.meta.url))('pg');
  const {verifyDatabaseIdentity} = await import('../coursebridge/src/server/database-identity.ts');
  const inspect = async () => {
    const client = new Client({connectionString:target.href});
    await client.connect();
    try { await verifyDatabaseIdentity({query:(sql,params)=>client.query(sql,params)}); }
    finally { await client.end(); }
  };
  const privileged = pg.getPgClient(runtime,'127.0.0.1');
  await privileged.connect();
  try {
    await inspect();
    await privileged.query('grant select on public.kyu_isolation_sentinel to cb_app');
    await assert.rejects(inspect(), /identity is not isolated/);
    await privileged.query('revoke select on public.kyu_isolation_sentinel from cb_app');
    await privileged.query("create function public.kyu_isolation_rpc() returns text language sql security definer as $$select secret from public.kyu_isolation_sentinel limit 1$$");
    await assert.rejects(inspect(), /identity is not isolated/);
    await privileged.query('revoke all on function public.kyu_isolation_rpc() from public');
    await privileged.query('alter role cb_app bypassrls');
    await assert.rejects(inspect(), /identity is not isolated/);
    await privileged.query('alter role cb_app nobypassrls; alter role cb_test_login inherit');
    await assert.rejects(inspect(), /identity is not isolated/);
    await privileged.query('alter role cb_test_login noinherit');
    await inspect();
  } finally { await privileged.end(); }
  await pg.stop();
  started = false;
  await pg.start();
  started = true;
  const db = pg.getPgClient(runtime,'127.0.0.1');
  await db.connect();
  const {rows:[receipt]} = await db.query("select count(*)::int as receipts from coursebridge.cb_submissions s join coursebridge.cb_submission_grades g on g.submission_id=s.id where s.status='returned' and g.score=0 and g.max_points=20");
  assert.equal(receipt.receipts,1);
  const {rows:[version]} = await db.query('select version() as server');
  await db.end();
  const result = {runtime:'native PostgreSQL',server:version.server,tests:2,skipped:0,
    restrictedDatabaseDriver:true,privilegeDriftRejected:4,concurrentIdempotency:true,privateStorage:'controlled HTTP Auth and object fixture',
    persistenceAfterRestart:true,publishedGradePreserved:true,receipts:receipt.receipts,retainedRunDirectory:`postgres/${suffix}`};
  await writeFile(new URL('native-postgres-result.json',evidence),JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
} catch (error) {
  const diagnostic = error instanceof Error ? error.message.replaceAll(password,'REDACTED') : 'Native verification failed';
  await writeFile(new URL('native-postgres-failure.log',evidence),diagnostic + '\n' + (error?.stdout ?? '') + (error?.stderr ?? ''));
  throw new Error(diagnostic);
} finally {
  if (started) await pg.stop();
}
