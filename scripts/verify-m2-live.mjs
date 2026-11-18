import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {randomBytes,randomUUID} from 'node:crypto';
import {createClient} from '@supabase/supabase-js';
import {createServerClient} from '@supabase/ssr';
const project='cfabhdbbbwutzgjuplps';
const action=process.argv[2];
assert.equal(process.argv[3],project,'Explicit development project confirmation required');
assert.ok(['setup','http'].includes(action),'Choose setup or http');
const directory='docs/evidence/local/m2';
await mkdir(directory,{recursive:true});
const fixturePath=directory+'/auth-fixture.json';
const env=Object.fromEntries((await readFile('.env.local','utf8')).split(/\r?\n/).filter(line=>/^[A-Z][A-Z0-9_]*=/.test(line)).map(line=>{const i=line.indexOf('=');return [line.slice(0,i),line.slice(i+1).replace(/^['"]|['"]$/g,'')];}));
assert.equal(new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname,project+'.supabase.co');
assert.equal(new URL(env.NEXT_PUBLIC_SITE_URL).origin,'http://127.0.0.1:3444','Only the configured local verification app is permitted');
const stage1=process.argv.includes('--stage1');
assert.ok(!stage1||action==='http','Stage 1 uses the existing QA identities');
const origin=stage1?'http://127.0.0.1:3460':'http://127.0.0.1:3444';
const options={auth:{persistSession:false,autoRefreshToken:false}};
const admin=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.SUPABASE_SECRET_KEY,options);
let fixture;
try{fixture=JSON.parse(await readFile(fixturePath,'utf8'));}catch(error){if(error.code!=='ENOENT')throw error;fixture={project,run:randomBytes(8).toString('hex'),users:[]};}
assert.equal(fixture.project,project);
if(action==='setup'){
 for(const letter of ['a','b']){
  if(fixture.users.some(user=>user.letter===letter))continue;
  const email='kyu-m2-test-'+fixture.run+'-'+letter+'@example.com';
  const password=randomBytes(24).toString('base64url');
  const {data,error}=await admin.auth.admin.generateLink({type:'signup',email,password,options:{data:{full_name:'M2 QA Student '+letter.toUpperCase(),m2_run:fixture.run}}});
  assert.ifError(error);assert.ok(data.user?.id);
  const user={letter,id:data.user.id,email,password};fixture.users.push(user);
  await writeFile(fixturePath,JSON.stringify(fixture,null,2)+'\n',{mode:0o600});
  const publicClient=createClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,options);
  const unconfirmed=await publicClient.auth.signInWithPassword({email,password});assert.ok(unconfirmed.error,'Unconfirmed fixture must not sign in');
  const confirmed=await admin.auth.admin.updateUserById(user.id,{email_confirm:true});assert.ifError(confirmed.error);
 }
 for(const user of fixture.users){const result=await admin.auth.admin.getUserById(user.id);assert.ifError(result.error);assert.equal(result.data.user.user_metadata.m2_run,fixture.run);assert.equal(result.data.user.email,user.email);}
 console.log('Prepared '+fixture.users.length+' real Supabase Auth QA identities. Private credentials remain ignored. These admin-confirmed fixtures do not prove email delivery.');
 process.exit(0);
}
assert.equal(fixture.users.length,2,'Run the explicitly confirmed setup first');
const evidence={project,origin,startedAt:new Date().toISOString(),authBoundary:'real Supabase Auth, admin-confirmed test identities; email transport not exercised',checks:[]};
function pass(name,details={}){evidence.checks.push({name,...details});console.log('PASS: '+name);}
async function login(user){
 const jar=new Map();
 const client=createServerClient(env.NEXT_PUBLIC_SUPABASE_URL,env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,{cookies:{getAll:()=>[...jar].map(([name,value])=>({name,value})),setAll:values=>values.forEach(({name,value})=>value?jar.set(name,value):jar.delete(name))}});
 const invalid=await client.auth.signInWithPassword({email:user.email,password:user.password+'-wrong'});assert.ok(invalid.error);
 const result=await client.auth.signInWithPassword({email:user.email,password:user.password});assert.ifError(result.error);assert.equal(result.data.user.id,user.id);
 return {user,client,headers:()=>({Cookie:[...jar].map(([name,value])=>name+'='+value).join('; '),'X-Kyu-Student':user.id,Origin:origin,'Sec-Fetch-Site':'same-origin','Content-Type':'application/json'})};
}
const a=await login(fixture.users.find(u=>u.letter==='a')),b=await login(fixture.users.find(u=>u.letter==='b'));
try {
pass('two real authenticated identities accept valid passwords and reject invalid ones');
async function request(session,path,method='GET',body,headers={}){
 const response=await fetch(origin+path,{method,redirect:'manual',headers:{...(session?.headers()??{}),...headers},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(60000)});
 let payload;try{payload=await response.json();}catch{payload=null;}
 return {response,payload};
}
async function ok(session,path,method='GET',body){const result=await request(session,path,method,body);assert.equal(result.response.status,200,path);assert.equal(result.payload.ok,true);assert.equal(result.payload.ownerId,session.user.id);assert.match(result.response.headers.get('cache-control'),/no-store/);return result.payload.data;}
if(fixture.httpTaskId){
 const previous=await admin.from('academic_items').select('id,user_id,provider,type,title,personal_version').eq('id',fixture.httpTaskId).maybeSingle();assert.ifError(previous.error);
 if(previous.data){assert.equal(previous.data.user_id,a.user.id);assert.equal(previous.data.provider,'personal');assert.equal(previous.data.type,'personal_task');assert.ok(previous.data.title.startsWith('M2 HTTP QA '+fixture.run));await ok(a,'/api/personal-tasks/'+previous.data.id,'DELETE',{expectedVersion:previous.data.personal_version});console.log('Recovered only the exact recorded run-owned HTTP scratch task.');}
 delete fixture.httpTaskId;await writeFile(fixturePath,JSON.stringify(fixture,null,2)+'\n',{mode:0o600});
}
for(const path of ['/api/me','/api/personal-tasks'])assert.equal((await request(null,path)).response.status,401);
pass('anonymous task and identity API requests are denied');
for(const session of [a,b]){const result=await request(session,'/api/me');assert.equal(result.response.status,200);assert.equal(result.payload.data.student.id,session.user.id);}
assert.equal((await request(b,'/api/personal-tasks','POST',{requestId:randomUUID(),draft:{}},{'X-Kyu-Student':a.user.id})).response.status,401);
assert.equal((await request(a,'/api/personal-tasks','GET',undefined,{'X-Kyu-Student':''})).response.status,401);
pass('stale or missing workspace-owner binding is rejected before writes');
const providerTables=['submission_attempts','submission_resources','provider_submissions'];
async function providerIds(table){
 const result=await admin.from(table).select('id').in('user_id',fixture.users.map(u=>u.id)).order('id');
 assert.ifError(result.error);
 return result.data.map(row=>row.id);
}
const providersBefore=await Promise.all(providerTables.map(providerIds));
const now=new Date();const day=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Manila',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
const draft={title:'M2 HTTP QA '+fixture.run,description:'Run-owned hosted persistence proof',dueDate:day,courseId:null,priority:'normal',progress:'todo'};
const requestId=randomUUID();let task=await ok(a,'/api/personal-tasks','POST',{requestId,draft});
fixture.httpTaskId=task.id;await writeFile(fixturePath,JSON.stringify(fixture,null,2)+'\n',{mode:0o600});
assert.match(task.id,/^[0-9a-f-]{36}$/);assert.equal(task.version,1);assert.equal(task.completed_at,null);
const stored=await admin.from('academic_items').select('id,user_id,title,provider,personal_version').eq('id',task.id).single();assert.ifError(stored.error);assert.equal(stored.data.user_id,a.user.id);assert.equal(stored.data.provider,'personal');
pass('create inserts a real canonical Supabase row and initial state',{itemId:task.id});
assert.equal((await ok(a,'/api/personal-tasks','POST',{requestId,draft})).id,task.id);
const counted=await admin.from('academic_items').select('id',{count:'exact',head:true}).eq('user_id',a.user.id).eq('title',draft.title);assert.ifError(counted.error);assert.equal(counted.count,1);
pass('duplicate create retries return the same UUID without duplicate rows');
for(const bad of [{...draft,title:' '},{...draft,title:'x'.repeat(301)},{...draft,progress:'in_progress'},{...draft,dueDate:'2026-02-30'},{...draft,priority:'urgent'},{...draft,user_id:b.user.id}])assert.equal((await request(a,'/api/personal-tasks','POST',{requestId:randomUUID(),draft:bad})).response.status,400);
assert.equal((await request(a,'/api/personal-tasks','POST',{requestId:randomUUID(),draft},{Origin:'https://example.invalid'})).response.status,400);
pass('invalid titles/dates/progress/priority/ownership fields and cross-origin requests are rejected');
assert.equal((await ok(b,'/api/personal-tasks')).tasks.some(row=>row.id===task.id),false);
assert.equal((await request(b,'/api/personal-tasks/'+task.id,'PATCH',{kind:'progress',progress:'done',expectedVersion:1})).response.status,404);
assert.equal((await request(b,'/api/personal-tasks/'+task.id,'DELETE',{expectedVersion:1})).response.status,404);
const denied=await b.client.from('academic_items').select('id').eq('id',task.id);assert.ifError(denied.error);assert.deepEqual(denied.data,[]);
const unchanged=await b.client.from('academic_items').update({title:'not permitted'}).eq('id',task.id).select('id');assert.ifError(unchanged.error);assert.deepEqual(unchanged.data,[]);
pass('Student B cannot read/update/delete Student A data through app API or direct RLS client');
task=await ok(a,'/api/personal-tasks/'+task.id,'PATCH',{kind:'edit',expectedVersion:task.version,draft:{...draft,title:draft.title+' edited',description:'Edited notes',priority:'high'}});assert.equal(task.priority,'high');assert.equal(task.version,2);
task=await ok(a,'/api/personal-tasks/'+task.id,'PATCH',{kind:'progress',progress:'done',expectedVersion:2});assert.ok(task.completed_at);assert.equal(task.version,3);
const duplicate=await ok(a,'/api/personal-tasks/'+task.id,'PATCH',{kind:'progress',progress:'done',expectedVersion:2});assert.equal(duplicate.completed_at,task.completed_at);assert.equal(duplicate.version,3);
const legacy=await a.client.from('personal_task_states').update({progress:'in_progress',completed_at:null}).eq('item_id',task.id);assert.equal(legacy.error?.code,'23514');
task=await ok(a,'/api/personal-tasks/'+task.id,'PATCH',{kind:'progress',progress:'todo',expectedVersion:3});assert.equal(task.completed_at,null);assert.equal(task.version,4);
assert.equal((await request(a,'/api/personal-tasks/'+task.id,'PATCH',{kind:'edit',expectedVersion:1,draft})).response.status,409);
const fresh=(await ok(a,'/api/personal-tasks')).tasks.find(row=>row.id===task.id);assert.equal(fresh.title,draft.title+' edited');assert.equal(fresh.progress,'todo');
pass('edit, completion, replay, reopen, stale-version conflict and fresh reads persist correctly');
const state=await admin.from('personal_task_states').select('progress,priority,completed_at').eq('user_id',a.user.id).eq('item_id',task.id).single();assert.ifError(state.error);assert.equal(state.data.progress,'todo');assert.equal(state.data.priority,'high');assert.equal(state.data.completed_at,null);
await ok(a,'/api/personal-tasks/'+task.id,'DELETE',{expectedVersion:task.version});
for(const table of ['academic_items','personal_task_states','personal_task_courses']){const column=table==='academic_items'?'id':'item_id';const result=await admin.from(table).select(column,{count:'exact',head:true}).eq(column,task.id);assert.ifError(result.error);assert.equal(result.count,0);}
delete fixture.httpTaskId;await writeFile(fixturePath,JSON.stringify(fixture,null,2)+'\n',{mode:0o600});
pass('delete removes the actual saved row and cascading state/course links');
assert.deepEqual(await Promise.all(providerTables.map(providerIds)),providersBefore);
pass('personal completion produces no provider submission attempts/resources/receipts');
evidence.finishedAt=new Date().toISOString();await writeFile(directory+(stage1?'/stage1-http-results.json':'/live-http-results.json'),JSON.stringify(evidence,null,2)+'\n');console.log('PASS: '+evidence.checks.length+' hosted HTTP/Auth/RLS checks. Browser and delivered-email acceptance are separate.');
} finally {
 for(const session of [a,b]){const result=await session.client.auth.signOut({scope:'local'});assert.ifError(result.error);}
}
