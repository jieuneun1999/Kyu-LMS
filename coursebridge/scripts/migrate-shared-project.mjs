// Explicit, resumable steps. Run only under the reviewed same-project migration packet.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { connect } from 'node:net';
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, writeFile, copyFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { canonical, hash, importSql, literal, migrations, readTables, schemaSql, tables } from './transfer-snapshot.mjs';

const root = new URL('../../', import.meta.url);
const project = 'cfabhdbbbwutzgjuplps';
const directory = new URL('docs/evidence/local/final-core/transfer/', root);
const require = createRequire(new URL('coursebridge/package.json', root));
const run = promisify(execFile);
const command = process.argv[2];
await mkdir(directory, {recursive:true});
// Credentials and source account/session hashes stay in an owner-only local directory.
assert.equal(process.platform,'win32','This reviewed hosted transfer entrypoint targets the owner Windows workspace');
const {stdout:who} = await run('whoami.exe',['/user','/fo','csv','/nh']);
const sid=who.match(/S-1-5-21-[0-9-]+/)?.[0];
assert.ok(sid,'Cannot establish private artifact ownership');
await run('icacls.exe',[fileURLToPath(directory),'/inheritance:r','/grant:r','*'+sid+':(OI)(CI)F','*S-1-5-18:(OI)(CI)F']);
const save = (name, data) => writeFile(new URL(name, directory), typeof data === 'string' ? data : JSON.stringify(data, null, 2));
const json = async name => JSON.parse(await readFile(new URL(name, directory), 'utf8'));
const migration = name => readFile(new URL('coursebridge/supabase/migrations/' + name, root), 'utf8');

async function query(sql, name) {
  const input = new URL(name + '.sql', directory);
  await writeFile(input, "set time zone 'UTC';\n" + sql);
  const inputPath=fileURLToPath(input);
  assert.match(inputPath,/^[A-Za-z]:[A-Za-z0-9\\/ ._-]+$/,'Unexpected shell metacharacter in SQL file path');
  // cmd.exe is used only to launch the installed .cmd executable, with fixed paths and arguments.
  let stdout;
  try {
    ({stdout} = await run('cmd.exe', ['/d','/s','/c',
      'supabase.cmd db query --linked --project-ref '+project+' --file "'+inputPath+'" --output-format json'],
      {cwd:fileURLToPath(root),windowsVerbatimArguments:true,timeout:120_000,maxBuffer:20_000_000}));
  } catch {
    throw new Error('Supabase migration query failed: ' + name + '; inspect state before retrying');
  } finally {
    if(name==='provision-apply') await unlink(input);
  }
  const result = JSON.parse(stdout);
  if(!Array.isArray(result.rows)) throw new Error('Supabase query did not return confirmed rows: ' + name);
  await save(name + '.json', result);
  return result.rows;
}

function rootConfig() {
  process.loadEnvFile(fileURLToPath(new URL('.env.local', root)));
  const origin = process.env.NEXT_PUBLIC_SUPABASE_URL;
  assert.equal(origin, 'https://' + project + '.supabase.co');
  const key = process.env.SUPABASE_SECRET_KEY;
  const publishable = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  assert.ok(key && publishable, 'Missing existing Kyu server configuration');
  return {origin,key,publishable};
}

async function admin(path, body) {
  const {origin,key} = rootConfig();
  const response = await fetch(origin + '/auth/v1/admin/' + path, {method:body ? 'POST' : 'GET',
    headers:{apikey:key,Authorization:'Bearer ' + key,'Content-Type':'application/json'},
    ...(body ? {body:JSON.stringify(body)} : {}),signal:AbortSignal.timeout(20_000),redirect:'error'});
  if (!response.ok) throw new Error('Supabase Auth administration failed (' + response.status + ')');
  return response.json();
}

let transferStorage;
async function storageConfig() {
  if(!transferStorage) {
    const config = await json('runtime-secret.json');
    const {createStorageSession} = await import('../src/server/storage-auth.ts');
    transferStorage={config,session:createStorageSession(config.storage)};
  }
  return {config:transferStorage.config,token:await transferStorage.session.token()};
}

async function storage(path, method, bytes) {
  const {config,token} = await storageConfig();
  const endpoint = method === 'GET' ? '/storage/v1/object/authenticated/' : '/storage/v1/object/';
  return fetch(config.storage.origin + endpoint + 'coursebridge-' + path, {
    method,headers:{apikey:config.storage.publishableKey,Authorization:'Bearer ' + token,
      ...(bytes ? {'Content-Type':'application/octet-stream','x-upsert':'false'} : {})},
    ...(bytes ? {body:bytes} : {}),signal:AbortSignal.timeout(30_000),redirect:'error'});
}

