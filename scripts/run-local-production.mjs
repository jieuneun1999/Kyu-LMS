// Launch a generated standalone build on the existing local demo port; never deploy or replace a running server.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { openSync } from 'node:fs';
import { cp, mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { fileURLToPath } from 'node:url';
import { setTimeout as pause } from 'node:timers/promises';
import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';

installSafeDiagnostics();

const name=process.argv[2];
assert.ok(['kyu','coursebridge'].includes(name),'Choose kyu or coursebridge');
const root=new URL('../',import.meta.url);
const app=name==='kyu'?root:new URL('coursebridge/',root);
const catalogue=name==='kyu'&&process.argv.includes('--catalogue-local');
const stage1=process.argv.includes('--stage1');
const dist=stage1?(name==='kyu'?'.next-stage1':'.next-mai-test'):
  catalogue?'.next-catalogue':process.argv.includes('--cf-local')&&name==='kyu'?'.next-cf':'.next';
const generated=new URL(dist+'/standalone/',app);
const bundledServer=await stat(new URL('server.js',generated)).catch(()=>null);
const standalone=bundledServer?.isFile()?generated:new URL(name+'/',generated);
const port=name==='kyu'
  ? stage1 ? 3462 : catalogue ? 3449 : process.argv.includes('--preview') ? 3447 : process.argv.includes('--behind-local-proxy') ? 3445 : 3444
  : stage1 ? 3560 : 3555;
assert.ok((await stat(new URL('server.js',standalone))).isFile(),'Build the standalone application first');
const listening=await new Promise(resolve=>{
  const socket=connect({host:'127.0.0.1',port});
  socket.setTimeout(3000,()=>{socket.destroy();resolve(true);});
  socket.once('connect',()=>{socket.destroy();resolve(true);});socket.once('error',()=>resolve(false));
});
assert.equal(listening,false,'An existing server owns this port; inspect it before launching another');
for(const path of ['public/',dist+'/static/']) {
  const source=new URL(path,app),target=new URL(path,standalone);
  if(await stat(source).catch(()=>null)) await cp(source,target,{recursive:true,dereference:true});
}
process.loadEnvFile(fileURLToPath(new URL('.env.local',app)));
const evidence=new URL('docs/evidence/local/final-core/',root);
await mkdir(evidence,{recursive:true});
const runName=name+(stage1?'-stage1':'-production');
const stdout=openSync(new URL(runName+'.stdout.log',evidence),'a');
const stderr=openSync(new URL(runName+'.stderr.log',evidence),'a');
const worker=spawn(process.execPath,['server.js'],{cwd:fileURLToPath(standalone),
  env:{...process.env,NODE_ENV:'production',PORT:String(port),HOSTNAME:'127.0.0.1',NEXT_TELEMETRY_DISABLED:'1'},
  detached:true,windowsHide:true,stdio:['ignore',stdout,stderr]});
worker.unref();
const receipt=new URL(name+(stage1?'-stage1':catalogue?'-catalogue':port===3447?'-preview':'-production')+'.json',evidence);
const result={at:new Date().toISOString(),app:name,pid:worker.pid,port,runtime:'Next.js standalone production',
  buildId:(await readFile(new URL(dist+'/BUILD_ID',app),'utf8')).trim(),dist,ready:false,
  environment:'original ignored server environment; no credential file copied into build',publicDeployment:false};
await writeFile(receipt,JSON.stringify(result,null,2));
const started=Date.now();
while(Date.now()-started<180_000&&worker.exitCode===null) {
  try {
    const response=await fetch('http://127.0.0.1:'+port+'/api/health',{signal:AbortSignal.timeout(8_000)});
    const data=await response.json();
    if(response.ok&&data.ok===true) {result.ready=true;break;}
  } catch { /* Readiness is bounded and diagnostics never include runtime environment values. */ }
  await pause(500);
}
await writeFile(receipt,JSON.stringify(result,null,2));
console.log(JSON.stringify(result));
if(!result.ready)process.exitCode=1;
