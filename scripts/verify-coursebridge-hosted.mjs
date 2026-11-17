import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { createStorageSession } from '../coursebridge/src/server/storage-auth.ts';
import { verifyDatabaseIdentity } from '../coursebridge/src/server/database-identity.ts';

const root=new URL('../',import.meta.url);
const dir=new URL('docs/evidence/local/final-core/transfer/',root);
const config=JSON.parse(await readFile(new URL('runtime-secret.json',dir),'utf8'));
const snapshot=JSON.parse(await readFile(new URL('snapshot.json',dir),'utf8'));
const require=createRequire(new URL('coursebridge/package.json',root));
const {Client}=require('pg');
const ca=await readFile(new URL('coursebridge/supabase/certs/prod-ca-2021.crt',root),'utf8');
const client=new Client({connectionString:config.databaseUrl,ssl:{ca,rejectUnauthorized:true},connectionTimeoutMillis:10_000});
const personChecks=[];
await client.connect();
try {
  await verifyDatabaseIdentity({query:(sql,params)=>client.query(sql,params)});
  for(const role of [null,'cb_app','cb_runtime']) {
    if(role)await client.query('set role '+role);
    await assert.rejects(client.query('select count(*) from public.courses'),/permission denied/);
    await assert.rejects(client.query('select count(*) from kyu_private.provider_credentials'),/permission denied|does not exist/);
    await client.query('reset role');
  }
  for(const person of snapshot.tables.cb_people) {
    await client.query('begin');
    try {
      await client.query('set local search_path=coursebridge,pg_catalog,pg_temp');
      await client.query('set local role cb_app');
      await client.query("select set_config('cb.uid',$1,true)",[person.id]);
      const {rows}=await client.query('select id from cb_classes order by id');
      const expected=snapshot.tables.cb_classes.filter(course=>course.owner_id===person.id ||
        (course.status==='active'&&snapshot.tables.cb_enrollments.some(e=>e.class_id===course.id&&e.student_id===person.id&&e.status==='active')))
        .map(course=>course.id).sort();
      assert.deepEqual(rows.map(r=>r.id).sort(),expected);
      personChecks.push({role:person.role,visibleClasses:rows.length});
    } finally {await client.query('rollback');}
  }
} finally {await client.end();}

const token=await createStorageSession(config.storage).token();
const storage=async(path,method='GET',body,accessToken=token)=>fetch(config.storage.origin+
  (method==='GET'?'/storage/v1/object/authenticated/':'/storage/v1/object/')+path,
  {method,headers:{apikey:config.storage.publishableKey,Authorization:'Bearer '+accessToken,
    ...(body?{'Content-Type':'application/octet-stream','x-upsert':'false'}:{})},
    ...(body?{body}:{}),redirect:'error',signal:AbortSignal.timeout(20_000)});
const first=snapshot.files[0];
const good=await storage('coursebridge-'+first.path);
assert.equal(good.status,200);await good.body.cancel();

