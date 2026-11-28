import { createHash, randomBytes, randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildClassroomPdfSource,
  ClassroomPdfReader,
  parseClassroomPdf,
} from '../../src/server/integrations/google-classroom/pdf.ts';
import {
  classroomPdfProviderAuthorized,
  hasClassroomPdfScopes,
} from '../../src/server/integrations/google-classroom/pdf-policy.ts';
import { seal } from '../../src/server/integrations/google-classroom/oauth.ts';
import {
  CLASSROOM_COURSES_READ_SCOPE,
  CLASSROOM_MATERIALS_READ_SCOPE,
  CLASSROOM_STUDENT_WORK_READ_SCOPE,
  CLASSROOM_TEACHER_WORK_WRITE_SCOPE,
  GOOGLE_DRIVE_READ_SCOPE,
} from '../../src/server/integrations/google-classroom/scopes.ts';
import { GoogleClassroomReader } from '../../src/server/integrations/google-classroom/read.ts';
import { syncGoogleClassroom } from '../../src/server/integrations/google-classroom/sync.ts';
import {
  documentSourceAllowed,
  parseClaim,
  parseDocumentSource,
  revokeGoogleAccess,
} from '../../src/server/ai/knowledge.ts';
import {
  CANONICAL_CHUNKER_VERSION,
  CANONICAL_PARSER_VERSION,
  embedChunks,
} from '../../src/server/ai/index-document.ts';

const pdf = Buffer.from('%PDF-test content');
const hash = createHash('sha256').update(pdf).digest('hex');
const source = parseClassroomPdf('42:material:post:drive_id');
const file = { id: 'drive_id', mimeType: 'application/pdf', size: `${pdf.length}`, sha256Checksum: hash, trashed: false, capabilities: { canDownload: true } };

function fixture({ attachment = 'drive_id', courseState = 'ACTIVE', postState = 'PUBLISHED', metadata = file, bytes = pdf } = {}) {
  const requests = [];
  const reader = new ClassroomPdfReader('test-grant', async (url, init) => {
    requests.push(url);
    assert.equal(init.redirect, 'error');
    assert.equal(init.headers.Authorization, 'Bearer test-grant');
    if (url.pathname === '/v1/courses/42') return Response.json({ id: '42', courseState });
    if (['/v1/courses/42/courseWorkMaterials/post', '/v1/courses/42/courseWork/post'].includes(url.pathname)) return Response.json({
      id: 'post', courseId: '42', state: postState, materials: [{ driveFile: { driveFile: { id: attachment } } }],
    });
    assert.equal(url.origin, 'https://www.googleapis.com');
    assert.equal(url.pathname, '/drive/v3/files/drive_id');
    return url.searchParams.get('alt') === 'media'
      ? new Response(bytes, { headers: { 'Content-Type': 'application/pdf' } })
      : Response.json(metadata);
  });
  return { reader, requests };
}

test('Classroom source checks the active class, exact post, attachment, and byte hash', async () => {
  const { reader, requests } = fixture();
  assert.equal(parseClassroomPdf('42:material:../post:drive_id'), null);
  assert.equal(parseClassroomPdf('42:announcement:post:drive_id'), null);
  assert.deepEqual(await reader.download(source, hash), pdf);
  assert.deepEqual(requests.map(url => url.pathname), [
    '/v1/courses/42', '/v1/courses/42/courseWorkMaterials/post', '/drive/v3/files/drive_id', '/drive/v3/files/drive_id',
  ]);
  await assert.rejects(fixture({ bytes: Buffer.from('%PDF-changed') }).reader.download(source, hash), /SOURCE_CHANGED/);
});

test('Classroom assignment downloads require the exact published coursework attachment', async () => {
  const { reader, requests } = fixture();
  const assignment = parseClassroomPdf('42:assignment:post:drive_id');
  assert.ok(assignment);
  assert.deepEqual(await reader.download(assignment, hash), pdf);
  assert.ok(requests.some(url => url.pathname === '/v1/courses/42/courseWork/post'));
  const draft = fixture({ postState: 'DRAFT' });
  await assert.rejects(draft.reader.download(assignment, hash), /ACCESS_REQUIRED/);
  assert.equal(draft.requests.some(url => url.origin === 'https://www.googleapis.com'), false);
});

