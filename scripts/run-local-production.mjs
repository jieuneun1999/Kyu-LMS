// Launch a generated standalone build on the existing local demo port; never deploy or replace a running server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openSync } from 'node:fs';
import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';

const name=process.argv[2];
assert.ok(['kyu','coursebridge'].includes(name),'Choose kyu or coursebridge');
const root=new URL('../',import.meta.url);
const app=name==='kyu'?root:new URL('coursebridge/',root);
const standalone=new URL('.next/standalone/',app);
const port=name==='kyu'?3444:3555;
assert.ok((await stat(new URL('server.js',standalone))).isFile(),'Build the standalone application first');
const listening=await new Promise(resolve=>{
  const socket=connect({host:'127.0.0.1',port});
  socket.setTimeout(3000,()=>{socket.destroy();resolve(true);});
  socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));
});
assert.equal(listening,false,'An existing server owns this port; inspect it before launching another');
for(const path of ['public/','.next/static/']) {
  const source=new URL(path,app),target=new URL(path,standalone);
  if(await stat(source).catch(()=>null)) await cp(source,target,{recursive:true,dereference:true});
}
process.loadEnvFile(fileURLToPath(new URL('.env.local',app)));
const evidence=new URL('docs/evidence/local/final-core/',root);
await mkdir(evidence,{recursive:true});
const stdout=openSync(new URL(name+'-production.stdout.log',evidence),'a');
const stderr=openSync(new URL(name+'-production.stderr.log',evidence),'a');
const worker=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(standalone),
  env:{...process.env,NODE_ENV:'production',PORT:String(port),HOSTNAME:'127.0.0.1',NEXT_TELEMETRY_DISABLED:'1'},
  detached:true,windowsHide:true,stdio:['ignore',stdout,stderr]});
worker.unref();
const started=Date.now();
let ready=false;
while(Date.now()-started<90_000) {
  try {
    const response=await fetch('http://127.0.0.1:'+port+'/api/health',{signal:AbortSignal.timeout(8_000)});
    const data=await response.json();
    if(response.ok&&data.ok===true) {ready=true;break;}
  } catch { /* Readiness is bounded and diagnostics never include runtime environment values. */ }
  await pause(500);
}
assert.ok(ready,'Standalone server did not become ready; inspect its private local logs');
const result={at:new Date().toISOString(),app:name,pid:worker.pid,port,runtime:'Next.js standalone production',
  buildId:(await readFile(new URL('.next/BUILD_ID',app),'utf8')).trim(),ready:true,
  environment:'original ignored server environment; no credential file copied into build',publicDeployment:false};
await writeFile(new URL(name+'-production.json',evidence),JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
