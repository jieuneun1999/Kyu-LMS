import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { parseEnv } from 'node:util';

const kyu = parseEnv(await readFile('.env.local', 'utf8'));
const coursebridge = parseEnv(await readFile('coursebridge/.env.local', 'utf8'));
const privateFields = /(?:SECRET(?:_KEY)?|PASSWORD|TOKEN_KEY|API_KEY|DATABASE_URL)$/;
const secrets = new Set();
for (const env of [kyu, coursebridge]) {
  for (const [name, value] of Object.entries(env)) {
    if (!name.startsWith('NEXT_PUBLIC_') && privateFields.test(name) && value.length >= 16) secrets.add(value);
  }
}
assert.ok(secrets.has(kyu.SUPABASE_SECRET_KEY) && secrets.has(coursebridge.COURSEBRIDGE_STORAGE_PASSWORD));
const restrictedPassword = new URL(coursebridge.COURSEBRIDGE_DATABASE_URL).password;
assert.ok(restrictedPassword.length >= 16);
secrets.add(decodeURIComponent(restrictedPassword));

async function browserFiles(directory) {
  const files = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) files.push(...await browserFiles(path));
    else if (entry.isFile()) files.push(path);
  }
  return files;
}

const source = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8' })
  .split('\0').filter(path => path && !path.startsWith('.claude/') && path !== 'AGENTS.md');
const build = [];
for (const directory of ['.next/static', '.next-cf/static', '.next-catalogue/static', '.next-stage1/static', 'coursebridge/.next/static', 'coursebridge/.next-mai-test/static', 'build/cloudflare/kyu/pages', 'build/static-split-proof']) {
  if ((await stat(directory).catch(() => null))?.isDirectory()) build.push(...await browserFiles(directory));
}
const sourceHash = createHash('sha256');
const findings = [];
for (const path of [...new Set(source)].sort()) {
  if (!(await stat(path).catch(() => null))?.isFile()) continue;
  const bytes = await readFile(path);
  sourceHash.update(path).update('\0').update(createHash('sha256').update(bytes).digest());
  if ([...secrets].some(value => bytes.includes(value))) findings.push(path);
}
for (const path of build) {
  const bytes = await readFile(path);
  if ([...secrets].some(value => bytes.includes(value))) findings.push(path);
}

const ignored = ['.env.local', 'coursebridge/.env.local', 'docs/evidence/local/final-core/transfer/runtime-secret.json',
  'docs/evidence/local/final-core/transfer/snapshot.json', 'coursebridge/.data/migration-to-shared-supabase.lock'];
execFileSync('git', ['check-ignore', ...ignored], { stdio: 'pipe' });
for (const path of ignored) assert.ok(!source.includes(path), 'Private input was included in the source scan');
const evidence = { at: new Date().toISOString(), sourceFiles: source.length, browserFiles: build.length,
  sourceSha256: sourceHash.digest('hex'), checkedPrivateValues: secrets.size, findings };
await writeFile('docs/evidence/local/final-core/final-secret-scan.json', JSON.stringify(evidence, null, 2));
console.log(JSON.stringify(evidence));
if (findings.length) process.exitCode = 1;
