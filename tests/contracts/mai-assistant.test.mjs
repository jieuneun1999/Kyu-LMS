import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import test from 'node:test';
import { grounded, planning } from '../../src/server/ai/assistant.ts';
import { googleAttachments } from '../../src/server/integrations/google-classroom/material-discovery.ts';
import { seal } from '../../src/server/integrations/google-classroom/oauth.ts';
import { AcademicError } from '../../src/server/integrations/google-classroom/request.ts';
import {
  CLASSROOM_COURSES_READ_SCOPE,
  CLASSROOM_MATERIALS_READ_SCOPE,
  CLASSROOM_STUDENT_WORK_READ_SCOPE,
  GOOGLE_DRIVE_READ_SCOPE,
} from '../../src/server/integrations/google-classroom/scopes.ts';
import { courseStudyReply, studyActionHref } from '../../src/features/personal-tasks/study-chat.ts';

test('course teaching replies hide internal source markers and preserve examples', () => {
  assert.equal(courseStudyReply('Use A[1] to read the second element [1].\n\nThen increment the index. [1] [2]'),
    'Use A[1] to read the second element.\n\nThen increment the index.');
  assert.equal(courseStudyReply('The rule is clear.[1]'), 'The rule is clear.');
});

test('course teaching replies remove attached prepositions with source markers', () => {
  assert.equal(courseStudyReply('This illustrates the invariant concept from [1] [2].'), 'This illustrates the invariant concept.');
  assert.equal(courseStudyReply('Take the value from A[1].'), 'Take the value from A[1].');
});

test('mobile PDF citations open the fit-width reader on the cited page', () => {
  const citation = '/api/ai/citations/00000000-0000-4000-8000-000000000001#page=3';
  const assignment = '/work/00000000-0000-4000-8000-000000000002';
  assert.equal(studyActionHref(citation, true), '/sources/00000000-0000-4000-8000-000000000001?page=3');
  assert.equal(studyActionHref(citation, false), citation);
  assert.equal(studyActionHref(assignment, true), assignment);
});

test('Plan uses Manila deadlines and excludes stale and completed work', () => {
  const item = (id, day, fields = {}) => ({ id, title: id, courseId: 'net', courseName: 'Networking',
    dueAt: day && new Date(day), stale: false, personalProgress: 'todo', source: 'personal', ...fields });
  const result = planning({ tasks: [
    item('overdue', '2026-11-13T15:59:00Z'),
    item('due today', '2026-11-14T15:59:00Z'),
    item('last day', '2026-11-20T15:59:00Z'),
    item('too far', '2026-11-20T16:00:00Z'),
    item('personal done', '2026-11-14T00:00:00Z', { personalProgress: 'done' }),
    item('Google checklist done, not submitted', '2026-11-14T00:00:00Z', { source: 'google_classroom', personalProgress: 'done' }),
    item('submitted in Google', '2026-11-14T00:00:00Z', { officialStatus: 'submitted' }),
    item('submitted in simulation', '2026-11-14T00:00:00Z', { simulated: { state: 'turned_in' } }),
    item('stale', '2026-11-14T00:00:00Z', { stale: true }),
    item('other course', '2026-11-14T00:00:00Z', { courseId: 'oop' }),
    item('no due date', null),
  ] }, 'net', new Date('2026-11-13T16:01:00Z'));
  assert.deepEqual(result.counts, { due: 4, overdue: 1, undated: 1 });
  assert.deepEqual(result.actions.map(action => action.label), ['overdue', 'Google checklist done, not submitted', 'due today', 'last day', 'no due date']);
});

