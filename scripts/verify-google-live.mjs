import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';
installSafeDiagnostics();
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createServerClient } from '@supabase/ssr';

const project = 'cfabhdbbbwutzgjuplps';
assert.equal(process.argv[2], project, 'Confirm the existing Kyu development project');
const env = Object.fromEntries((await readFile('.env.local', 'utf8')).split(/\r?\n/).filter(line => /^[A-Z][A-Z0-9_]*=/.test(line)).map(line => { const at = line.indexOf('='); return [line.slice(0, at), line.slice(at + 1).replace(/^['"]|['"]$/g, '')]; }));
assert.equal(new URL(env.NEXT_PUBLIC_SUPABASE_URL).hostname, project + '.supabase.co');
assert.equal(env.NEXT_PUBLIC_SITE_URL, 'http://127.0.0.1:3444');
const stage1 = process.argv.includes('--stage1');
const origin = stage1 ? 'http://127.0.0.1:3460' : 'http://127.0.0.1:3444';
const submissionCheck = process.argv.includes('--submission');
const productionHttp = process.argv.includes('--production-http');
assert.ok(!stage1 || productionHttp, 'Stage 1 uses the standalone HTTP candidate');
const fixture = JSON.parse(await readFile('docs/evidence/local/m2/auth-fixture.json', 'utf8'));
assert.equal(fixture.project, project); assert.equal(fixture.users.length, 2);
const evidence = { at: new Date().toISOString(), project, origin, boundary: 'Real existing Supabase QA sessions and local HTTP; no Google consent, Classroom fixture or hosted G2 schema application', checks: [] };
const pass = (name, details = {}) => { evidence.checks.push({ name, ...details }); console.log('PASS: ' + name); };
async function login(user) {
  const jar = new Map();
  const client = createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: values => values.forEach(({ name, value }) => value ? jar.set(name, value) : jar.delete(name)) } });
  const result = await client.auth.signInWithPassword({ email: user.email, password: user.password });
  assert.ifError(result.error); assert.equal(result.data.user.id, user.id);
  return { id: user.id, client, headers: () => ({ Cookie: [...jar].map(([name, value]) => name + '=' + value).join('; '), 'X-Kyu-Student': user.id, Origin: origin, 'Sec-Fetch-Site': 'same-origin', Accept: 'application/json' }) };
}
async function request(session, path, method = 'GET', headers = {}) {
  const response = await fetch(origin + path, { method, redirect: 'manual', headers: { ...(session?.headers() ?? {}), ...headers }, signal: AbortSignal.timeout(60000) });
  const raw = await response.text(); let payload; try { payload = JSON.parse(raw); } catch { payload = null; }
  for (const key of ['SUPABASE_SECRET_KEY', 'GOOGLE_CLASSROOM_CLIENT_SECRET', 'GOOGLE_CLASSROOM_TOKEN_KEY']) if (env[key]) assert.equal(raw.includes(env[key]), false, 'private value must not appear in HTTP response');
  assert.equal(/"(?:access_token|refresh_token|token_ciphertext)"\s*:/.test(raw), false);
  return { response, payload };
}
const routes = [['/api/connections/google','GET'],['/api/connections/google/authorize','POST'],['/api/connections/google/sync','POST'],['/api/connections/google/disconnect','POST'],['/api/academic-data','GET'],['/api/academic-items/00000000-0000-4000-8000-000000000001/progress','POST']];
const missingSubmission = '/api/academic-items/00000000-0000-4000-8000-000000000001/submission';
if (submissionCheck) routes.push([missingSubmission, 'GET'], [missingSubmission, 'PUT'], [missingSubmission + '?action=turn_in', 'POST']);
for (const [path, method] of routes) assert.equal((await request(null, path, method)).response.status, 401);
pass('all checked Google and academic endpoints deny anonymous requests');
const [a,b] = await Promise.all(fixture.users.map(login));
try {
for (const [path, method] of routes) {
  assert.equal((await request(b, path, method, { 'X-Kyu-Student': a.id })).response.status, 401);
  assert.equal((await request(a, path, method, { 'X-Kyu-Student': '' })).response.status, 401);
}
pass('wrong or missing workspace owner is denied before reads or mutations');
for (const [path, method] of routes.filter(([,method]) => method !== 'GET')) {
  // The authorize route rejects the production HTTP origin while resolving Google config.
  const expected = productionHttp && path === '/api/connections/google/authorize' ? 503 : 400;
  assert.equal((await request(a, path, method, { Origin: 'https://example.invalid' })).response.status, expected, path);
  assert.equal((await request(a, path, method, { 'Sec-Fetch-Site': 'cross-site' })).response.status, expected, path);
}
if (productionHttp) {
  assert.equal((await request(a, '/api/connections/google/authorize', 'POST')).response.status, 503);
  pass('production Google OAuth requires a configured HTTPS origin');
}
pass('cross-origin and cross-site mutations fail before provider access');
for (const session of [a,b]) {
  const metadata = await request(session, '/api/connections/google'); assert.equal(metadata.response.status, 200); assert.equal(metadata.payload.ownerId, session.id); assert.equal(metadata.payload.data.canSubmit, false); assert.equal(metadata.payload.data.academicDataMode, 'live');
  const workspace = await request(session, '/api/academic-data'); assert.equal(workspace.response.status, 200); assert.equal(workspace.payload.ownerId, session.id); assert.ok(Array.isArray(workspace.payload.data.tasks)); assert.ok(Array.isArray(workspace.payload.data.providerItems));
  const personal = await request(session, '/api/personal-tasks'); assert.equal(personal.response.status, 200);
  assert.deepEqual(workspace.payload.data.tasks.map(t => t.id).sort(), personal.payload.data.tasks.map(t => t.id).sort());
  assert.match(workspace.response.headers.get('cache-control'), /no-store/);
  evidence.checks.push({ name: 'own metadata and unified workspace match real saved M2 tasks', account: session === a ? 'QA-A' : 'QA-B', personalCount: workspace.payload.data.tasks.length, providerCount: workspace.payload.data.providerItems.length, syncAvailable: metadata.payload.data.syncAvailable, providerReady: workspace.payload.data.providerReady });
}
pass('two real accounts hydrate their own M2 data; sample records are never supplied');
if (submissionCheck) {
  assert.equal((await request(a, missingSubmission)).response.status, 404);
  const snapshot = (await request(a, '/api/academic-data')).payload.data;
  const ordinary = snapshot.providerItems.find(item => item.provider_metadata?.workType === 'ASSIGNMENT');
  assert.ok(ordinary, 'The existing ordinary Classroom pilot fixture must be present');
  const path = '/api/academic-items/' + ordinary.id + '/submission';
  const read = await request(a, path);
  assert.equal(read.response.status, 200);
  assert.equal(read.payload.data.capability, 'read_only', 'Verify with submission pilot disabled');
  assert.equal((await request(b, path)).response.status, 404);
  assert.equal((await request(b, path + '?action=turn_in', 'POST')).response.status, 404);
  pass('the original assignment falls back to Classroom and the other student cannot read or submit it');
}
const callback = await request(a, '/api/connections/google/callback?state=synthetic-invalid&code=synthetic-invalid', 'GET', { Accept: 'text/html' });
assert.equal(callback.response.status, 303); const destination = new URL(callback.response.headers.get('location')); assert.equal(destination.origin, origin); assert.equal(destination.pathname, '/settings'); assert.equal(destination.searchParams.get('google'), 'invalid_input'); assert.equal(destination.searchParams.has('code'), false); assert.equal(destination.searchParams.has('state'), false); assert.equal(callback.response.headers.get('referrer-policy'), 'no-referrer'); assert.match(callback.response.headers.get('set-cookie'), /Max-Age=0/);
pass('browser callback redirects to fixed safe result and clears one-use state cookie');
const evidenceDir = productionHttp ? 'docs/evidence/local/final-core/google' : submissionCheck ? 'docs/evidence/local/g3-g6' : 'docs/evidence/local/g2';
await mkdir(evidenceDir, { recursive: true }); await writeFile(evidenceDir + (stage1 ? '/stage1-http-results.json' : '/live-http-results.json'), JSON.stringify(evidence, null, 2) + '\n');
console.log('No hosted migration, Google grant mutation or Classroom write was performed.');
} finally {
  for (const session of [a,b]) {
    const { error } = await session.client.auth.signOut({ scope: 'local' });
    assert.ifError(error);
  }
}