// Existing approved Bria QA login harness: generateLink does not send email.
// This is session/bootstrap proof, never delivered-email acceptance.
process.loadEnvFile(fileURLToPath(new URL('.env.local',root)));
const admin=createClient(config.storage.origin,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:'magiclink',email:'briautomates@gmail.com'});
assert.equal(linkError,null);
const normal=createClient(config.storage.origin,config.storage.publishableKey,{auth:{persistSession:false,autoRefreshToken:false}});
let ssr;
try {
const {data:login,error:loginError}=await normal.auth.verifyOtp({token_hash:link.properties.hashed_token,type:'magiclink'});
assert.equal(loginError,null);assert.ok(login.session);
const denied=await storage('coursebridge-'+first.path,'GET',undefined,login.session.access_token);
assert.ok([400,401,403,404].includes(denied.status),'Ordinary Kyu user can read CourseBridge objects');await denied.body.cancel();
const tech=createClient(config.storage.origin,config.storage.publishableKey,{global:{headers:{Authorization:'Bearer '+token}},
  auth:{persistSession:false,autoRefreshToken:false}});
const {data:courses,error:coursesError}=await tech.from('courses').select('id');
assert.equal(coursesError,null);assert.deepEqual(courses,[]);
const {data:receipts,error:receiptError}=await tech.from('provider_submissions').select('id');
assert.equal(receiptError,null);assert.deepEqual(receipts,[]);
const {data:objects,error:objectsError}=await admin.storage.from('kyu-study-chunks').list('',{limit:1});
assert.equal(objectsError,null);
// Use a real existing object path, resolved only as metadata; its bytes must remain inaccessible.
async function firstObject(prefix='') {
  const {data,error}=await admin.storage.from('kyu-study-chunks').list(prefix,{limit:10});assert.equal(error,null);
  for(const entry of data) {
    const path=prefix?prefix+'/'+entry.name:entry.name;
    if(entry.id)return path;
    const nested=await firstObject(path);if(nested)return nested;
  }
  return null;
}
assert.ok(objects.length,'Kyu private bucket unexpectedly empty');
const otherPath=await firstObject();assert.ok(otherPath);
const other=await storage('kyu-study-chunks/'+otherPath);
assert.ok([400,401,403,404].includes(other.status),'Technical identity can read Kyu private objects');await other.body.cancel();

const fixture='coursebridge-materials/'+randomUUID();
const bytes=Buffer.from('CourseBridge isolation acceptance: run-owned private object.');
let created=false;
try {
  const put=await storage(fixture,'POST',bytes);assert.ok(put.ok);created=true;await put.body.cancel();
  const overwrite=await storage(fixture,'PUT',Buffer.from('forbidden overwrite'));
  assert.ok([400,401,403,404].includes(overwrite.status),'Technical identity can overwrite existing objects');await overwrite.body.cancel();
  const same=await storage(fixture);assert.ok(same.ok);assert.deepEqual(Buffer.from(await same.arrayBuffer()),bytes);
} finally {
  if(created) {const removed=await storage(fixture,'DELETE');assert.ok(removed.ok,'Run-owned fixture cleanup failed');await removed.body.cancel();}
}

const cookies=[];
ssr=createServerClient(config.storage.origin,config.storage.publishableKey,
  {cookies:{getAll:()=>cookies,setAll:values=>{for(const value of values) {
    const i=cookies.findIndex(cookie=>cookie.name===value.name);if(i>=0)cookies[i]=value;else cookies.push(value);
  }}}});
const {error:techLogin}=await ssr.auth.signInWithPassword({email:config.storage.email,password:config.storage.password});
assert.equal(techLogin,null);
const app=await fetch('http://127.0.0.1:3444/api/me',{headers:{Cookie:cookies.map(c=>c.name+'='+c.value).join('; ')},
  redirect:'manual',signal:AbortSignal.timeout(90_000)});
assert.equal(app.status,401,'Technical Storage identity became a Kyu application student');
const result={at:new Date().toISOString(),target:config.project,tlsVerified:true,restrictedDatabaseIdentity:true,
  crossSchemaDeniedFor:['login','cb_app','cb_runtime'],perPersonRls:personChecks,realStorageObjectRead:true,
  ordinaryKyuUserStorageDenied:true,technicalKyuRows:0,technicalKyuPrivateObjectDenied:true,
  overwriteDenied:true,runOwnedObjectCleaned:true,technicalKyuApplicationStatus:app.status,
  authEvidence:'existing approved QA magic-link harness; no email sent or email delivery claim'};
await writeFile(new URL('hosted-isolation.json',dir),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
} finally {
  for(const authClient of [normal,ssr].filter(Boolean)) {
    const result=await authClient.auth.signOut({scope:'local'});
    if(result.error)throw new Error('Run-owned hosted-isolation session logout was not confirmed');
  }
}