test('Google material discovery honors publication, course identity, and link origin', () => {
  const value = { courseId: '123', id: 'work', state: 'PUBLISHED', alternateLink: 'https://classroom.google.com/c/123',
    materials: [
      { driveFile: { driveFile: { id: 'file', title: 'Guide', alternateLink: 'https://drive.google.com/file/d/file/view' } } },
      { driveFile: { driveFile: { id: 'other', alternateLink: 'https://drive.google.com.example.test/file' } } },
      { link: { url: 'https://example.test/private' } },
      { form: { title: 'Blank Quiz', formUrl: 'https://docs.google.com/forms/d/e/quiz/viewform' } },
    ] };
  assert.deepEqual(googleAttachments(value, '123', 'assignment'), [
    { key: 'assignment:work:file', courseId: '123', title: 'Guide', url: 'https://drive.google.com/file/d/file/view', state: 'permission_required' },
    { key: 'assignment:work:other', courseId: '123', title: 'Google Drive file', url: null, state: 'permission_required' },
    { key: 'assignment:work:2', courseId: '123', title: 'Classroom attachment', url: 'https://classroom.google.com/c/123', state: 'unsupported' },
    { key: 'assignment:work:3', courseId: '123', title: 'Blank Quiz', url: 'https://classroom.google.com/c/123', state: 'unsupported' },
  ]);
  assert.deepEqual(googleAttachments(value, '456', 'assignment'), []);
  assert.deepEqual(googleAttachments({ ...value, state: 'DRAFT' }, '123', 'assignment'), []);
});

