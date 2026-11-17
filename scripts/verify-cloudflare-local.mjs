// A local workerd smoke test. No Cloudflare account, deployment, containers or public exposure.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { parseEnv } from 'node:util';
import { unstable_dev } from 'wrangler';

const name=process.argv[2];assert.ok(['kyu','coursebridge'].includes(name));
const root=new URL('../',import.meta.url);
const app=name==='kyu'?root:new URL('coursebridge/',root);
const original=process.cwd();
const localEnv=parseEnv(await readFile(new URL('.env.local',app),'utf8'));
const redact=text=>Object.values(localEnv).filter(value=>value.length>=8)
  .reduce((value,secret)=>value.replaceAll(secret,'[REDACTED]'),text)
  .replace(/sb_secret_[A-Za-z0-9_-]+/g,'[REDACTED]')
  .replace(/Bearer\s+[A-Za-z0-9_.-]+/g,'Bearer [REDACTED]');
const stdout=process.stdout.write,stderr=process.stderr.write;
const diagnostics=[];
let diagnosticBytes=0;
function capture(chunk,encoding,callback) {
  const text=Buffer.from(chunk).toString('utf8');
  if(diagnosticBytes<1_000_000)diagnostics.push(text);
  diagnosticBytes+=Buffer.byteLength(text);
  if(typeof encoding==='function')encoding();
  if(typeof callback==='function')callback();
  return true;
}
process.stdout.write=capture;process.stderr.write=capture;
process.chdir(fileURLToPath(app));
process.env.WRANGLER_SEND_METRICS='false';
process.env.CLOUDFLARE_INCLUDE_PROCESS_ENV='false';
process.env.CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV='true';
process.env.CI='true';
let worker;
const result={at:new Date().toISOString(),app:name,runtime:'local workerd',publicDeployment:false,containers:false};
try {
  await readFile(new URL('.open-next/worker.js',app));
  worker=await unstable_dev('.open-next/worker.js',{config:'wrangler.jsonc',envFiles:['.env.local'],ip:'127.0.0.1',port:name==='kyu'?3446:3556,
    local:true,inspect:false,persist:false,logLevel:'error',
    experimental:{forceLocal:true,enableContainers:false,watch:false,showInteractiveDevSession:false,
      disableDevRegistry:true,disableExperimentalWarning:true}});
  const health=await worker.fetch('/api/health',{signal:AbortSignal.timeout(30_000)});
  result.healthStatus=health.status;
  const raw=await health.text();
  try {
    const body=JSON.parse(raw);
    result.healthOk=body.ok===true;
    if(body.backend==='supabase')result.backend='supabase';
  } catch {result.healthOk=false;}
  if(!health.ok)await writeFile(new URL('docs/evidence/local/final-core/'+name+'-workerd-response.txt',root),redact(raw).slice(0,16_000));
  const page=await worker.fetch(name==='kyu'?'/sign-in':'/login',{signal:AbortSignal.timeout(30_000)});
  result.signInStatus=page.status;await page.body?.cancel();
  result.ready=result.healthStatus===200&&result.healthOk===true&&result.signInStatus===200;
} catch(error) {
  // Wrangler/request errors may contain configuration or headers; never echo those objects.
  result.ready=false;result.errorType=error?.name??'Error';
} finally {
  if(worker)await worker.stop();
  process.stdout.write=stdout;process.stderr.write=stderr;
  process.chdir(original);
  await writeFile(new URL('docs/evidence/local/final-core/'+name+'-workerd-diagnostic.log',root),redact(diagnostics.join('')).slice(0,64_000));
  await writeFile(new URL('docs/evidence/local/final-core/'+name+'-workerd.json',root),JSON.stringify(result,null,2));
}
console.log(JSON.stringify(result));
if(!result.ready)process.exitCode=1;
