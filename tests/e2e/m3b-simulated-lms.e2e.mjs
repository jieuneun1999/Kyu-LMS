// M3B end-to-end: real CourseBridge (HTTP, running on 127.0.0.1:3555) + real Kyu adapter code + every Kyu migration
// executed by PGlite behind a local stand-in for Supabase's /rest/v1/rpc endpoint. Hosted Supabase is never contacted.
// Run (CourseBridge dev server must be up and seeded):
//   node --experimental-strip-types --import ./tests/helpers/register-paths.mjs --test tests/e2e/m3b-simulated-lms.e2e.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { randomBytes, randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';
import { docx, pdf } from '../../coursebridge/scripts/fixtures.mjs';
import { setupLectureRealtime } from '../helpers/lecture-realtime-sandbox.mjs';

const CB = process.env.COURSEBRIDGE_URL ?? 'http://127.0.0.1:3555';
const SERVICE_KEY = 'sb_secret_e2e_' + randomBytes(8).toString('hex');
const OWNER = randomUUID();
const run = promisify(execFile);
const testIndex = process.env.KYU_TEST_NVIDIA_EMBEDDINGS === '1';
const testAssistantControl = process.env.KYU_TEST_ASSISTANT_CONTROL === '1';
const testKnowledge = testIndex || testAssistantControl;
if (testIndex && testAssistantControl) throw new Error('Run the live provider and assistant control separately.');
const lessonName = 'PM_Lesson_01_Agile_Delivery_Dependencies_and_Risk_Tracking.pdf';

function seedPassword(text) {
  for (const line of text.split(/\r?\n/)) { const m = /^COURSEBRIDGE_SEED_PASSWORD=(.+)$/.exec(line.trim()); if (m) return m[1]; }
  throw new Error('COURSEBRIDGE_SEED_PASSWORD missing from coursebridge/.env.local');
}