function setupAssistantHarness({
  ownerId = randomUUID(),
  accountId = randomUUID(),
  courseId = randomUUID(),
  itemId = randomUUID(),
  scopes = ['openid', CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE],
  diagnostics = null,
  retrieveRows = [],
  lexicalRows = [],
  driveStatus = 200,
  n8nStatus = 200,
  n8nPayload = { content: 'Encapsulation bundles data and invariants [1].', model: 'gemini-3.5-flash-lite' },
  embedStatus = 200,
  hiddenItemIds = [],
} = {}) {
  const tokenKey = randomBytes(32);
  const clientId = 'test-client.apps.googleusercontent.com';
  const pdf = Buffer.from('%PDF-1.7 test');
  const hash = createHash('sha256').update(pdf).digest('hex');
  const sealed = seal(JSON.stringify({
    accessToken: 'google-access-token',
    refreshToken: 'google-refresh-token',
    expiresAt: Date.now() + 3600_000,
    scopes,
  }), tokenKey, `kyu:google:${ownerId}:${clientId}:sub-1`);

  const envKeys = [
    'KYU_AI_KNOWLEDGE_ENABLED', 'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SECRET_KEY',
    'GOOGLE_CLASSROOM_PILOT_ENABLED', 'GOOGLE_CLASSROOM_CLIENT_ID', 'GOOGLE_CLASSROOM_CLIENT_SECRET',
    'GOOGLE_CLASSROOM_REDIRECT_URI', 'GOOGLE_CLASSROOM_TOKEN_KEY', 'NEXT_PUBLIC_SITE_URL',
    'NVIDIA_EMBEDDING_ENABLED', 'NVIDIA_API_KEY', 'NVIDIA_EMBEDDING_DIMENSIONS',
    'KYU_AI_N8N_WEBHOOK_URL', 'KYU_AI_N8N_WEBHOOK_SECRET',
    'KYU_GOOGLE_PDF_OWNER_IDS', 'KYU_GOOGLE_PDF_COURSE_IDS',
    'KYU_AI_SYNTHETIC_OWNER_IDS', 'KYU_AI_SYNTHETIC_QUESTIONS_JSON',
    'KYU_HIDDEN_PROVIDER_ITEMS',
  ];
  const savedEnv = Object.fromEntries(envKeys.map(k => [k, process.env[k]]));

  Object.assign(process.env, {
    KYU_AI_KNOWLEDGE_ENABLED: 'true',
    NEXT_PUBLIC_SUPABASE_URL: 'https://supabase.example.test',
    SUPABASE_SECRET_KEY: 'test-service-secret',
    GOOGLE_CLASSROOM_PILOT_ENABLED: 'true',
    GOOGLE_CLASSROOM_CLIENT_ID: clientId,
    GOOGLE_CLASSROOM_CLIENT_SECRET: 'test-secret',
    GOOGLE_CLASSROOM_REDIRECT_URI: 'http://127.0.0.1:3444/api/connections/google/callback',
    GOOGLE_CLASSROOM_TOKEN_KEY: tokenKey.toString('base64'),
    NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3444',
    NVIDIA_EMBEDDING_ENABLED: 'true',
    NVIDIA_API_KEY: 'test-nvidia-key',
    NVIDIA_EMBEDDING_DIMENSIONS: '2048',
    KYU_AI_N8N_WEBHOOK_URL: 'http://127.0.0.1:5678/webhook/kyu-study-local',
    KYU_AI_N8N_WEBHOOK_SECRET: 'test-webhook-secret-at-least-32-chars',
  });
  delete process.env.KYU_GOOGLE_PDF_OWNER_IDS;
  delete process.env.KYU_GOOGLE_PDF_COURSE_IDS;
  delete process.env.KYU_AI_SYNTHETIC_OWNER_IDS;
  delete process.env.KYU_AI_SYNTHETIC_QUESTIONS_JSON;
  if (hiddenItemIds.length) {
    process.env.KYU_HIDDEN_PROVIDER_ITEMS = JSON.stringify({ [ownerId]: hiddenItemIds });
  } else {
    delete process.env.KYU_HIDDEN_PROVIDER_ITEMS;
  }

  const actions = [];
  const revocations = [];
  const originalFetch = globalThis.fetch;

  const defaultRow = {
    sourceId: randomUUID(),
    itemId,
    accountId,
    materialId: '42:material:post-1:drive-1',
    provider: 'google_classroom',
    externalCourse: '42',
    postKind: 'material',
    postId: 'post-1',
    driveFileId: 'drive-1',
    hash,
    mimeType: 'application/pdf',
    snippet: 'Encapsulation hides internal state behind invariants.',
  };

  let diag = diagnostics;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === 'string' || input instanceof URL ? input.href ?? String(input) : input.url);
    if (url.origin === 'https://supabase.example.test') {
      const body = JSON.parse(init.body);
      if (url.pathname === '/rest/v1/rpc/kyu_google_connection') {
        return Response.json({ account_id: accountId, sub: 'sub-1', version: randomUUID(), status: 'read_only', ciphertext: sealed });
      }
      if (url.pathname === '/rest/v1/rpc/kyu_ai_knowledge') {
        actions.push(body.p_action);
        if (body.p_action === 'course_diagnostics') {
          if (diag instanceof Error) throw diag;
          if (diag?.__rpcStatus) return new Response('err', { status: diag.__rpcStatus });
          return Response.json(typeof diag === 'function' ? diag() : diag);
        }
        if (body.p_action === 'retrieve') return Response.json(retrieveRows === 'default' ? [defaultRow] : retrieveRows);
        if (body.p_action === 'retrieve_lexical') return Response.json(lexicalRows === 'default' ? [defaultRow] : lexicalRows);
        if (body.p_action === 'revoke_google_access') {
          revocations.push(body.p_args);
          if (typeof diag === 'object' && diag?.counts) {
            diag = { ...diag, counts: { ...diag.counts, indexed: 0, inaccessible: (diag.counts.inaccessible ?? 0) + 1 } };
          }
          return Response.json({ revoked: 1 });
        }
      }
    }
    if (url.origin === 'https://integrate.api.nvidia.com') {
      if (embedStatus !== 200) return new Response('', { status: embedStatus });
      return Response.json({ model: 'nvidia/nemotron-3.5-embed-1b', data: [{ index: 0, embedding: [1, ...Array(2047).fill(0)] }] });
    }
    if (url.origin === 'https://classroom.googleapis.com') {
      if (url.pathname === '/v1/courses/42') return Response.json({ id: '42', courseState: 'ACTIVE' });
      if (url.pathname === '/v1/courses/42/courseWorkMaterials/post-1') {
        return Response.json({ id: 'post-1', courseId: '42', state: 'PUBLISHED', materials: [{ driveFile: { driveFile: { id: 'drive-1' } } }] });
      }
    }
    if (url.origin === 'https://www.googleapis.com') {
      if (driveStatus !== 200) return new Response('', { status: driveStatus });
      return Response.json({
        id: 'drive-1', mimeType: 'application/pdf', trashed: false, size: String(pdf.length), sha256Checksum: hash,
        capabilities: { canDownload: true },
      });
    }
    if (url.origin === 'http://127.0.0.1:5678') {
      return Response.json(n8nPayload, { status: n8nStatus });
    }
    throw new Error(`Unexpected fetch URL: ${url.href}`);
  };

  return {
    ownerId, accountId, courseId, itemId, hash, actions, revocations, defaultRow,
    restore() {
      globalThis.fetch = originalFetch;
      for (const [k, v] of Object.entries(savedEnv)) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    },
  };
}

