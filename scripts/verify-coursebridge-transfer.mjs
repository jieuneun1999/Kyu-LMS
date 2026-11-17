import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import EmbeddedPostgres from 'embedded-postgres';
import { canonical, hash, importSql, readTables, schemaSql, tables } from '../coursebridge/scripts/transfer-snapshot.mjs';

const evidence=new URL('../docs/evidence/local/final-core/',import.meta.url);
const snapshot=JSON.parse(await readFile(new URL('transfer/snapshot.json',evidence),'utf8'));
const suffix=randomBytes(6).toString('hex');
const path=new URL('postgres/transfer-'+suffix+'/',evidence);
await mkdir(path,{recursive:true});
const reservation=createServer();
await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));
const port=reservation.address().port;
await new Promise(resolve=>reservation.close(resolve));
const pg=new EmbeddedPostgres({databaseDir:fileURLToPath(path),port,user:'postgres',password:randomBytes(32).toString('hex'),
  persistent:true,createPostgresUser:false,autoRehydrateSymlinks:true,authMethod:'scram-sha-256',
  postgresFlags:['-h','127.0.0.1'],onLog:()=>{},onError:()=>{}});
let started=false;
try {
  await pg.initialise();await pg.start();started=true;
  const client=pg.getPgClient('postgres','127.0.0.1');await client.connect();
  try {
    await client.query(`create role anon; create role authenticated;
      create schema auth;create schema storage;
      create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
      create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
      create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      create table storage.objects(id uuid default gen_random_uuid(),bucket_id text,name text);
      alter table storage.objects enable row level security;`);
    const schema=await schemaSql(name=>readFile(new URL('../coursebridge/supabase/migrations/'+name,import.meta.url),'utf8'));
    await client.query(schema);
    await client.query(schema); // Same checksums resume without replaying SQL or bucket creation.
    const sql=importSql(snapshot);
    await client.query(sql);
    await client.query(sql); // A confirmed retry cannot duplicate receipts or reset existing rows.
    const actual=await readTables((sql)=>client.query(sql),'coursebridge');
    if(hash(canonical(actual))!==snapshot.rowsSha256) {
      const differences=tables.flatMap(table=>actual[table].flatMap((row,i)=>Object.keys(row)
        .filter(key=>canonical(row[key])!==canonical(snapshot.tables[table][i]?.[key]))
        .map(key=>({table,row:i,key,actualType:typeof row[key],expectedType:typeof snapshot.tables[table][i]?.[key]}))));
      await writeFile(new URL('transfer/rehearsal-differences.json',evidence),JSON.stringify(differences,null,2));
    }
    assert.equal(hash(canonical(actual)),snapshot.rowsSha256);
    const changed=structuredClone(snapshot);
    changed.tables.cb_people[0].display_name+=' conflicting snapshot';
    changed.rowsSha256=hash(canonical(changed.tables));
    await assert.rejects(client.query(importSql(changed)),/Different snapshot already imported/);
    await client.query('rollback');
    const altered=schema.replace(/CourseBridge migration checksum changed/,'Changed diagnostic');
    assert.notEqual(altered,schema);
    // Change a recorded digest to demonstrate fail-closed source drift handling.
    await client.query("update coursebridge.cb_schema_migrations set sha256='bad' where name='20261114090000_coursebridge.sql'");
    await assert.rejects(client.query(schema),/migration checksum changed/);
    await client.query('rollback');
    const receipt={at:new Date().toISOString(),runtime:'native PostgreSQL 17.11',rowsSha256:snapshot.rowsSha256,
      schemaSha256:hash(schema),importSqlSha256:hash(sql),
      counts:Object.fromEntries(tables.map(table=>[table,actual[table].length])),schemaRetry:true,importRetry:true,
      conflictingSnapshotRejected:true,migrationDriftRejected:true,filesManifest:snapshot.files.length,
      sourceData:'frozen existing local CourseBridge; no account remapping',retainedDirectory:'postgres/transfer-'+suffix};
    await writeFile(new URL('transfer/rehearsal.json',evidence),JSON.stringify(receipt,null,2));
    console.log(JSON.stringify(receipt));
  } finally {await client.end();}
} finally {if(started)await pg.stop();}
