import test from 'node:test';
import assert from 'node:assert/strict';
import {useAcademicStore} from '../../src/stores/academic-store.ts';
const task={id:'a4000000-1111-4000-8000-000000000001',title:'Saved A task',description:'Notes',due_at:'2026-11-10T15:59:59Z',created_at:'2026-11-10T00:00:00Z',updated_at:'2026-11-10T00:00:00Z',progress:'todo',priority:'normal',completed_at:null,version:1,course_id:null,course_name:null,course_code:null};
const draft={title:task.title,description:task.description,dueDate:'2026-11-10',courseId:null,priority:'normal',progress:'todo'};
const response=(data,ownerId="A")=>Response.json({ok:true,data,ownerId});
const store=()=>useAcademicStore.getState();
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
test('shared task state waits for confirmation and isolates users and stale responses',async t=>{
const originalFetch=globalThis.fetch;
try{
 await t.test('initial data excludes fake personal tasks, then hydrates saved UUID records',async()=>{
  store().startSession('A');assert.equal(store().items.some(i=>i.source==='personal'),false);
  globalThis.fetch=async()=>response({tasks:[task],courses:[]});await store().loadTasks();assert.equal(store().items.find(i=>i.id===task.id).isDemo,false);
 });
 await t.test('pending duplicate completion clicks make one write and do not change the visible value early',async()=>{
  const wait=deferred();let calls=0;globalThis.fetch=async()=>{calls++;return wait.promise;};
  const first=store().updatePersonalProgress(task.id,'done');assert.equal(store().items.find(i=>i.id===task.id).personalProgress,'todo');
  assert.equal(await store().updatePersonalProgress(task.id,'done'),false);assert.equal(calls,1);
  wait.resolve(response({...task,progress:'done',completed_at:'2026-11-10T01:00:00Z',version:2}));assert.equal(await first,true);assert.equal(store().items.find(i=>i.id===task.id).personalProgress,'done');
 });
 await t.test('failed writes preserve confirmed data and expose retry feedback',async()=>{
  globalThis.fetch=async()=>{throw new Error('network down');};assert.equal(await store().updatePersonalProgress(task.id,'todo'),false);assert.equal(store().items.find(i=>i.id===task.id).personalProgress,'done');assert.ok(store().taskError);assert.deepEqual(store().pendingIds,[]);
 });
 await t.test('an in-flight A write cannot appear after changing to B',async()=>{
  const wait=deferred();globalThis.fetch=async()=>wait.promise;const write=store().saveTask(draft,'a5000000-1111-4000-8000-000000000001');store().startSession('B');wait.resolve(response(task));assert.equal(await write,null);assert.equal(store().items.some(i=>!i.isDemo),false);
 });
 await t.test('a stale list response cannot erase a later confirmed create',async()=>{
  store().startSession('A');const wait=deferred();globalThis.fetch=async(_url,options)=>options.method==='GET'?wait.promise:response(task);
  const loading=store().loadTasks();assert.ok(await store().saveTask(draft,'a5000000-1111-4000-8000-000000000002'));wait.resolve(response({tasks:[],courses:[]}));await loading;assert.ok(store().items.find(i=>i.id===task.id));
 });
 await t.test('an authenticated response for a different account clears the old workspace',async()=>{
  globalThis.fetch=async(_url,options)=>{assert.equal(options.headers['X-Kyu-Student'],'A');return response({tasks:[task],courses:[]},'B');};await store().loadTasks();assert.equal(store().taskStatus,'signed-out');assert.equal(store().items.some(i=>!i.isDemo),false);store().startSession('A');
 });
 await t.test('expired sessions clear saved records before displaying sign-in feedback',async()=>{
  globalThis.fetch=async()=>Response.json({ok:false,error:{code:'UNAUTHENTICATED',message:'Sign in'}},{status:401});await store().loadTasks();assert.equal(store().ownerId,null);assert.equal(store().taskStatus,'signed-out');assert.equal(store().items.some(i=>!i.isDemo),false);
 });
 await t.test('session reset removes saved tasks and course data',async()=>{store().resetSession();assert.equal(store().ownerId,null);assert.equal(store().items.some(i=>!i.isDemo),false);assert.equal(store().courses.some(c=>!c.isDemo),false);});
}finally{globalThis.fetch=originalFetch;store().resetSession();}
});