test('scheduled discovery lists published assignment attachments across pages', async () => {
  const post = (id, state = 'PUBLISHED') => ({
    id, state, courseId: '42', materials: [{ driveFile: { driveFile: { id: `file_${id}` } } }],
  });
  const requests = [];
  const reader = new GoogleClassroomReader('test-grant', async (url) => {
    assert.equal(url.pathname, '/v1/courses/42/courseWork');
    assert.equal(url.searchParams.get('courseWorkStates'), 'PUBLISHED');
    const page = url.searchParams.get('pageToken');
    requests.push(page);
    return Response.json(page
      ? { courseWork: [post('second')] }
      : { courseWork: [post('first'), post('draft', 'DRAFT')], nextPageToken: 'page2' });
  });
  const candidates = await reader.publishedPdfCandidates('42', 'assignment');
  assert.deepEqual(requests, [null, 'page2']);
  assert.deepEqual(candidates.map(candidate => candidate.key), ['assignment:first:file_first', 'assignment:second:file_second']);
});

test('removed Classroom links, archived classes, and denied Drive access stop before download', async () => {
  for (const config of [{ attachment: 'removed' }, { courseState: 'ARCHIVED' },
    { metadata: { ...file, capabilities: { canDownload: false } } }, { metadata: { ...file, sha256Checksum: 'a'.repeat(64) } }]) {
    const { reader, requests } = fixture(config);
    await assert.rejects(reader.download(source, hash), /ACCESS_REQUIRED|SOURCE_CHANGED/);
    assert.equal(requests.some(url => url.searchParams.get('alt') === 'media'), false);
  }
});

test('approvedHash separates UNSUPPORTED non-PDFs and size limits from ACCESS_REQUIRED and SOURCE_UNAVAILABLE', async () => {
  await assert.rejects(fixture({ metadata: { ...file, mimeType: 'application/vnd.google-apps.document' } }).reader.approvedHash(source), /UNSUPPORTED/);
  await assert.rejects(fixture({ metadata: { ...file, size: '4' } }).reader.approvedHash(source), /UNSUPPORTED/);
  await assert.rejects(fixture({ metadata: { ...file, size: String(10 * 1024 * 1024 + 1) } }).reader.approvedHash(source), /UNSUPPORTED/);
  await assert.rejects(fixture({ metadata: { ...file, sha256Checksum: undefined } }).reader.approvedHash(source), /UNSUPPORTED/);
  await assert.rejects(fixture({ metadata: { ...file, trashed: true } }).reader.approvedHash(source), /ACCESS_REQUIRED/);

  const rateLimited = new ClassroomPdfReader('test-grant', async () => new Response('', { status: 429 }));
  await assert.rejects(rateLimited.approvedHash(source), /SOURCE_UNAVAILABLE/);
  const offline = new ClassroomPdfReader('test-grant', async () => { throw new Error('network down'); });
  await assert.rejects(offline.approvedHash(source), /SOURCE_UNAVAILABLE/);
});