async function assertStopped() {
  const listening = await new Promise(resolve => {
    const socket = connect({host:'127.0.0.1',port:3555});
    socket.once('connect',()=>{socket.destroy();resolve(true);});
    socket.once('error',()=>resolve(false));
  });
  assert.equal(listening,false,'Stop only the owned CourseBridge server before opening PGlite');
}

async function sourceLock() {
  const path=new URL('coursebridge/.data/migration-to-shared-supabase.lock',root);
  let lock;
  try { lock=await json('source-lock.json'); }
  catch(error) {
    if(error.code!=='ENOENT')throw error;
    lock={id:randomUUID(),createdAt:new Date().toISOString()};
    await writeFile(new URL('source-lock.json',directory),JSON.stringify(lock),{flag:'wx'});
  }
  try { await writeFile(path,JSON.stringify(lock),{flag:'wx'}); }
  catch(error) { if(error.code!=='EEXIST')throw error; }
  assert.equal(await readFile(path,'utf8'),JSON.stringify(lock),'Another operation owns the source freeze');
}

async function captureSource(copy=false) {
  const {PGlite} = require('@electric-sql/pglite');
  const source = new PGlite(fileURLToPath(new URL('coursebridge/.data/pg', root)));
  let data;
  try {
    const actual = await source.query("select tablename from pg_tables where schemaname='public' and tablename like 'cb_%'");
    assert.deepEqual(actual.rows.map(row=>row.tablename).sort(),[...tables].sort());
    data = await readTables((sql)=>source.query(sql),'public');
  } finally { await source.close(); }
  const files = [];
  for (const kind of ['materials','submissions']) {
    const folder = new URL('coursebridge/.data/storage/' + kind + '/', root);
    const entries = await readdir(folder,{withFileTypes:true}).catch(error=>{if(error.code==='ENOENT')return [];throw error;});
    await mkdir(new URL('files/' + kind + '/',directory),{recursive:true});
    for (const entry of entries) {
      assert.ok(entry.isFile() && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(entry.name),'Unexpected source object');
      const bytes = await readFile(new URL(entry.name,folder));
      assert.ok(bytes.length > 0 && bytes.length <= 10*1024*1024,'Source object outside bucket limits');
      const path = kind + '/' + entry.name;
      if(copy) {
        const target=new URL('files/' + path,directory);
        try { await writeFile(target,bytes,{flag:'wx'}); }
        catch(error) { if(error.code!=='EEXIST')throw error; assert.equal(hash(await readFile(target)),hash(bytes),'Conflicting staged file retained'); }
      }
      files.push({path,bytes:bytes.length,sha256:hash(bytes)});
    }
  }
  for (const row of [...data.cb_material_versions,...data.cb_submission_files]) {
    if (!row.storage_path) continue;
    const file = files.find(file=>file.path===row.storage_path);
    assert.ok(file && file.sha256===row.sha256 && file.bytes===Number(row.size_bytes),'Referenced file integrity mismatch');
  }
  files.sort((a,b)=>a.path.localeCompare(b.path,'en'));
  return {version:1,createdAt:new Date().toISOString(),tables:data,rowsSha256:hash(canonical(data)),files};
}

