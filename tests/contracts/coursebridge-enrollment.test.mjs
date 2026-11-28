import test from 'node:test';
import assert from 'node:assert/strict';
import { CourseBridgeClient } from '../../src/server/integrations/simulated-lms/client.ts';
import { simulatedLmsConnection } from '../../src/server/integrations/simulated-lms/connection.ts';
import { joinSimulatedClass, parseJoinCode } from '../../src/server/integrations/simulated-lms/enrollment.ts';
import { seal } from '../../src/server/integrations/google-classroom/oauth.ts';

const KEY = Buffer.alloc(32, 7);
const USER = 'f0000000-0000-4000-8000-000000000001';
const STUDENT = 'e0000000-0000-4000-8000-000000000001';
const ACCOUNT = 'd0000000-0000-4000-8000-000000000001';
const PROVIDER = { mode: 'simulation', style: 'teams_style' };
const COURSE = { id: 'c0000000-0000-4000-8000-000000000001', title: 'Networking Fundamentals', code: 'NET101', section: 'A', description: '', status: 'active', webUrl: 'http://127.0.0.1:3555/student/classes/c' };
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

function withEnv(run) {
  const previous = process.env;
  const fetchBefore = globalThis.fetch;
  process.env = { ...previous,
    SIMULATED_LMS_ENABLED: 'true', SIMULATED_LMS_BASE_URL: 'http://127.0.0.1:3555', SIMULATED_LMS_CLIENT_ID: 'kyu-local',
    SIMULATED_LMS_TOKEN_KEY: KEY.toString('base64'), NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3444',
    SUPABASE_SECRET_KEY: 'test-key', NEXT_PUBLIC_SUPABASE_URL: 'https://kyu.test' };
  return Promise.resolve(run()).finally(() => { process.env = previous; globalThis.fetch = fetchBefore; });
}

function storedGrant(scopes) {
  const tokens = { accessToken: 'a'.repeat(43), refreshToken: 'r'.repeat(43), expiresAt: Date.now() + 3_600_000, scopes };
  return { student_id: STUDENT, account_id: ACCOUNT, version: 'v0000000-0000-4000-8000-000000000001', status: 'connected',
    ciphertext: seal(JSON.stringify(tokens), KEY, `kyu:simulated-lms:${USER}:kyu-local:${STUDENT}`) };
}

test('class codes are normalized and malformed codes never reach CourseBridge', () => {
  assert.equal(parseJoinCode(' net2ab '), 'NET2AB');
  for (const bad of ['', 'ABC', 'ABCDEFG', 'ABC10O', null, 42]) assert.throws(() => parseJoinCode(bad), { code: 'INVALID_INPUT' });
});

test('client enroll parses the joined class and maps a missing enrollment grant to PERMISSION_REQUIRED', async () => {
  const sent = [];
  const transport = async (url, init) => {
    sent.push({ path: new URL(url).pathname, body: init.body, auth: init.headers.Authorization });
    const code = JSON.parse(init.body).joinCode;
    if (code === 'NOPERM') return json(403, { error: { code: 'INSUFFICIENT_SCOPE', message: 'This request needs the enrollments.write scope.' } });
    if (code === 'ZZZZZZ') return json(404, { error: { code: 'NOT_FOUND', message: 'No active class uses that code. Check it with your instructor.' } });
    if (code === 'LIVEXX') return json(201, { provider: { mode: 'live', style: 'teams' }, course: COURSE, alreadyEnrolled: false });
    return json(201, { provider: PROVIDER, course: COURSE, alreadyEnrolled: false });
  };
  const client = new CourseBridgeClient('http://127.0.0.1:3555', 't'.repeat(40), { transport });
  const joined = await client.enroll('NETAAA');
  assert.equal(joined.course.code, 'NET101');
  assert.equal(joined.alreadyEnrolled, false);
  assert.deepEqual(JSON.parse(sent[0].body), { joinCode: 'NETAAA' }, 'Kyu never sends a student id');
  assert.equal(sent[0].path, '/api/v1/enrollments');
  await assert.rejects(client.enroll('NOPERM'), { code: 'PERMISSION_REQUIRED' });
  await assert.rejects(client.enroll('ZZZZZZ'), (e) => e.code === 'PROVIDER_REJECTED' && /No active class/.test(e.message));
  await assert.rejects(client.enroll('LIVEXX'), { code: 'UNAVAILABLE' });
});

test('new connections request class joining, keep the old scopes required, and can open the create-account screen', () => withEnv(async () => {
  globalThis.fetch = async () => json(200, { flow_id: 'flow' });
  const create = new URL((await simulatedLmsConnection().begin(USER, 'create_account')).url);
  assert.equal(create.pathname, '/oauth/authorize');
  assert.equal(create.searchParams.get('scope'), 'coursework.read materials.read submissions.write enrollments.write');
  assert.equal(create.searchParams.get('prompt'), 'create');
  assert.equal(create.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(create.searchParams.has('login_hint'), false, 'no Kyu email travels in the URL');
  const signIn = new URL((await simulatedLmsConnection().begin(USER)).url);
  assert.equal(signIn.searchParams.has('prompt'), false);
}));

test('an existing grant without class joining asks for permission instead of calling CourseBridge', () => withEnv(async () => {
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(new URL(url).pathname);
    return json(200, storedGrant(['coursework.read', 'materials.read', 'submissions.write']));
  };
  await assert.rejects(joinSimulatedClass(USER, 'NETAAA'), { code: 'PERMISSION_REQUIRED' });
  assert.deepEqual(calls, ['/rest/v1/rpc/kyu_simulated_lms_connection']);
}));

test('a granted join schedules the account when the inline sync cannot finish', () => withEnv(async () => {
  const patches = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url);
    if (u.pathname === '/rest/v1/rpc/kyu_simulated_lms_connection') return json(200, storedGrant(['coursework.read', 'materials.read', 'submissions.write', 'enrollments.write']));
    if (u.pathname === '/api/v1/enrollments') return json(201, { provider: PROVIDER, course: COURSE, alreadyEnrolled: false });
    if (init.method === 'PATCH') { patches.push({ table: u.pathname, id: u.searchParams.get('id'), body: JSON.parse(init.body) }); return new Response(null, { status: 204 }); }
    return json(503, {});
  };
  const result = await joinSimulatedClass(USER, 'NETAAA');
  assert.deepEqual(result.course, { title: 'Networking Fundamentals', code: 'NET101', section: 'A' });
  assert.equal(result.synced, false);
  const due = patches.find((p) => p.table === '/rest/v1/connected_accounts' && p.id === `eq.${ACCOUNT}`);
  assert.ok(due && typeof due.body.next_sync_at === 'string', 'account pulled forward for the scheduler');
}));