test('provider-backed authorization works for arbitrary new users without pilot allowlists while keeping CourseBridge guarded', () => {
  const freshOwner = randomUUID();
  const accountId = randomUUID();
  const savedEnv = Object.fromEntries([
    'KYU_GOOGLE_PDF_OWNER_IDS', 'KYU_GOOGLE_PDF_COURSE_IDS', 'KYU_AI_SYNTHETIC_OWNER_IDS', 'KYU_AI_SYNTHETIC_FILE_HASHES', 'KYU_COURSEBRIDGE_PDF_COURSE_IDS',
  ].map(k => [k, process.env[k]]));
  delete process.env.KYU_GOOGLE_PDF_OWNER_IDS;
  delete process.env.KYU_GOOGLE_PDF_COURSE_IDS;
  delete process.env.KYU_AI_SYNTHETIC_OWNER_IDS;
  delete process.env.KYU_AI_SYNTHETIC_FILE_HASHES;
  delete process.env.KYU_COURSEBRIDGE_PDF_COURSE_IDS;

  try {
    assert.equal(hasClassroomPdfScopes([CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_STUDENT_WORK_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE], 'assignment'), true);
    assert.equal(hasClassroomPdfScopes([CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_STUDENT_WORK_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE], 'material'), false);
    assert.equal(hasClassroomPdfScopes([CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE], 'material'), true);
    assert.equal(classroomPdfProviderAuthorized({
      ownerId: freshOwner, courseExternalId: '999888',
      scopes: [CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE], kind: 'material', courseActive: true,
    }), true);
    assert.equal(classroomPdfProviderAuthorized({
      ownerId: freshOwner, courseExternalId: '999888',
      scopes: [CLASSROOM_MATERIALS_READ_SCOPE], kind: 'material', courseActive: true,
    }), false);
    assert.equal(classroomPdfProviderAuthorized({
      ownerId: freshOwner, courseExternalId: '999888',
      scopes: [CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE], kind: 'material', courseActive: false,
    }), false);

    // Canonical reuse: materialId belongs to original discoverer (course 42 / post_a),
    // while requesting student has course 99 / post_b.
    const reused = parseDocumentSource({
      provider: 'google_classroom',
      accountId,
      materialId: '42:material:post_a:oop_drive_id',
      externalCourse: '99',
      postKind: 'assignment',
      postId: 'post_b',
      driveFileId: 'oop_drive_id',
      hash,
      mimeType: 'application/pdf',
    });
    assert.deepEqual(reused?.classroom, { courseId: '99', kind: 'assignment', postId: 'post_b', fileId: 'oop_drive_id' });
    assert.equal(documentSourceAllowed(freshOwner, reused), true);
    assert.deepEqual(buildClassroomPdfSource({ materialId: '42:material:post_a:oop_drive_id' }), {
      courseId: '42', kind: 'material', postId: 'post_a', fileId: 'oop_drive_id',
    });

    const claimed = parseClaim({
      jobId: randomUUID(), leaseId: randomUUID(), ownerId: freshOwner, itemId: randomUUID(),
      accountId, provider: 'google_classroom', materialId: '42:material:post_a:oop_drive_id',
      externalCourse: '99', postKind: 'material', postId: 'post_b', driveFileId: 'oop_drive_id',
      hash, mimeType: 'application/pdf', operation: 'reprocess',
    });
    assert.equal(claimed.classroom.courseId, '99');
    assert.equal(claimed.classroom.postId, 'post_b');

    // Wave 4: CourseBridge provider-backed PDF authorization works for arbitrary users without pilot env lists.
    const simSource = parseDocumentSource({
      provider: 'simulated_lms', accountId, materialId: randomUUID(), externalCourse: randomUUID(), hash, mimeType: 'application/pdf',
    });
    assert.equal(documentSourceAllowed(freshOwner, simSource), true);
    assert.equal(documentSourceAllowed('not-a-uuid', simSource), false);
  } finally {
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test('only a teacher sync discovers assignment/material PDFs, classifies unsupported files, and strips allowlists', async () => {
  const ownerId = randomUUID();
  const accountId = randomUUID();
  const runId = randomUUID();
  const leaseId = randomUUID();
  const version = randomUUID();
  const tokenKey = randomBytes(32);
  const clientId = 'test-client.apps.googleusercontent.com';
  const savedEnv = Object.fromEntries([
    'GOOGLE_CLASSROOM_PILOT_ENABLED', 'GOOGLE_CLASSROOM_CLIENT_ID', 'GOOGLE_CLASSROOM_CLIENT_SECRET',
    'GOOGLE_CLASSROOM_REDIRECT_URI', 'GOOGLE_CLASSROOM_TOKEN_KEY', 'NEXT_PUBLIC_SITE_URL',
    'NEXT_PUBLIC_SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'KYU_AI_KNOWLEDGE_ENABLED',
    'KYU_GOOGLE_PDF_OWNER_IDS', 'KYU_GOOGLE_PDF_COURSE_IDS',
  ].map(k => [k, process.env[k]]));

  const sealedTokens = seal(JSON.stringify({
    accessToken: 'student-access-token',
    refreshToken: 'student-refresh-token',
    expiresAt: Date.now() + 3600_000,
    scopes: ['openid', CLASSROOM_COURSES_READ_SCOPE, CLASSROOM_STUDENT_WORK_READ_SCOPE, CLASSROOM_TEACHER_WORK_WRITE_SCOPE,
      CLASSROOM_MATERIALS_READ_SCOPE, GOOGLE_DRIVE_READ_SCOPE],
  }), tokenKey, `kyu:google:${ownerId}:${clientId}:sub-1`);
  let teaching = true;

  Object.assign(process.env, {
    GOOGLE_CLASSROOM_PILOT_ENABLED: 'true',
    GOOGLE_CLASSROOM_CLIENT_ID: clientId,
    GOOGLE_CLASSROOM_CLIENT_SECRET: 'test-secret',
    GOOGLE_CLASSROOM_REDIRECT_URI: 'http://127.0.0.1:3444/api/connections/google/callback',
    GOOGLE_CLASSROOM_TOKEN_KEY: tokenKey.toString('base64'),
    NEXT_PUBLIC_SITE_URL: 'http://127.0.0.1:3444',
    NEXT_PUBLIC_SUPABASE_URL: 'https://supabase.example.test',
    SUPABASE_SECRET_KEY: 'test-service-secret',
    KYU_AI_KNOWLEDGE_ENABLED: 'true',
  });
  delete process.env.KYU_GOOGLE_PDF_OWNER_IDS;
  delete process.env.KYU_GOOGLE_PDF_COURSE_IDS;

  const originalFetch = globalThis.fetch;
  const discoveryPayloads = [];
  const syncFinishPayloads = [];
  const revocations = [];

  try {
    globalThis.fetch = async (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input.href ?? String(input) : input.url);
      if (url.origin === 'https://supabase.example.test') {
        const body = JSON.parse(init.body);
        if (url.pathname === '/rest/v1/rpc/kyu_google_connection') {
          return Response.json({ account_id: accountId, sub: 'sub-1', version, status: 'read_only', ciphertext: sealedTokens });
        }
        if (url.pathname === '/rest/v1/rpc/kyu_google_sync') {
          if (body.p_action === 'begin') return Response.json({ runId, leaseId });
          if (body.p_action === 'finish') {
            syncFinishPayloads.push(body.p_args);
            return Response.json({ status: 'succeeded', courseCount: 1, itemCount: 2, canSubmit: false });
          }
          return Response.json({ ok: true });
        }
        if (url.pathname === '/rest/v1/rpc/kyu_ai_knowledge') {
          if (body.p_action === 'begin_google_discovery') return Response.json({ scanId: randomUUID() });
          if (body.p_action === 'discover_google') {
            discoveryPayloads.push(body.p_args);
            return Response.json({ accepted: true });
          }
          if (body.p_action === 'revoke_google_access') {
            revocations.push(body.p_args);
            return Response.json({ revoked: 1 });
          }
        }
      }
      if (url.origin === 'https://classroom.googleapis.com') {
        const oop = { courses: [{ id: '99', name: 'OOP', courseState: 'ACTIVE' }] };
        if (url.pathname === '/v1/courses' && url.searchParams.get('studentId') === 'me') return Response.json(teaching ? {} : oop);
        if (url.pathname === '/v1/courses' && url.searchParams.get('teacherId') === 'me') return Response.json(teaching ? oop : {});
        if (url.pathname === '/v1/courses/99/courseWork') {
          return Response.json({
            courseWork: [{
              courseId: '99', id: 'cw1', title: 'Lab 1', state: 'PUBLISHED', workType: 'ASSIGNMENT',
              creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T02:00:00Z',
              materials: [{ driveFile: { driveFile: { id: 'oop_pdf_id', title: 'OOP.pdf' } } }],
            }],
          });
        }
        if (url.pathname === '/v1/courses/99/courseWork/-/studentSubmissions') return Response.json({});
        if (url.pathname === '/v1/courses/99/courseWorkMaterials') {
          return Response.json({
            courseWorkMaterial: [{
              courseId: '99', id: 'mat1', title: 'Slides', state: 'PUBLISHED',
              creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T02:00:00Z',
              materials: [
                { driveFile: { driveFile: { id: 'doc_id', title: 'Syllabus Doc' } } },
                { youtubeVideo: { id: 'yt1', title: 'Intro' } },
              ],
            }],
          });
        }
      }
      if (url.origin === 'https://www.googleapis.com') {
        if (url.pathname === '/drive/v3/files/oop_pdf_id') {
          return Response.json({ ...file, id: 'oop_pdf_id' });
        }
        if (url.pathname === '/drive/v3/files/doc_id') {
          return Response.json({ ...file, id: 'doc_id', mimeType: 'application/vnd.google-apps.document' });
        }
      }
      throw new Error(`Unexpected fetch: ${url.href}`);
    };

    const res = await syncGoogleClassroom(ownerId, { trigger: 'scheduled' });
    assert.equal(res.status, 'succeeded');
    assert.equal(syncFinishPayloads.length, 1);
    assert.equal(syncFinishPayloads[0].leaseId, leaseId);
    assert.equal(syncFinishPayloads[0].trigger, 'scheduled');
    assert.equal(discoveryPayloads.length, 1);

    const discovered = discoveryPayloads[0].materials;
    assert.deepEqual(
      discovered.map(m => [m.key, m.state, m.hash ?? null, m.failureCode ?? null]),
      [
        ['assignment:cw1:oop_pdf_id', 'accessible', hash, null],
        ['material:mat1:doc_id', 'unsupported', null, 'UNSUPPORTED_MIME'],
        ['material:mat1:1', 'unsupported', null, 'UNSUPPORTED_ATTACHMENT'],
      ],
    );

    teaching = false;
    discoveryPayloads.length = 0;
    assert.equal((await syncGoogleClassroom(ownerId, { trigger: 'scheduled' })).status, 'succeeded');
    assert.deepEqual(discoveryPayloads.flatMap(payload => payload.materials), [], 'a student sync never queues course files');

    await revokeGoogleAccess(ownerId, { itemId: randomUUID(), state: 'inaccessible', failureCode: 'ACCESS_REQUIRED' });
    assert.equal(revocations.length, 1);
    assert.equal(revocations[0].state, 'inaccessible');
  } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(savedEnv)) {
      if (v === undefined) delete process.env[k]; else process.env[k] = v;
    }
  }
});

test('embedChunks propagates canonical parser and chunker versions and rejects blank versions', async () => {
  const embedder = {
    identity: 'nvidia:nvidia/nemotron-3.5-embed-1b:2048',
    dimensions: 2048,
    async embed(texts) {
      return { vectors: texts.map(() => [1, ...Array(2047).fill(0)]), promptTokens: 5 };
    },
  };
  const indexed = await embedChunks(
    [{ sequence: 0, location: { page: 1 }, text: 'Encapsulation protects invariants.', tokenEstimate: 6 }],
    CANONICAL_PARSER_VERSION,
    CANONICAL_CHUNKER_VERSION,
    embedder,
  );
  assert.equal(indexed.model, 'nvidia:nvidia/nemotron-3.5-embed-1b:2048');
  assert.equal(indexed.dimensions, 2048);
  assert.equal(indexed.parser, CANONICAL_PARSER_VERSION);
  assert.equal(indexed.chunker, CANONICAL_CHUNKER_VERSION);
  await assert.rejects(embedChunks([], ' ', CANONICAL_CHUNKER_VERSION, embedder), /INVALID_INDEX/);
});
