// Package browser assets only. No server output, environment, public uploads or private PDFs.
import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstat, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, relative, sep, dirname } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const dist = process.argv.includes('--stage1') ? '.next-stage1' : '.next-cf';
const source = resolve(root, dist, 'static');
const pages = resolve(root, 'build/cloudflare/kyu/pages');
const buildId = (await readFile(resolve(root, dist, 'BUILD_ID'), 'utf8')).trim();
assert.match(buildId, /^[A-Za-z0-9_-]+$/);
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
assert.ok((await lstat(resolve(root, dist, 'standalone/server.js'))).isFile(), 'Finish the standalone build before packaging assets');
async function realDirectories(path) {
  let parent=root;
  for(const part of relative(root,path).split(sep)) {
    assert.ok(part && part!== '..'); parent=resolve(parent,part);
    const info=await lstat(parent);assert.ok(info.isDirectory()&&!info.isSymbolicLink(),'Package ancestor must be a real directory');
  }
}
await realDirectories(source);
async function files(dir) {
  const output = [];
  for (const item of await readdir(dir, { withFileTypes:true })) {
    const path = resolve(dir, item.name);
    assert.ok(!item.isSymbolicLink(), 'Static package refuses symbolic links');
    if (item.isDirectory()) output.push(...await files(path));
    else { assert.ok(item.isFile()); output.push(path); }
  }
  return output;
}
const current = [];
for (const path of await files(source)) {
  const name = relative(source, path).split(sep).join('/');
  assert.match(name, /^[a-zA-Z0-9_./@()[\]-]+$/);
  assert.ok(name.split('/').every(part=>part!=='.'&&part!=='..'));
  assert.match(name, /\.(js|css|woff2?|ttf|otf|json)$/);
  const bytes = await readFile(path);
  assert.ok(bytes.length <= 25 * 1024 * 1024, 'Pages per-file limit exceeded');
  current.push({path:'_next/static/' + name, bytes:bytes.length, sha256:hash(bytes)});
}
await mkdir(pages, {recursive:true});
await realDirectories(pages);
const retained = new Map();
for (const entry of await readdir(dirname(pages), { withFileTypes:true })) {
  if (!/^manifest-[A-Za-z0-9_-]+\.json$/.test(entry.name)) continue;
  assert.ok(entry.isFile(), 'Asset manifest must be a regular file');
  const prior = JSON.parse(await readFile(resolve(dirname(pages),entry.name),'utf8'));
  for (const file of prior.currentFiles) {
    const existing = retained.get(file.path);
    assert.ok(!existing || existing === file.sha256, 'Retained manifests disagree about immutable bytes');
    retained.set(file.path,file.sha256);
  }
}
for (const file of current) {
  assert.ok(!retained.has(file.path) || retained.get(file.path) === file.sha256, 'Immutable asset collision');
  retained.set(file.path,file.sha256);
}
for (const path of await files(pages)) {
  const name=relative(pages,path).split(sep).join('/');
  if (name==='_headers'||name==='404.html') continue;
  assert.ok(/^_next\/static\/[a-zA-Z0-9_./@()[\]-]+\.(js|css|woff2?|ttf|otf|json)$/.test(name)
    && retained.get(name)===hash(await readFile(path)),
    'Publish file is missing from build manifests or differs from its recorded bytes');
}
// Never overwrite a previously served immutable filename with different bytes.
for (const file of current) {
  const target = resolve(pages,file.path);
  assert.ok(target.startsWith(pages + sep));
  const existing = await lstat(target).catch(error => {if(error.code!=='ENOENT') throw error;});
  if (existing) {
    assert.ok(existing.isFile() && !existing.isSymbolicLink());
    assert.equal(hash(await readFile(target)),file.sha256,'Immutable asset collision');
  }
}
for (const file of current) {
  const target = resolve(pages,file.path);
  await mkdir(dirname(target),{recursive:true});
  const bytes = await readFile(resolve(source,file.path.slice('_next/static/'.length)));
  assert.equal(hash(bytes),file.sha256,'Source assets changed while packaging');
  try { await writeFile(target, bytes,{flag:'wx'}); }
  catch(error) {if(error.code!=='EEXIST') throw error;}
}
await writeFile(resolve(pages,'_headers'), '/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n  Access-Control-Allow-Origin: *\n  Cross-Origin-Resource-Policy: cross-origin\n  X-Content-Type-Options: nosniff\n');
// An explicit 404 prevents Pages from treating this directory as a single-page app.
await writeFile(resolve(pages,'404.html'),'<!doctype html><title>Asset unavailable</title><p>Asset unavailable.</p>');
const packaged = [];
for (const path of await files(pages)) {
  const bytes = await readFile(path);
  assert.ok(bytes.length <= 25 * 1024 * 1024);
  packaged.push({path:relative(pages,path).split(sep).join('/'),bytes:bytes.length,sha256:hash(bytes)});
}
assert.ok(packaged.length <= 20_000,'Pages Free file count exceeded, including retained builds');
const manifest = {at:new Date().toISOString(), buildId, pages:'build/cloudflare/kyu/pages',
  currentFiles:current, files:packaged, fileCount:packaged.length,
  totalBytes:packaged.reduce((n,f)=>n+f.bytes,0), largestBytes:Math.max(...packaged.map(f=>f.bytes)),
  functions:0, workerInvocations:0, workerCpuMs:0, workerSubrequests:0};
await writeFile(resolve(pages,'../manifest-'+buildId+'.json'),JSON.stringify(manifest,null,2));
console.log(JSON.stringify({...manifest,currentFiles:current.length,files:packaged.length}));
