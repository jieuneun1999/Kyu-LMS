// Actual Kyu HTTP -> CourseBridge HTTP -> shared hosted Supabase acceptance.
// Creates one labeled realistic acceptance assignment in the existing synthetic AI demo class.
import assert from 'node:assert/strict';
import { randomUUID, createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { pdf } from '../coursebridge/scripts/fixtures.mjs';

const root=new URL('../',import.meta.url);
const dir=new URL('docs/evidence/local/final-core/transfer/',root);
const flowFile=new URL('cutover-flow.json',dir);
let flow;
try {flow=JSON.parse(await readFile(flowFile,'utf8'));}
catch(error) {if(error.code!=='ENOENT')throw error;flow={runId:randomUUID(),startedAt:new Date().toISOString()};await writeFile(flowFile,JSON.stringify(flow));}
const save=()=>writeFile(flowFile,JSON.stringify(flow,null,2));
const CB='http://127.0.0.1:3555',KYU='http://127.0.0.1:3444';
const cbConfig=parseEnv(await readFile(new URL('coursebridge/.env.local',root),'utf8'));
const snapshot=JSON.parse(await readFile(new URL('snapshot.json',dir),'utf8'));
const course=snapshot.tables.cb_classes.find(course=>course.slug==='kyu-ai-demo'||course.code==='KYU-AI-DEMO');
assert.ok(course,'Existing approved synthetic demonstration class missing');
const health=await (await fetch(CB+'/api/health')).json();assert.equal(health.backend,'supabase');
const teacherLogin=await fetch(CB+'/api/auth/login',{method:'POST',headers:{Origin:CB,'Content-Type':'application/json'},
  body:JSON.stringify({email:'teacher@coursebridge.test',password:cbConfig.COURSEBRIDGE_SEED_PASSWORD}),signal:AbortSignal.timeout(90_000)});
assert.equal(teacherLogin.status,200);
const teacherCookie=teacherLogin.headers.get('set-cookie').split(';')[0];
let auth;
try {
async function request(origin,path,cookie,init={}) {
  const response=await fetch(origin+path,{...init,headers:{Cookie:cookie,
    ...(init.method&&init.method!=='GET'?{Origin:origin}:{}),...init.headers},redirect:'manual',signal:AbortSignal.timeout(90_000)});
  const value=await response.json();
  assert.ok(response.ok,'HTTP '+response.status+' at '+path+': '+JSON.stringify(value));
  return value;
}
const teacher=(path,init)=>request(CB,path,teacherCookie,init);
const json=(body,method='POST')=>({method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
if(!flow.assignmentId) {
  const title='Campus printer network — trace and explain the route ('+flow.runId.slice(0,8)+')';
  const listed=await teacher('/api/v1/teacher/assignments?courseId='+course.id);
  let assignment=listed.assignments.find(item=>item.title===title);
  if(!assignment) {
    const due=new Date(flow.startedAt);due.setUTCDate(due.getUTCDate()+7);due.setUTCHours(15,59,0,0);
    ({assignment}=await teacher('/api/v1/teacher/assignments',json({courseId:course.id,title,
      description:'Migration acceptance exercise in the synthetic demo course. Using the Networking Fundamentals lesson, trace a lab computer packet to a printer on another subnet. Identify the source and destination IPv4 networks, the default gateway, and the role of ARP. Explain one reason a successful ping to the gateway does not prove the printer service is available. Submit one PDF containing your route diagram and a short explanation.',
      dueAt:due.toISOString(),maxPoints:20,publish:true})));
  }
  Object.assign(flow,{assignmentId:assignment.id,title,originalDueAt:assignment.dueAt,courseId:course.id});await save();
}
process.loadEnvFile(fileURLToPath(new URL('.env.local',root)));
const origin=process.env.NEXT_PUBLIC_SUPABASE_URL,publishable=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const admin=createClient(origin,process.env.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:'magiclink',email:'briautomates@gmail.com'});assert.equal(linkError,null);
const cookies=[];
auth=createServerClient(origin,publishable,{cookies:{getAll:()=>cookies,setAll:values=>{
  for(const value of values){const i=cookies.findIndex(c=>c.name===value.name);if(i<0)cookies.push(value);else cookies[i]=value;}
}}});
const {data:session,error:sessionError}=await auth.auth.verifyOtp({token_hash:link.properties.hashed_token,type:'magiclink'});
assert.equal(sessionError,null);
const kyuCookie=cookies.map(c=>c.name+'='+c.value).join('; ');
const kyu=(path,init={})=>request(KYU,path,kyuCookie,{...init,headers:{'x-kyu-student':session.user.id,...init.headers}});
assert.equal((await kyu('/api/me')).data.student.id,session.user.id);

// Compile authentication boundaries before starting the adapter's deliberately short upstream deadline.
for(const path of ['/api/v1/me','/api/v1/courses','/api/v1/courses/'+course.id+'/assignments',
  '/api/v1/courses/'+course.id+'/materials','/api/v1/courses/'+course.id+'/announcements',
  '/api/v1/student/submissions']) {
  const response=await fetch(CB+path,{signal:AbortSignal.timeout(90_000)});await response.body.cancel();
  assert.equal(response.status,401,'Unauthenticated provider endpoint must reject access');
}
await kyu('/api/connections/simulated-lms/sync',{method:'POST'});
const synced=(await kyu('/api/academic-data')).data;
const item=synced.providerItems.find(item=>item.external_item_id==='assignment:'+flow.assignmentId||item.title===flow.title);
assert.ok(item,'The real published assignment did not synchronize into Kyu');
flow.itemId=item.id;await save();
const report=pdf('Campus printer network route report',[
  'Migration acceptance submission — synthetic classroom exercise.',
  'The lab computer compares its IPv4 address and subnet mask with the printer address.',
  'For a destination on another subnet, it sends the frame to its default gateway.',
  'ARP resolves the gateway IPv4 address to the local-link destination MAC address.',
  'The router selects a next hop toward the printer subnet. Each link has its own frame addresses.',
  'A gateway ping proves only that the gateway replied. A printer may be offline or its print service blocked.',
]);
const form=new FormData();form.set('file',new File([report],'Campus printer route report.pdf',{type:'application/pdf'}));
const receipt=(await kyu('/api/academic-items/'+item.id+'/simulated-submission',{method:'PUT',body:form})).data;
assert.equal(receipt.confirmed,true);assert.equal(receipt.sha256,createHash('sha256').update(report).digest('hex'));
flow.submissionId=receipt.submissionId;await save();
const roster=await teacher('/api/v1/teacher/assignments/'+flow.assignmentId+'/submissions');
assert.ok(JSON.stringify(roster).includes(flow.submissionId),'Teacher cannot independently see Kyu upload');
if(!flow.feedbackReturned) {
  await teacher('/api/v1/teacher/submissions/'+flow.submissionId+'/return',json({feedback:'Your route explanation correctly distinguishes routing from ARP. Add the actual source and printer subnet labels to your diagram before the next lab.'}));
  flow.feedbackReturned=true;await save();
}
let current=(await teacher('/api/v1/teacher/assignments/'+flow.assignmentId)).assignment;
const later=new Date(flow.originalDueAt);later.setUTCDate(later.getUTCDate()+2);
if(current.dueAt!==later.toISOString()) {
  await teacher('/api/v1/teacher/assignments/'+flow.assignmentId,{...json({dueAt:later.toISOString()},'PATCH'),
    headers:{'Content-Type':'application/json','If-Match':'"'+current.version+'"'}});
}
await kyu('/api/connections/simulated-lms/sync',{method:'POST'});
const final=(await kyu('/api/academic-data')).data;
const same=final.providerItems.filter(entry=>entry.id===flow.itemId);
assert.equal(same.length,1);assert.equal(new Date(same[0].due_at).toISOString(),later.toISOString());
const observed=(await kyu('/api/academic-items/'+item.id+'/simulated-submission')).data;
assert.equal(observed.submission.state,'returned');assert.ok(observed.submission.feedback.text.includes('routing from ARP'));
Object.assign(flow,{completedAt:new Date().toISOString(),providerBackend:health.backend,realKyuHttp:true,
  teacherReadback:true,feedbackReadback:true,sameKyuItemAfterDeadlineEdit:true,fileSha256:receipt.sha256,
  preservedConnection:true,authEvidence:'approved QA magic-link harness; no delivered-email claim',
  browserUrl:KYU+'/work/'+item.id});await save();
} finally {
  if(auth) {
    const result=await auth.auth.signOut({scope:'local'});
    if(result.error)throw new Error('Run-owned Kyu test session logout was not confirmed');
  }
  const out=await fetch(CB+'/api/auth/logout',{method:'POST',headers:{Origin:CB,Cookie:teacherCookie},signal:AbortSignal.timeout(20_000)});
  if(!out.ok)throw new Error('Run-owned CourseBridge test session logout was not confirmed');
  flow.testSessionsClosed=true;await save();
}
console.log(JSON.stringify(flow));