async function login(email, password) {
  const res = await fetch(`${CB}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: CB }, body: JSON.stringify({ email, password }) });
  assert.equal(res.status, 200, `login ${email}`);
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0];
  assert.match(cookie, /^cb_session=/);
  return (path, init = {}) => fetch(`${CB}${path}`, { ...init, redirect: 'manual', headers: {
    Cookie: cookie, ...(init.method && !['GET', 'HEAD'].includes(init.method) ? { Origin: CB } : {}), ...init.headers,
  } });
}
const json = (body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('M3B end-to-end: teacher publishes, student connects Kyu, syncs, turns in through Kyu, teacher returns and edits the deadline', async (t) => {
  assert.equal(new URL(CB).hostname, "127.0.0.1", "Use an isolated loopback CourseBridge.");
  const health = await fetch(`${CB}/api/health`, { signal: AbortSignal.timeout(10_000) });
  assert.equal(health.status, 200);
  assert.equal((await health.json()).backend, "pglite", "This test creates coursework. Use a disposable PGlite instance.");
  // --- Kyu database (all migrations) and a minimal Supabase RPC stand-in ---------------------------------------------
  const pg = new PGlite({ extensions: { vector } });
  t.after(() => pg.close());
  await pg.exec("create role anon; create role authenticated; create role service_role bypassrls; create schema auth; grant usage on schema auth,public to anon,authenticated,service_role; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb default '{}'); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant execute on function auth.uid() to public;");
  await setupLectureRealtime(pg);
  const dir = new URL('../../supabase/migrations/', import.meta.url);
  for (const f of (await readdir(dir)).filter((n) => n.endsWith('.sql')).sort()) await pg.exec(await readFile(new URL(f, dir), 'utf8'));
  await pg.query('insert into auth.users(id) values($1)', [OWNER]);
  const rpcCalls = [];
  let queue = Promise.resolve();
  const server = createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => { queue = queue.then(async () => {
      const m = /^\/rest\/v1\/rpc\/(kyu_simulated_lms_(?:connection|sync|submission)|kyu_ai_knowledge)$/.exec(req.url ?? '');
      if (req.method !== 'POST' || !m || (m[1] === 'kyu_ai_knowledge' && !testKnowledge) || req.headers.apikey !== SERVICE_KEY) { res.writeHead(404).end('{}'); return; }
      const body = JSON.parse(raw);
      const names = Object.keys(body);
      rpcCalls.push(`${m[1]}:${body.p_action}`);
      try {
        await pg.exec('reset role; set role service_role');
        const { rows } = await pg.query(`select public.${m[1]}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, names.map((n) => body[n]));
        await pg.exec('reset role');
        res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(rows[0].r));
      } catch (error) {
        await pg.exec('reset role');
        res.writeHead(400, { 'Content-Type': 'application/json' }).end(JSON.stringify({ code: error.code, message: error.message }));
      }
    }); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    const port = server.address().port;
    Object.assign(process.env, {
      SIMULATED_LMS_ENABLED: 'true', SIMULATED_LMS_BASE_URL: CB, SIMULATED_LMS_CLIENT_ID: 'kyu-local',
      SIMULATED_LMS_TOKEN_KEY: randomBytes(32).toString('base64'), NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3444',
      SUPABASE_SECRET_KEY: SERVICE_KEY, NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${port}`,
      KYU_AI_KNOWLEDGE_ENABLED: testKnowledge ? 'true' : 'false',
    });
    const { simulatedLmsConnection } = await import('../../src/server/integrations/simulated-lms/connection.ts');
    const { syncSimulatedLms } = await import('../../src/server/integrations/simulated-lms/sync.ts');
    const { submitToSimulatedLms, inspectSimulatedSubmission } = await import('../../src/server/integrations/simulated-lms/submission.ts');
    const { taskSnapshot } = await import('../../src/features/personal-tasks/client.ts');
    const { observationLabel } = await import('../../src/features/simulated-lms/contract.ts');
    const snapshot = async () => {
      await pg.exec('reset role');
      await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [OWNER]);
      await pg.exec('set role authenticated');
      const raw = (await pg.query('select public.m3a_academic_snapshot() as v')).rows[0].v;
      await pg.exec('reset role');
      return { raw, parsed: taskSnapshot(raw) };
    };
    const root = async (sql, params = []) => { await pg.exec('reset role'); return (await pg.query(sql, params)).rows; };

    const password = process.env.COURSEBRIDGE_SEED_PASSWORD ??
      seedPassword(await readFile(new URL('../../coursebridge/.env.local', import.meta.url), 'utf8'));
    const teacher = await login('teacher@coursebridge.test', password);
    const alex = await login('alex.reyes@coursebridge.test', password);
    const tag = randomBytes(3).toString('hex').toUpperCase();
    const due = new Date(Date.now() + 3 * 86_400_000); due.setUTCHours(15, 59, 0, 0);
    let course, assignment, material, connection, itemId, receipt;

    await t.test('1. teacher creates a class, publishes an assignment, posts a material and an announcement', async () => {
      let res = await teacher('/api/v1/teacher/courses', json({ title: `E2E Systems ${tag}`, code: `E2E-${tag}`, section: 'BSIT 3B', description: 'M3B end-to-end class' }));
      assert.equal(res.status, 201); course = (await res.json()).course;
      res = await teacher('/api/v1/teacher/assignments', json({ courseId: course.id, title: `Capstone Proposal ${tag}`, description: 'Two pages.', dueAt: due.toISOString(), maxPoints: 100, publish: true }));
      assert.equal(res.status, 201); assignment = (await res.json()).assignment; assert.equal(assignment.state, 'published');
      const form = new FormData();
      form.set('courseId', course.id); form.set('assignmentId', assignment.id);
      if (testKnowledge) {
        const bytes = await readFile(new URL(`../fixtures/mai-lessons/${lessonName}`, import.meta.url));
        form.set('title', lessonName); form.set('category', 'pdf');
        form.set('file', new File([bytes], lessonName, { type: 'application/pdf' }));
      } else {
        form.set('title', `Proposal Template ${tag}.docx`); form.set('category', 'docx');
        form.set('file', new File([docx('Proposal Template', ['Problem', 'Objectives'])], 'Proposal Template.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }));
      }
      res = await teacher('/api/v1/teacher/materials', { method: 'POST', body: form });
      assert.equal(res.status, 201); material = (await res.json()).material;
      res = await teacher('/api/v1/teacher/announcements', json({ courseId: course.id, title: `Welcome ${tag}`, body: 'Proposal template is posted.' }));
      assert.equal(res.status, 201);
    });

    await t.test('2. student joins with the code and connects Kyu through CourseBridge consent (PKCE)', async () => {
      const res = await alex('/api/v1/student/enrollments', json({ joinCode: course.joinCode }));
      assert.equal(res.status, 201);
      connection = simulatedLmsConnection();
      const flow = await connection.begin(OWNER);
      const url = new URL(flow.url);
      assert.equal(url.origin, CB); assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
      const decision = new URLSearchParams(url.searchParams); decision.set('decision', 'allow');
      const consent = await alex('/oauth/authorize/decision', { method: 'POST', body: decision, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } });
      assert.equal(consent.status, 303);
      const back = new URL(consent.headers.get('location'));
      assert.equal(back.pathname, '/api/connections/simulated-lms/callback'); assert.equal(back.searchParams.get('state'), flow.state);
      const saved = await connection.callback(OWNER, flow.state, back.searchParams.get('code'));
      assert.equal(saved.displayName, 'Alex Reyes');
      await assert.rejects(connection.callback(OWNER, flow.state, back.searchParams.get('code')), { code: 'AUTHORIZATION_EXPIRED' }, 'consumed state cannot be replayed');
      const [row] = await root("select token_ciphertext from kyu_private.simulated_lms_connections where user_id=$1", [OWNER]);
      assert.match(row.token_ciphertext, /^v1\./, 'tokens are sealed at rest');
    });

    await t.test('3. sync lands the class, assignment, material and announcement in Kyu; drafts stay hidden', async () => {
      const result = await syncSimulatedLms(OWNER);
      assert.equal(result.status, 'succeeded');
      const { parsed } = await snapshot();
      const c = parsed.courses.find((x) => x.name === `E2E Systems ${tag}`);
      assert.ok(c); assert.equal(c.provider, 'simulated_lms');
      const work = parsed.tasks.find((i) => i.title === `Capstone Proposal ${tag}`);
      assert.ok(work, 'assignment appears as work (Home / My Work / Calendar source)');
      assert.equal(work.dueAt.toISOString(), due.toISOString()); assert.equal(work.officialStatus, 'unknown'); assert.equal(work.source, 'simulated_lms');
      itemId = work.id;
      assert.ok(parsed.materials.some((m) => m.material.materialId === material.id), 'material in the course rail');
      assert.ok(parsed.events.some((e) => e.title === `Welcome ${tag}` && e.source === 'simulated_lms'), 'announcement in Updates');
      assert.ok(!parsed.tasks.some((i) => i.title === 'SQL Query Laboratory'), 'draft assignment never synced');
      assert.ok(!JSON.stringify(parsed).includes('Microsoft'), 'no Microsoft naming anywhere in the snapshot');
    });

    if (testAssistantControl) await t.test('Learn and Practice use authorized PDF excerpts and keep grounding markers out of the reply (provider doubles)', async () => {
      const { indexDocument } = await import('../../src/server/ai/index-document.ts');
      const { nvidiaEmbedder } = await import('../../src/server/ai/embeddings.ts');
      const { grounded } = await import('../../src/server/ai/assistant.ts');
      const { knowledge, fetchCourseBridgeDocument } = await import('../../src/server/ai/knowledge.ts');
      const account = (await connection.accessGrant(OWNER)).accountId;
      const [{ id: courseId }] = await root('select id from public.courses where external_course_id=$1', [course.id]);
      const secret = randomBytes(32).toString('hex');
      const requests = [];
      const webhook = createServer(async (req, res) => {
        try {
          assert.equal(req.method, 'POST');
          assert.equal(req.url, '/webhook-test/kyu-study-answer');
          assert.equal(req.headers['x-kyu-assistant-token'], secret);
          let raw = '';
          for await (const chunk of req) raw += chunk;
          const body = JSON.parse(raw);
          assert.deepEqual(Object.keys(body).sort(), ['budgetMs', 'mode', 'passages', 'query']);
          assert.ok(body.budgetMs >= 2000 && body.budgetMs <= 34000);
          assert.ok(body.passages.length && body.passages.every(p => Number.isInteger(p.source) && p.text.length > 0));
          assert.ok(body.passages.some(p => /dependenc|critical path/i.test(p.text)));
          requests.push(body.mode);
          const content = body.mode === 'learn' ? 'A delayed dependency may move its successor [1].' : 'Which activity should move if its prerequisite slips? [1]';
          res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ content }));
        } catch {
          res.writeHead(400).end();
        }
      });
      await new Promise(resolve => webhook.listen(0, '127.0.0.1', resolve));
      Object.assign(process.env, {
        NVIDIA_EMBEDDING_ENABLED: 'true', NVIDIA_API_KEY: 'synthetic-control', NVIDIA_EMBEDDING_DIMENSIONS: '2048',
        KYU_AI_N8N_WEBHOOK_URL: `http://127.0.0.1:${webhook.address().port}/webhook-test/kyu-study-answer`,
        KYU_AI_N8N_WEBHOOK_SECRET: secret,
      });
      const actualFetch = globalThis.fetch;
      const embedModes = [];
      globalThis.fetch = (url, init) => {
        if (String(url) !== 'https://integrate.api.nvidia.com/v1/embeddings') return actualFetch(url, init);
        const { model, input, input_type } = JSON.parse(init.body);
        embedModes.push(input_type);
        return Promise.resolve(Response.json({ model, data: input.map((_, index) => ({ index, embedding: [1, ...Array(2047).fill(0)] })) }));
      };
      try {
        const job = await knowledge('claim_coursebridge_pdf', null, { courseIds: [course.id] });
        assert.equal(job.materialId, material.id);
        assert.equal(job.accountId, account);
        const bytes = await fetchCourseBridgeDocument(OWNER, account, job.materialId, job.hash, job.mimeType);
        const indexed = await indexDocument(bytes, job.mimeType, nvidiaEmbedder());
        assert.deepEqual(await knowledge('finish', null, { ...indexed, jobId: job.jobId, leaseId: job.leaseId, itemId: job.itemId }), { accepted: true });
        const learn = await grounded(OWNER, 'learn', courseId, 'How does a critical path dependency affect the schedule?', undefined, undefined, undefined, { provider: 'simulated_lms' });
        const practice = await grounded(OWNER, 'practice', courseId, 'Give me a practice question about project dependencies.', undefined, undefined, undefined, { provider: 'simulated_lms' });
        assert.equal(learn.content, 'A delayed dependency may move its successor.');
        assert.equal(practice.content, 'Which activity should move if its prerequisite slips?');
        for (const answer of [learn, practice]) {
          assert.doesNotMatch(answer.content, /\[\d+\]/);
          assert.equal(answer.status, 'grounded_answer');
          assert.ok(answer.sources.includes(`${job.itemId}:${job.hash}`));
        }
        await assert.rejects(grounded(randomUUID(), 'learn', courseId, 'What is a dependency?', undefined, undefined, undefined, { provider: 'simulated_lms' }), { code: 'PROVIDER_DISCONNECTED' });
        assert.deepEqual(requests, ['learn', 'practice']);
        assert.ok(embedModes.includes('passage'));
        assert.deepEqual(embedModes.slice(-2), ['query', 'query']);
      } finally {
        globalThis.fetch = actualFetch;
        await new Promise(resolve => webhook.close(resolve));
      }
    });

    if (testIndex) await t.test('the worker embeds an uploaded CourseBridge lesson with NVIDIA and activates pgvector rows', async () => {
      const startWorker = () => run(process.execPath, [
        '--experimental-strip-types', '--import', './tests/helpers/register-paths.mjs', 'scripts/ai-ingest.mjs', '--once',
      ], { env: process.env, timeout: 75_000 });
      await startWorker();
      const { parsed } = await snapshot();
      const assignmentCourse = parsed.courses.find(c => c.externalId === course.id) ?? parsed.courses.find(c => c.name === `E2E Systems ${tag}`);
      assert.ok(assignmentCourse);
      const { nvidiaEmbedder } = await import('../../src/server/ai/embeddings.ts');
      const { knowledge, fetchCourseBridgeDocument } = await import('../../src/server/ai/knowledge.ts');
      const adapter = nvidiaEmbedder();
      assert.ok(adapter);
      const query = 'What happens when a dependency on the critical path slips?';
      const { vectors: [embedding] } = await adapter.embed([query], 'query');
      const args = { courseId: assignmentCourse.id, query, vector: embedding, model: adapter.identity, dimensions: adapter.dimensions };
      const matches = await knowledge('retrieve', OWNER, args);
      const match = matches.find(p => p.materialId === material.id);
      assert.ok(match?.snippet, 'the posted file has a retrievable live chunk');
      assert.ok(match.location.page >= 1 && match.location.page <= 4);
      const bytes = await fetchCourseBridgeDocument(OWNER, match.accountId, match.materialId, match.hash, match.mimeType);
      assert.ok(bytes.length > 0);
      const unrelated = await knowledge('retrieve', randomUUID(), args);
      assert.deepEqual(unrelated, []);
      if (process.env.KYU_AI_N8N_WEBHOOK_URL && process.env.KYU_AI_N8N_WEBHOOK_SECRET) {
        process.env.KYU_AI_SYNTHETIC_QUESTIONS_JSON = JSON.stringify([query, 'Give me a new practice question about project dependencies.']);
        const { grounded } = await import('../../src/server/ai/assistant.ts');
        const learned = await grounded(OWNER, 'learn', assignmentCourse.id, query);
        assert.match(learned.content, /\[\d+\]/);
        assert.ok(learned.actions.length > 0 && learned.actions.every(action =>
          action.href.startsWith(`/api/ai/citations/${match.itemId}#page=`) && /#page=[1-4]$/.test(action.href)));
        const practiced = await grounded(OWNER, 'practice', assignmentCourse.id, 'Give me a new practice question about project dependencies.');
        assert.match(practiced.content, /\[\d+\]/);
        assert.ok(practiced.actions.length > 0);
      }
      await syncSimulatedLms(OWNER);
      const [{ n }] = await root(`select count(*)::int as n from kyu_private.ai_ingestion_jobs j
        join kyu_private.ai_material_sources s on s.id=j.source_id where s.external_material=$1`, [material.id]);
      assert.equal(n, 1, 'unchanged material does not queue another embedding job');
    });

    await t.test('4-5. personal-progress guard blocks provider checklist tampering while CourseBridge submission reads back "Simulation confirmed"', async () => {
      await pg.exec('reset role');
      await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [OWNER]);
      await pg.exec('set role authenticated');
      await assert.rejects(
        pg.query('select public.m3a_set_provider_progress($1, 1, $2)', [itemId, 'done']),
        { code: '42501' },
      );
      await assert.rejects(
        pg.query('insert into public.personal_task_states(user_id, item_id, progress) values ($1, $2, $3) on conflict (user_id, item_id) do update set progress = excluded.progress', [OWNER, itemId, 'done']),
        { code: '42501' },
      );
      await pg.exec('reset role');

      const bytes = pdf('Capstone Proposal', ['Problem statement', 'Objectives']);
      const request = () => { const f = new FormData(); f.set('file', new File([bytes], 'proposal.pdf', { type: 'application/pdf' })); return new Request('http://127.0.0.1:3444/x', { method: 'PUT', body: f }); };
      receipt = await submitToSimulatedLms(OWNER, itemId, request());
      assert.equal(receipt.confirmed, true); assert.equal(receipt.state, 'turned_in'); assert.equal(receipt.fileName, 'proposal.pdf');
      const retry = await submitToSimulatedLms(OWNER, itemId, request());
      assert.equal(retry.submissionId, receipt.submissionId, 'idempotent retry reuses the same CourseBridge submission');
      const [row] = await root('select official_state, simulated_state, simulation_confirmed_at from public.provider_submissions where item_id=$1', [itemId]);
      assert.equal(row.official_state, 'unknown'); assert.equal(row.simulated_state, 'turned_in'); assert.ok(row.simulation_confirmed_at);
      const roster = await (await teacher(`/api/v1/teacher/assignments/${assignment.id}/submissions`)).json();
      const mine = JSON.stringify(roster);
      assert.ok(mine.includes(receipt.submissionId) && mine.includes('turned_in'), 'teacher sees the turned-in submission');
      const { parsed } = await snapshot();
      assert.equal(observationLabel(parsed.tasks.find((i) => i.id === itemId).simulated), 'Simulation confirmed');
    });

    await t.test('6. teacher returns a numerical grade and feedback; Kyu shows both after sync and direct readback', async () => {
      const response = await teacher(`/api/v1/teacher/assignments/${assignment.id}/submissions`);
      assert.equal(response.status, 200);
      const { rows } = await response.json();
      const submission = rows.find(row => row.submission?.id === receipt.submissionId)?.submission;
      assert.ok(submission);
      const res = await teacher(`/api/v1/teacher/submissions/${receipt.submissionId}/return`, json({
        grade: 0, submissionVersion: submission.version, feedback: `Tighten the objectives in the ${tag} proposal.`,
      }));
      assert.equal(res.status, 200);
      await syncSimulatedLms(OWNER);
      const { parsed } = await snapshot();
      const work = parsed.tasks.find((i) => i.id === itemId);
      assert.equal(work.simulated.state, 'returned'); assert.ok(work.simulated.confirmedAt);
      assert.match(work.simulated.feedback.text, new RegExp(`Tighten the objectives in the ${tag} proposal`));
      assert.deepEqual([work.simulated.grade.score, work.simulated.grade.maxPoints], [0, 100]);
      assert.equal(observationLabel(work.simulated), 'Returned · Simulation confirmed');
      const direct = await inspectSimulatedSubmission(OWNER, itemId);
      assert.equal(direct.submission.state, 'returned');
      assert.deepEqual(direct.submission.grade, work.simulated.grade);
    });

    await t.test('7. teacher deadline edit updates the same Kyu item, without a duplicate', async () => {
      const current = (await (await teacher(`/api/v1/teacher/assignments/${assignment.id}`)).json()).assignment;
      const later = new Date(due.getTime() + 2 * 86_400_000);
      const res = await teacher(`/api/v1/teacher/assignments/${assignment.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'If-Match': `"${current.version}"` }, body: JSON.stringify({ dueAt: later.toISOString() }) });
      assert.equal(res.status, 200);
      const stale = await teacher(`/api/v1/teacher/assignments/${assignment.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', 'If-Match': `"${current.version}"` }, body: JSON.stringify({ dueAt: due.toISOString() }) });
      assert.equal(stale.status, 409, 'stale teacher edit rejected');
      await syncSimulatedLms(OWNER);
      const { parsed } = await snapshot();
      const matches = parsed.tasks.filter((i) => i.title === `Capstone Proposal ${tag}`);
      assert.equal(matches.length, 1); assert.equal(matches[0].id, itemId); assert.equal(matches[0].dueAt.toISOString(), later.toISOString());
    });

    await t.test('8. fresh student self-registration -> OAuth PKCE -> sync -> PDF -> submit -> teacher return -> strict cross-student isolation', async () => {
      const register = async (payload) => fetch(`${CB}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: CB },
        body: JSON.stringify(payload),
      });

      const teacherRole = await register({
        displayName: 'Rogue Teacher', email: `rogue-${tag.toLowerCase()}@cb.test`, password: 'password1234', role: 'teacher',
      });
      assert.equal(teacherRole.status, 403, 'teacher self-registration is forbidden');

      const badCode = await register({
        displayName: 'Bad Code', email: `bad-${tag.toLowerCase()}@cb.test`, password: 'password1234', joinCode: 'ZZZZZZ',
      });
      assert.equal(badCode.status, 404, 'invalid joinCode rejects before creating half-onboarded account');

      const regEmail1 = `fresh1-${tag.toLowerCase()}@cb.test`;
      const regRes1 = await register({
        displayName: `Fresh Student One ${tag}`, email: regEmail1, password: 'password1234', joinCode: course.joinCode,
      });
      assert.equal(regRes1.status, 201);
      const regBody1 = await regRes1.json();
      assert.equal(regBody1.role, 'student');
      assert.equal(regBody1.enrolledCourseCount, 1);
      const cookie1 = (regRes1.headers.get('set-cookie') ?? '').split(';')[0];
      assert.match(cookie1, /^cb_session=/);
      const cb1 = (path, init = {}) => fetch(`${CB}${path}`, {
        ...init, redirect: 'manual',
        headers: { Cookie: cookie1, ...(init.method && !['GET', 'HEAD'].includes(init.method) ? { Origin: CB } : {}), ...init.headers },
      });

      const freshOwner1 = randomUUID();
      await pg.query('insert into auth.users(id) values($1)', [freshOwner1]);
      const flow1 = await connection.begin(freshOwner1);
      const decision1 = new URLSearchParams(new URL(flow1.url).searchParams);
      decision1.set('decision', 'allow');
      const consent1 = await cb1('/oauth/authorize/decision', {
        method: 'POST', body: decision1, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      assert.equal(consent1.status, 303);
      await connection.callback(freshOwner1, flow1.state, new URL(consent1.headers.get('location')).searchParams.get('code'));

      const sync1 = await syncSimulatedLms(freshOwner1);
      assert.equal(sync1.status, 'succeeded');

      await pg.exec('reset role');
      await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [freshOwner1]);
      await pg.exec('set role authenticated');
      const snap1 = taskSnapshot((await pg.query('select public.m3a_academic_snapshot() as v')).rows[0].v);
      await pg.exec('reset role');
      const freshWork1 = snap1.tasks.find((i) => i.title === `Capstone Proposal ${tag}`);
      assert.ok(freshWork1);

      const freshPdf = pdf('Fresh Student Submission', ['Original answer']);
      const freshReceipt = await submitToSimulatedLms(
        freshOwner1,
        freshWork1.id,
        new Request('http://127.0.0.1:3444/x', {
          method: 'PUT',
          body: (() => { const f = new FormData(); f.set('file', new File([freshPdf], 'fresh1.pdf', { type: 'application/pdf' })); return f; })(),
        }),
      );
      assert.equal(freshReceipt.confirmed, true);
      assert.equal(freshReceipt.state, 'turned_in');

      const returned1 = await teacher(`/api/v1/teacher/submissions/${freshReceipt.submissionId}/return`, json({ feedback: `Great work ${tag}` }));
      assert.equal(returned1.status, 200);
      const inspected1 = await inspectSimulatedSubmission(freshOwner1, freshWork1.id);
      assert.equal(inspected1.submission.state, 'returned');

      // Second fresh student joins same class and verifies strict cross-student submission isolation
      const regRes2 = await register({
        displayName: `Fresh Student Two ${tag}`, email: `fresh2-${tag.toLowerCase()}@cb.test`, password: 'password1234', joinCode: course.joinCode,
      });
      assert.equal(regRes2.status, 201);
      const cookie2 = (regRes2.headers.get('set-cookie') ?? '').split(';')[0];
      const cb2 = (path, init = {}) => fetch(`${CB}${path}`, {
        ...init, redirect: 'manual',
        headers: { Cookie: cookie2, ...(init.method && !['GET', 'HEAD'].includes(init.method) ? { Origin: CB } : {}), ...init.headers },
      });
      const freshOwner2 = randomUUID();
      await pg.query('insert into auth.users(id) values($1)', [freshOwner2]);
      const flow2 = await connection.begin(freshOwner2);
      const decision2 = new URLSearchParams(new URL(flow2.url).searchParams);
      decision2.set('decision', 'allow');
      const consent2 = await cb2('/oauth/authorize/decision', {
        method: 'POST', body: decision2, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      await connection.callback(freshOwner2, flow2.state, new URL(consent2.headers.get('location')).searchParams.get('code'));
      await syncSimulatedLms(freshOwner2);

      await pg.exec('reset role');
      await pg.query("select set_config('request.jwt.claim.sub',$1,false)", [freshOwner2]);
      await pg.exec('set role authenticated');
      const snap2 = taskSnapshot((await pg.query('select public.m3a_academic_snapshot() as v')).rows[0].v);
      await pg.exec('reset role');
      const freshWork2 = snap2.tasks.find((i) => i.title === `Capstone Proposal ${tag}`);
      assert.ok(freshWork2);
      assert.equal((await inspectSimulatedSubmission(freshOwner2, freshWork2.id)).submission, null, 'student 2 sees no submission from student 1');
      await assert.rejects(inspectSimulatedSubmission(freshOwner2, freshWork1.id), { status: 404 });

      const wrong = await connection.begin(freshOwner1);
      const wrongDecision = new URLSearchParams(new URL(wrong.url).searchParams);
      wrongDecision.set('decision', 'allow');
      const wrongConsent = await cb2('/oauth/authorize/decision', {
        method: 'POST', body: wrongDecision, headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      });
      assert.equal(wrongConsent.status, 303);
      const wrongCode = new URL(wrongConsent.headers.get('location')).searchParams.get('code');
      await assert.rejects(connection.callback(freshOwner1, wrong.state, wrongCode), { code: 'WRONG_ACCOUNT' });
      assert.equal((await inspectSimulatedSubmission(freshOwner1, freshWork1.id)).submission.state, 'returned');
      assert.equal((await syncSimulatedLms(freshOwner2)).status, 'succeeded', "the other student's existing grant survives");
    });

    await t.test('negative paths: wrong file type, foreign item, disconnect revokes upstream access', async () => {
      const bad = new FormData(); bad.set('file', new File(['hello'], 'notes.txt', { type: 'text/plain' }));
      await assert.rejects(submitToSimulatedLms(OWNER, itemId, new Request('http://127.0.0.1:3444/x', { method: 'PUT', body: bad })), { status: 415 });
      await assert.rejects(submitToSimulatedLms(randomUUID(), itemId, new Request('http://127.0.0.1:3444/x', { method: 'PUT', body: bad })), (e) => e.status === 415 || e.status === 404);
      await assert.rejects(inspectSimulatedSubmission(OWNER, randomUUID()), { status: 404 });
      const grant = await connection.accessGrant(OWNER);
      const out = await connection.disconnect(OWNER);
      assert.equal(out.revocation, 'revoked');
      const after = await fetch(`${CB}/api/v1/courses`, { headers: { Authorization: `Bearer ${grant.accessToken}` } });
      assert.equal(after.status, 401, 'CourseBridge refuses the revoked token');
      await assert.rejects(syncSimulatedLms(OWNER), { code: 'RECONNECT_REQUIRED' });
      const [kept] = await root('select count(*)::int as n from public.academic_items where user_id=$1 and provider=$2', [OWNER, 'simulated_lms']);
      assert.ok(kept.n > 0, 'synced records retained after disconnect');
      assert.ok(rpcCalls.every(c => c.startsWith('kyu_simulated_lms_') || (testKnowledge && c.startsWith('kyu_ai_knowledge:'))));
    });
  } finally {
    server.close();
  }
});