test('Classroom and CourseBridge free-form questions work for arbitrary users without pilot env lists', async () => {
  const h = setupAssistantHarness({
    diagnostics: {
      connectionStatus: 'read_only',
      scopes: [CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE],
      courseStale: false,
      counts: { indexed: 1, queued: 0, processing: 0, awaitingPermission: 0, retryableFailure: 0, unsupported: 0, inaccessible: 0, superseded: 0 },
    },
    retrieveRows: 'default',
  });
  try {
    const answer = await grounded(
      h.ownerId, 'learn', h.courseId, 'Why does encapsulation protect invariants?',
      undefined, undefined, undefined, { provider: 'google_classroom', externalCourseId: '42' },
    );
    assert.equal(answer.status, 'grounded_answer');
    assert.equal(answer.content, 'Encapsulation bundles data and invariants.');
    assert.deepEqual(answer.sources, [`${h.itemId}:${h.hash}`]);

    // CourseBridge simulated_lms also allows free-form questions for arbitrary connected users when authorized
    const simOwner = randomUUID();
    const simAccountId = randomUUID();
    const simCourseId = randomUUID();
    const simItemId = randomUUID();
    const simMaterialId = randomUUID();
    const simPdf = Buffer.from('%PDF-1.7 coursebridge');
    const simHash = createHash('sha256').update(simPdf).digest('hex');
    const simKey = randomBytes(32);
    const simClientId = 'kyu-local';
    const simSealed = seal(JSON.stringify({
      accessToken: 'cb-access-token',
      refreshToken: 'cb-refresh-token',
      expiresAt: Date.now() + 3600_000,
      scopes: ['coursework.read', 'materials.read', 'submissions.write'],
    }), simKey, `kyu:simulated-lms:${simOwner}:${simClientId}:cb-student-1`);
    const prevSim = Object.fromEntries([
      'SIMULATED_LMS_ENABLED', 'SIMULATED_LMS_BASE_URL', 'SIMULATED_LMS_CLIENT_ID', 'SIMULATED_LMS_TOKEN_KEY',
    ].map(k => [k, process.env[k]]));
    Object.assign(process.env, {
      SIMULATED_LMS_ENABLED: 'true',
      SIMULATED_LMS_BASE_URL: 'http://127.0.0.1:3555',
      SIMULATED_LMS_CLIENT_ID: simClientId,
      SIMULATED_LMS_TOKEN_KEY: simKey.toString('base64'),
    });
    const innerFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input.href ?? String(input) : input.url);
      if (url.origin === 'https://supabase.example.test') {
        const body = JSON.parse(init.body);
        if (url.pathname === '/rest/v1/rpc/kyu_simulated_lms_connection') {
          return Response.json({
            account_id: simAccountId, student_id: 'cb-student-1', version: randomUUID(), status: 'connected', ciphertext: simSealed,
          });
        }
        if (url.pathname === '/rest/v1/rpc/kyu_ai_knowledge' && body.p_action === 'retrieve') {
          return Response.json([{
            sourceId: randomUUID(), itemId: simItemId, accountId: simAccountId, materialId: simMaterialId,
            provider: 'simulated_lms', externalCourse: simCourseId, hash: simHash, mimeType: 'application/pdf',
            snippet: 'CourseBridge encapsulation example.',
          }]);
        }
      }
      if (url.origin === 'http://127.0.0.1:3555' && url.pathname === `/api/v1/materials/${simMaterialId}/content`) {
        return new Response(simPdf, { status: 200, headers: { 'Content-Type': 'application/pdf' } });
      }
      return innerFetch(input, init);
    };
    try {
      const simAnswer = await grounded(
        simOwner, 'learn', simCourseId, 'What is encapsulation in CourseBridge?',
        undefined, undefined, undefined, { provider: 'simulated_lms', externalCourseId: simCourseId },
      );
      assert.equal(simAnswer.status, 'grounded_answer');
      assert.equal(simAnswer.content, 'Encapsulation bundles data and invariants.');
      assert.deepEqual(simAnswer.sources, [`${simItemId}:${simHash}`]);
    } finally {
      globalThis.fetch = innerFetch;
      for (const [k, v] of Object.entries(prevSim)) {
        if (v === undefined) delete process.env[k]; else process.env[k] = v;
      }
    }
  } finally {
    h.restore();
  }
});

