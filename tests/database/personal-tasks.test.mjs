import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {PGlite} from '@electric-sql/pglite';
const A='a1000000-1111-4000-8000-000000000001',B='b1000000-1111-4000-8000-000000000002';
const AC='a3000000-1111-4000-8000-000000000001',BC='b3000000-1111-4000-8000-000000000002';
const legacy='a4000000-1111-4000-8000-000000000001',complete='a4000000-1111-4000-8000-000000000002';
const bootstrapSQL="create role anon;create role authenticated;create role service_role bypassrls;create schema auth;grant usage on schema auth,public to anon,authenticated,service_role;create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}');create function auth.uid() returns uuid language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claim.sub',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub')::uuid$$;grant execute on function auth.uid() to public;";
const pg=new PGlite();
async function root(){await pg.exec('reset role');}
async function user(id){await root();await pg.query("select set_config('request.jwt.claim.sub',$1,false)",[id??'']);await pg.exec(id?'set role authenticated':'set role anon');}
async function rpc(name,args){return (await pg.query('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args)).rows[0].value;}
async function fails(code,fn){await assert.rejects(fn,error=>error.code===code);}
const draft=['Task from A','Notes','2026-11-10','normal','todo',AC];
test('M2 migration and CRUD on an isolated PostgreSQL WASM database',async t=>{
try{
 await pg.exec(bootstrapSQL);
 for(const file of ['20261107143000_m1_foundation.sql','20261108110000_m3a_google_oauth.sql'])await pg.exec(await readFile(new URL('../../supabase/migrations/'+file,import.meta.url),'utf8'));
 for(const [id,name,course] of [[A,'A',AC],[B,'B',BC]]){
  await pg.query('insert into auth.users(id,email,raw_user_meta_data) values($1,$2,$3)',[id,name+'@example.invalid',JSON.stringify({full_name:name})]);
  const account=randomUUID();await pg.query("insert into public.connected_accounts(id,user_id,provider,provider_user_id) values($1,$2,'google_classroom',$3)",[account,id,name]);
  await pg.query("insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name,code) values($1,$2,$3,'google_classroom',$4,$5,$6)",[course,id,account,name,name+' course',name+'101']);
 }
 await pg.query("insert into public.academic_items(id,user_id,provider,type,title) values($1,$2,'personal','personal_task','Legacy'),($3,$2,'personal','personal_task','Completed')",[legacy,A,complete]);
 await pg.query("insert into public.personal_task_states(user_id,item_id,progress,completed_at) values($1,$2,'in_progress',null),($1,$3,'done','2026-11-01T12:00:00Z')",[A,legacy,complete]);
 await pg.exec(await readFile(new URL('../../supabase/migrations/20261110120000_m2_personal_tasks.sql',import.meta.url),'utf8'));
 await pg.exec(await readFile(new URL('../../supabase/migrations/20261110130000_m2_nonretryable_conflicts.sql',import.meta.url),'utf8'));
 await t.test('normalization preserves IDs, owners and completed timestamps',async()=>{
  const rows=(await pg.query('select * from public.personal_task_states order by item_id')).rows;
  assert.equal(rows[0].item_id,legacy);assert.equal(rows[0].user_id,A);assert.equal(rows[0].progress,'todo');assert.equal(rows[0].completed_at,null);assert.equal(new Date(rows[1].completed_at).toISOString(),'2026-11-01T12:00:00.000Z');
 });
 let task;
 await t.test('create uses a DB UUID, own course, Manila end of day and idempotent request',async()=>{
  await user(A);const request=randomUUID();task=await rpc('m2_create_personal_task',[request,...draft]);
  assert.match(task.id,/^[0-9a-f-]{36}$/);assert.equal(task.course_id,AC);assert.equal(task.version,1);assert.equal(new Date(task.due_at).toISOString(),'2026-11-10T15:59:59.000Z');
  assert.equal((await rpc('m2_create_personal_task',[request,...draft])).id,task.id);await fails('22023',()=>rpc('m2_create_personal_task',[request,'Different',...draft.slice(1)]));
  const row=(await pg.query('select user_id,course_id from public.academic_items where id=$1',[task.id])).rows[0];assert.equal(row.user_id,A);assert.equal(row.course_id,null);
 });
 await t.test('B cannot read, change, delete or link A records',async()=>{
  await user(B);assert.equal(await rpc('m2_task_json',[task.id]),null);assert.deepEqual(await rpc('m2_list_personal_tasks',[]),[]);
  assert.equal(await rpc('m2_update_personal_task',[task.id,1,...draft.slice(0,5),BC]),null);assert.equal(await rpc('m2_set_personal_progress',[task.id,1,'done']),null);assert.equal(await rpc('m2_delete_personal_task',[task.id,1]),false);
  assert.equal((await pg.query('select * from public.academic_items where id=$1',[task.id])).rows.length,0);
  assert.equal((await pg.query("update public.personal_task_states set priority='high' where item_id=$1 returning *",[task.id])).rows.length,0);
  await fails('22023',()=>rpc('m2_create_personal_task',[randomUUID(),...draft]));
  const b=await rpc('m2_create_personal_task',[randomUUID(),'B task','','2026-11-10','low','todo',null]);
  await fails('23503',()=>pg.query('insert into public.personal_task_courses(user_id,item_id,course_id) values($1,$2,$3)',[B,b.id,AC]));
 });
 await t.test('edit, completion, retry and reopen enforce versions and timestamps',async()=>{
  await user(A);task=await rpc('m2_update_personal_task',[task.id,1,'Updated task','Edited notes','2026-11-11','high','done',AC]);
  assert.equal(task.title,'Updated task');assert.equal(task.priority,'high');assert.ok(task.completed_at);assert.equal(task.version,2);
  const replay=await rpc('m2_set_personal_progress',[task.id,1,'done']);assert.equal(replay.version,2);assert.equal(replay.completed_at,task.completed_at);
  await fails('PT409',()=>rpc('m2_update_personal_task',[task.id,1,...draft]));
  task=await rpc('m2_set_personal_progress',[task.id,2,'todo']);assert.equal(task.version,3);assert.equal(task.completed_at,null);
  assert.equal((await rpc('m2_list_personal_tasks',[])).find(row=>row.id===task.id).title,'Updated task');
 });
 await t.test('database rejects legacy progress, invalid completion and invalid titles',async()=>{
  await fails('23514',()=>pg.query("update public.personal_task_states set progress='in_progress' where item_id=$1",[task.id]));
  await fails('23514',()=>pg.query("update public.personal_task_states set completed_at=now() where item_id=$1",[task.id]));
  await fails('22023',()=>rpc('m2_create_personal_task',[randomUUID(),'  ',...draft.slice(1)]));await fails('22023',()=>rpc('m2_create_personal_task',[randomUUID(),'x'.repeat(301),...draft.slice(1)]));await fails('22023',()=>rpc('m2_create_personal_task',[randomUUID(),...draft.slice(0,4),'in_progress',AC]));
 });
 await t.test('failure after academic insert rolls back the entire create',async()=>{
  await root();await pg.exec("create function public.m2_test_fault() returns trigger language plpgsql as $$begin raise exception 'run-owned injected failure';end$$;create trigger m2_test_fault before insert on public.personal_task_states for each row execute function public.m2_test_fault();");
  const request=randomUUID();await user(A);await fails('P0001',()=>rpc('m2_create_personal_task',[request,...draft]));assert.equal((await pg.query('select id from public.academic_items where personal_request_id=$1',[request])).rows.length,0);
  await root();await pg.exec('drop trigger m2_test_fault on public.personal_task_states;drop function public.m2_test_fault();');
 });
 await t.test('delete cascades state/course link and never produces official submissions',async()=>{
  await user(A);assert.equal(await rpc('m2_delete_personal_task',[task.id,3]),true);assert.equal(await rpc('m2_delete_personal_task',[task.id,3]),false);
  for(const table of ['personal_task_states','personal_task_courses'])assert.equal((await pg.query('select * from public.'+table+' where item_id=$1',[task.id])).rows.length,0);
  for(const table of ['submission_attempts','provider_submissions','submission_resources'])assert.equal((await pg.query('select * from public.'+table)).rows.length,0);
  await root();assert.equal((await pg.query("select has_function_privilege('anon','public.m2_create_personal_task(uuid,text,text,date,text,text,uuid)','execute') as allowed")).rows[0].allowed,false);
 });
 await t.test('existing M1 RLS and M3A OAuth SQL suites remain valid',async()=>{
  const isolated=new PGlite();
  try {
    await isolated.exec(bootstrapSQL);
    for(const migration of ['20261107143000_m1_foundation.sql','20261108110000_m3a_google_oauth.sql','20261110120000_m2_personal_tasks.sql','20261110130000_m2_nonretryable_conflicts.sql']) await isolated.exec(await readFile(new URL('../../supabase/migrations/'+migration,import.meta.url),'utf8'));
    for(const file of ['m1_rls.sql','m3a_google_oauth.sql']) await isolated.exec(await readFile(new URL('../../supabase/tests/'+file,import.meta.url),'utf8'));
  } finally {await isolated.close();}
 });
}finally{await pg.close();}
});
