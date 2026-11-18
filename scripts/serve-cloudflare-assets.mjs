// Local Pages-compatible static-only origin. No proxy, Functions, environment loading or cookies.
import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile, lstat } from 'node:fs/promises';
import { resolve, sep } from 'node:path';

const root=resolve(import.meta.dirname,'..');
const pages=resolve(root,'build/cloudflare/kyu/pages');
const stage1=process.argv.includes('--stage1');
const buildId=(await readFile(resolve(root,stage1?'.next-stage1':'.next-cf','BUILD_ID'),'utf8')).trim();
const manifest=JSON.parse(await readFile(resolve(pages,'../manifest-'+buildId+'.json'),'utf8'));
assert.equal(manifest.buildId,buildId);
const assets=new Map();
const mime={js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',
  woff:'font/woff',woff2:'font/woff2',ttf:'font/ttf',otf:'font/otf',json:'application/json'};
for(const file of manifest.files) {
  if(!file.path.startsWith('_next/static/')) continue;
  const path=resolve(pages,file.path);
  assert.ok(path.startsWith(pages+sep));
  const stat=await lstat(path); assert.ok(stat.isFile()&&!stat.isSymbolicLink());
  const bytes=await readFile(path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),file.sha256);
  assets.set('/'+file.path,{bytes,etag:'"'+file.sha256+'"',type:mime[file.path.split('.').at(-1)]});
}
const port=stage1?3461:3446;
const server=createServer((req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  if(req.headers.host!==`127.0.0.1:${port}`) {res.writeHead(421,{'Cache-Control':'no-store'});res.end();return;}
  if(req.method!=='GET'&&req.method!=='HEAD') {res.writeHead(405,{'Allow':'GET, HEAD','Cache-Control':'no-store'});res.end();return;}
  let path;
  try {path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);} catch {res.writeHead(400,{'Cache-Control':'no-store'});res.end();return;}
  const asset=assets.get(path);
  if(!asset) {res.writeHead(404,{'Cache-Control':'no-store'});res.end('Asset unavailable.');return;}
  res.setHeader('Cache-Control','public, max-age=31536000, immutable');
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Cross-Origin-Resource-Policy','cross-origin');
  res.setHeader('ETag',asset.etag);
  if(req.headers['if-none-match']===asset.etag) {res.writeHead(304);res.end();return;}
  res.writeHead(200,{'Content-Type':asset.type,'Content-Length':asset.bytes.length});
  res.end(req.method==='HEAD'?undefined:asset.bytes);
});
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({ready:true,port,buildId,assets:assets.size,functions:0})));
for(const signal of ['SIGINT','SIGTERM']) process.once(signal,()=>server.close());