test('grounded classifies disconnected, expired, missing_permission, pending_indexing, unsupported, no_materials, retrieval_failed, and model_unavailable', async () => {
  const baseScopes = ['openid', CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE];
  const zeroCounts = { indexed: 0, queued: 0, processing: 0, awaitingPermission: 0, retryableFailure: 0, unsupported: 0, inaccessible: 0, superseded: 0 };

  // 1. disconnected
  let h = setupAssistantHarness({ diagnostics: null });
  try {
    await assert.rejects(
      grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' }),
      err => err instanceof AcademicError && err.code === 'PROVIDER_DISCONNECTED' && err.status === 409 && err.aiStatus === 'disconnected',
    );
  } finally { h.restore(); }

  // 2. expired
  h = setupAssistantHarness({ diagnostics: { connectionStatus: 'expired', scopes: baseScopes, courseStale: true, counts: zeroCounts } });
  try {
    await assert.rejects(
      grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' }),
      err => err instanceof AcademicError && err.code === 'PROVIDER_EXPIRED' && err.status === 409 && err.aiStatus === 'expired',
    );
  } finally { h.restore(); }

  // 3. missing_permission (and does NOT run lexical fallback)
  h = setupAssistantHarness({
    scopes: [CLASSROOM_COURSES_READ_SCOPE],
    diagnostics: { connectionStatus: 'read_only', scopes: [CLASSROOM_COURSES_READ_SCOPE], courseStale: false, counts: { ...zeroCounts, awaitingPermission: 2 } },
  });
  try {
    await assert.rejects(
      grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' }),
      err => err instanceof AcademicError && err.code === 'MISSING_PERMISSION' && err.status === 403 && err.aiStatus === 'missing_permission',
    );
    assert.equal(h.actions.includes('retrieve_lexical'), false);
  } finally { h.restore(); }

  // 4. pending_indexing (never masked by lexical fallback)
  h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: { ...zeroCounts, queued: 1 } },
    lexicalRows: 'default',
  });
  try {
    const res = await grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' });
    assert.equal(res.status, 'pending_indexing');
    assert.equal(h.actions.includes('retrieve_lexical'), false);
  } finally { h.restore(); }

  // 5. unsupported
  h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: { ...zeroCounts, unsupported: 3 } },
  });
  try {
    const res = await grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' });
    assert.equal(res.status, 'unsupported');
  } finally { h.restore(); }

  // 6. no_materials
  h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: zeroCounts },
  });
  try {
    const res = await grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' });
    assert.equal(res.status, 'no_materials');
  } finally { h.restore(); }

  // 7. retrieval_failed (course_diagnostics RPC failure and live SOURCE_UNAVAILABLE)
  h = setupAssistantHarness({ diagnostics: { __rpcStatus: 500 } });
  try {
    await assert.rejects(
      grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' }),
      err => err instanceof AcademicError && err.code === 'RETRIEVAL_FAILED' && err.status === 503 && err.aiStatus === 'retrieval_failed',
    );
  } finally { h.restore(); }

  h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: { ...zeroCounts, indexed: 1 } },
    retrieveRows: 'default',
    driveStatus: 503,
  });
  try {
    await assert.rejects(
      grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' }),
      err => err instanceof AcademicError && err.code === 'RETRIEVAL_FAILED' && err.status === 503 && err.aiStatus === 'retrieval_failed',
    );
    assert.equal(h.revocations.length, 0);
  } finally { h.restore(); }

  // 8. model_unavailable
  h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: { ...zeroCounts, indexed: 1 } },
    retrieveRows: 'default',
    n8nStatus: 503,
    n8nPayload: { error: 'MODEL_UNAVAILABLE', attempt: 'fallback', providerStatus: 503 },
  });
  try {
    await assert.rejects(
      grounded(h.ownerId, 'learn', h.courseId, 'Question?', undefined, undefined, undefined, { provider: 'google_classroom' }),
      err => err instanceof AcademicError && err.code === 'MODEL_UNAVAILABLE' && err.status === 503 && err.aiStatus === 'model_unavailable',
    );
  } finally { h.restore(); }
});