if (command === 'export') {
  await assertStopped();
  await sourceLock();
  const snapshot=await captureSource(true);
  try { await writeFile(new URL('snapshot.json',directory),JSON.stringify(snapshot),{flag:'wx'}); }
  catch(error) {
    if(error.code!=='EEXIST')throw error;
    const prior=await json('snapshot.json');
    assert.equal(prior.rowsSha256,snapshot.rowsSha256,'Retained snapshot differs from current source');
    assert.equal(canonical([...prior.files].sort((a,b)=>a.path.localeCompare(b.path,'en'))),canonical(snapshot.files));
    // Normalize only the non-secret manifest order for the earlier pre-freeze export.
    if(canonical(prior.files)!==canonical(snapshot.files)) await save('snapshot.json',{...prior,files:snapshot.files});
  }
  try { await copyFile(new URL('coursebridge/.env.local',root),new URL('local-env.before',directory),1); }
  catch(error) { if(error.code!=='EEXIST')throw error;
    assert.ok(await readFile(new URL('coursebridge/.env.local',root),'utf8')===await readFile(new URL('local-env.before',directory),'utf8'),
      'CourseBridge environment differs from the retained recovery copy');
  }
  await save('export-receipt.json',{createdAt:snapshot.createdAt,rowsSha256:snapshot.rowsSha256,
    counts:Object.fromEntries(tables.map(t=>[t,snapshot.tables[t].length])),files:snapshot.files.length,
    bytes:snapshot.files.reduce((sum,f)=>sum+f.bytes,0)});
} else if (command === 'prepare') {
  const snapshot = await json('snapshot.json');
  await save('schema.sql',await schemaSql(migration));
  await save('import.sql',importSql(snapshot));
} else if (command === 'schema') {
  const prepared = await readFile(new URL('schema.sql',directory),'utf8');
  assert.equal(prepared,await schemaSql(migration),'Rehearse the current migration source first');
  assert.equal((await json('rehearsal.json')).schemaSha256,hash(prepared),'Current schema SQL has not passed native rehearsal');
  const result = await query(prepared,'schema-apply');
  assert.equal(result.length,migrations.length);
} else if (command === 'provision') {
  let config;
  try { config=await json('runtime-secret.json'); }
  catch (error) {
    if(error.code!=='ENOENT')throw error;
    const {origin,publishable} = rootConfig();
    const pooler = new URL((await readFile(new URL('supabase/.temp/pooler-url',root),'utf8')).trim());
    assert.ok(pooler.hostname.endsWith('.pooler.supabase.com'),'Unexpected pooler target');
    assert.equal(pooler.username,'postgres.' + project);
    pooler.username='cb_backend_login.' + project;
    pooler.password=randomBytes(32).toString('hex');
    pooler.search='';
    config={project,runId:randomUUID(),databaseUrl:pooler.href,storage:{origin,publishableKey:publishable,
      email:'coursebridge-storage-' + randomBytes(8).toString('hex') + '@example.invalid',
      password:randomBytes(32).toString('hex'),userId:null}};
    await writeFile(new URL('runtime-secret.json',directory),JSON.stringify(config),{flag:'wx'});
  }
  if (!config.storage.userId) {
    // Read back the run-owned email after an uncertain create; never blindly create a second identity.
    const [existing] = await query(`select id,raw_app_meta_data->>'cb_migration_run' as run_id,
      raw_app_meta_data->>'coursebridge_storage' as storage_flag from auth.users where email=${literal(config.storage.email)}`,'identity-lookup');
    if(existing) assert.ok(existing.run_id===config.runId && existing.storage_flag==='true','Existing Auth identity is not owned by this migration');
    const user = existing ?? await admin('users',{email:config.storage.email,password:config.storage.password,
      email_confirm:true,app_metadata:{coursebridge_storage:true,cb_migration_run:config.runId},user_metadata:{full_name:'CourseBridge private storage service'}});
    config.storage.userId=user.id;
    await save('runtime-secret.json',config);
  }
  assert.match(config.storage.userId,/^[0-9a-f-]{36}$/);
  const password = new URL(config.databaseUrl).password;
  await query(`begin;
    select pg_advisory_xact_lock(hashtextextended('coursebridge-shared-project-provision',0));
    create table if not exists coursebridge.cb_provisioning_runs(run_id uuid primary key, login_name text unique not null,
      storage_user_id uuid unique not null, created_at timestamptz not null default now());
    revoke all on coursebridge.cb_provisioning_runs from public,anon,authenticated,cb_app,cb_runtime;
    do $$ begin
      if exists(select 1 from pg_roles where rolname='cb_backend_login') then
        if not exists(select 1 from coursebridge.cb_provisioning_runs where run_id=${literal(config.runId)}::uuid
          and login_name='cb_backend_login' and storage_user_id=${literal(config.storage.userId)}::uuid) then
          raise exception 'Existing login is not owned by this migration';
        end if;
        return;
      end if;
      create role cb_backend_login login noinherit nosuperuser nobypassrls nocreatedb nocreaterole noreplication password ${literal(password)};
      grant cb_app,cb_runtime to cb_backend_login;
      grant connect on database postgres to cb_backend_login;
      insert into coursebridge.cb_provisioning_runs(run_id,login_name,storage_user_id)
        values(${literal(config.runId)}::uuid,'cb_backend_login',${literal(config.storage.userId)}::uuid);
    end $$;
    insert into coursebridge.cb_storage_principals(user_id) values(${literal(config.storage.userId)}::uuid)
      on conflict(user_id) do nothing;
    commit;
    select rolname,rolinherit,rolsuper,rolbypassrls from pg_roles where rolname='cb_backend_login';`,'provision-apply');
  const {Client} = require('pg');
  const ca=await readFile(new URL('coursebridge/supabase/certs/prod-ca-2021.crt',root),'utf8');
  const client = new Client({connectionString:config.databaseUrl,ssl:{rejectUnauthorized:true,ca},connectionTimeoutMillis:10_000});
  try {
    await client.connect();
    const {verifyDatabaseIdentity}=await import('../src/server/database-identity.ts');
    await verifyDatabaseIdentity({query:(sql,params)=>client.query(sql,params)});
    const {rows:[row]}=await client.query('select session_user,current_database() as database,version() as version');
    await save('identity-receipt.json',{...row,storageUserId:config.storage.userId,tlsVerified:true,caFileSha256:hash(ca)});
  } finally { await client.end(); }
  await storageConfig();
} else if (command === 'upload') {
  const snapshot=await json('snapshot.json');
  const verified=[];
  for(const file of snapshot.files) {
    const bytes=await readFile(new URL('files/' + file.path,directory));
    assert.equal(hash(bytes),file.sha256);
    let response=await storage(file.path,'GET');
    if(!response.ok) {
      assert.ok([400,404].includes(response.status),'Storage read failed unexpectedly');
      const uploaded=await storage(file.path,'POST',bytes);
      assert.ok(uploaded.ok,'Storage upload failed (' + uploaded.status + ')');
      response=await storage(file.path,'GET');
    }
    assert.ok(response.ok,'Storage verification failed');
    assert.equal(hash(Buffer.from(await response.arrayBuffer())),file.sha256,'Stored object differs; do not overwrite');
    verified.push({path:file.path,sha256:file.sha256,bytes:file.bytes});
    await save('storage-readback.json',verified);
  }
  await save('storage-readback.json',verified);
} else if (command === 'import') {
  const snapshot=await json('snapshot.json');
  const files=await json('storage-readback.json');
  assert.equal(files.length,snapshot.files.length);
  assert.equal(canonical(files),canonical(snapshot.files),'Private file readback is incomplete');
  const sql=await readFile(new URL('import.sql',directory),'utf8');
  assert.equal(sql,importSql(snapshot),'Snapshot changed after rehearsal');
  assert.equal((await json('rehearsal.json')).importSqlSha256,hash(sql),'Current import SQL has not passed native rehearsal');
  await query(sql,'import-apply');
} else if (command === 'verify') {
  const snapshot=await json('snapshot.json');
  const actual={};
  for(const table of tables) {
    const [row]=await query(`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as data from coursebridge.${table} t`,'readback-' + table);
    actual[table]=row.data.sort((a,b)=>canonical(a).localeCompare(canonical(b),'en'));
  }
  assert.equal(hash(canonical(actual)),snapshot.rowsSha256,'Hosted data differs from the frozen local snapshot');
  await save('migration-readback.json',{verifiedAt:new Date().toISOString(),rowsSha256:snapshot.rowsSha256,
    counts:Object.fromEntries(tables.map(t=>[t,actual[t].length])),files:snapshot.files.length});
} else if (command === 'cutover') {
  await assertStopped();
  await sourceLock();
  const snapshot=await json('snapshot.json');
  const current=await captureSource();
  assert.equal(current.rowsSha256,snapshot.rowsSha256,'Local rows changed since the frozen export');
  assert.equal(canonical(current.files),canonical(snapshot.files),'Local objects changed since the frozen export');
  const receipt=await json('migration-readback.json');
  assert.equal(receipt.rowsSha256,snapshot.rowsSha256);
  const config=await json('runtime-secret.json');
  const original=await readFile(new URL('local-env.before',directory),'utf8');
  const target=new URL('coursebridge/.env.local',root);
  assert.ok(await readFile(target,'utf8')===original,'CourseBridge environment changed during migration');
  const updates={COURSEBRIDGE_BACKEND:'supabase',COURSEBRIDGE_DATABASE_URL:config.databaseUrl,
    COURSEBRIDGE_DATABASE_CA_FILE:'supabase/certs/prod-ca-2021.crt',
    COURSEBRIDGE_SUPABASE_URL:config.storage.origin,COURSEBRIDGE_SUPABASE_PUBLISHABLE_KEY:config.storage.publishableKey,
    COURSEBRIDGE_STORAGE_USER_ID:config.storage.userId,COURSEBRIDGE_STORAGE_EMAIL:config.storage.email,
    COURSEBRIDGE_STORAGE_PASSWORD:config.storage.password};
  const kept=original.split(/\r?\n/).filter(line=>!Object.keys(updates).some(key=>line.startsWith(key+'=')) && !line.startsWith('COURSEBRIDGE_SUPABASE_STORAGE_KEY='));
  await writeFile(target,kept.join('\n').trimEnd()+'\n'+Object.entries(updates).map(([key,value])=>key+'='+value).join('\n')+'\n');
  await save('cutover-receipt.json',{at:new Date().toISOString(),backend:'supabase',project,
    sourcePreserved:true,environmentBackup:'local-env.before'});
} else {
  throw new Error('Choose export, prepare, schema, provision, upload, import, verify or cutover');
}
console.log('CourseBridge transfer step complete: ' + command);
