import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { request } from 'node:http';
const stage1=process.argv.includes('--stage1');
const buildId=(await readFile(stage1?'.next-stage1/BUILD_ID':'.next-cf/BUILD_ID','utf8')).trim();
const manifest=JSON.parse(await readFile('build/cloudflare/kyu/manifest-'+buildId+'.json','utf8'));
const assetOrigin=stage1?'http://127.0.0.1:3461':'http://127.0.0.1:3446';
const publicOrigin=stage1?'http://127.0.0.1:3460':'http://127.0.0.1:3444';
const directCandidate=process.argv.includes('--direct-candidate');
assert.ok(!(stage1&&directCandidate),'Stage 1 uses its own app origin');
const app=directCandidate?'http://127.0.0.1:3445':publicOrigin;
let verified=0;
console.log('VERIFY_STATIC_INTEGRITY');
for(const file of manifest.currentFiles) {
  const response=await fetch(assetOrigin+'/'+file.path,{signal:AbortSignal.timeout(10_000)});
  assert.equal(response.status,200);
  assert.equal(response.headers.get('cache-control'),'public, max-age=31536000, immutable');
  assert.equal(response.headers.get('access-control-allow-origin'),'*');
  assert.equal(response.headers.get('access-control-allow-credentials'),null);
  assert.equal(response.headers.get('set-cookie'),null);
  assert.equal(createHash('sha256').update(Buffer.from(await response.arrayBuffer())).digest('hex'),file.sha256);
  verified++;
}
const sample=manifest.currentFiles[0];
console.log('VERIFY_CONDITIONAL_CACHE');
const conditional=await fetch(assetOrigin+'/'+sample.path,{headers:{'If-None-Match':'"'+sample.sha256+'"'}});
assert.equal(conditional.status,304);
console.log('VERIFY_PRIVATE_ASSET_PATHS');
for(const path of ['/.env.local','/api/me','/server.js','/_next/server/app/home.js','/missing.js']) {
  const response=await fetch(assetOrigin+path);assert.equal(response.status,404);assert.equal(response.headers.get('cache-control'),'no-store');
}
assert.equal((await fetch(assetOrigin+'/'+sample.path,{method:'POST'})).status,405);
console.log('VERIFY_HOST_REJECTION');
const wrongHost=url=>new Promise((resolve,reject)=>{
  const req=request(url,{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);});
  req.on('error',reject);req.end();
});
assert.equal(await wrongHost(assetOrigin+'/'+sample.path),421);
assert.equal(await wrongHost(publicOrigin+'/api/me'),421);
console.log('VERIFY_PRIVATE_APP_CACHE');
for(const path of ['/api/me','/home','/sign-in','/api/ai/citations/7b6c903c-84b0-4094-92d9-6797875ae64e']) {
  const response=await fetch(app+path,{redirect:'manual'});
  assert.match(response.headers.get('cache-control'),/no-store/);
  if(path==='/api/me'||path.startsWith('/api/ai/'))assert.equal(response.status,401);
}
const html=await (await fetch(app+'/sign-in')).text();
console.log('VERIFY_SCRIPT_ORIGIN');
const scripts=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(match=>match[1]);
assert.ok(scripts.length>3&&scripts.every(url=>url.startsWith(assetOrigin+'/_next/static/')));
const result={at:new Date().toISOString(),buildId,assetsVerified:verified,fileCount:manifest.fileCount,totalBytes:manifest.totalBytes,
  largestBytes:manifest.largestBytes,immutableHashMatch:true,conditional304:true,privatePathsDenied:true,
  noCredentialedCors:true,exactHost:true,privateAppCache:true,htmlScriptOrigin:true,directCandidate,publicDeployment:false};
await writeFile('docs/evidence/local/final-core/'+(stage1?'stage1-assets-http.json':'cf-assets-http.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