test('lexical fallback works when indexed > 0, hidden items are excluded, and live ACCESS_REQUIRED triggers revokeGoogleAccess', async () => {
  const baseScopes = ['openid', CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE];
  const indexedCounts = { indexed: 1, queued: 0, processing: 0, awaitingPermission: 0, retryableFailure: 0, unsupported: 0, inaccessible: 0, superseded: 0 };

  // Lexical fallback succeeds on NVIDIA outage when counts.indexed > 0
  let h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: indexedCounts },
    embedStatus: 503,
    lexicalRows: 'default',
  });
  try {
    const res = await grounded(h.ownerId, 'learn', h.courseId, 'Explain encapsulation', undefined, undefined, undefined, { provider: 'google_classroom' });
    assert.equal(res.status, 'grounded_answer');
    assert.equal(h.actions.includes('retrieve_lexical'), true);
  } finally { h.restore(); }

  // Hidden provider item is filtered out before live check
  const hiddenId = randomUUID();
  h = setupAssistantHarness({
    itemId: hiddenId,
    hiddenItemIds: [hiddenId],
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: indexedCounts },
    retrieveRows: 'default',
  });
  try {
    const res = await grounded(h.ownerId, 'learn', h.courseId, 'Explain encapsulation', undefined, undefined, undefined, { provider: 'google_classroom' });
    assert.equal(res.status, 'grounded_answer');
    assert.equal(res.sources.length, 0);
  } finally { h.restore(); }

  // Live Drive 403 triggers single-account revokeGoogleAccess and classifies course state
  h = setupAssistantHarness({
    diagnostics: { connectionStatus: 'read_only', scopes: baseScopes, courseStale: false, counts: indexedCounts },
    retrieveRows: 'default',
    driveStatus: 403,
  });
  try {
    const res = await grounded(h.ownerId, 'learn', h.courseId, 'Explain encapsulation', undefined, undefined, undefined, { provider: 'google_classroom' });
    assert.equal(h.revocations.length, 1);
    assert.equal(h.revocations[0].itemId, h.itemId);
    assert.equal(h.revocations[0].state, 'inaccessible');
    assert.equal(res.status, 'no_materials');
  } finally { h.restore(); }
});
