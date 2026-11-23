import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import { ClassroomPdfReader, parseClassroomPdf } from '../../src/server/integrations/google-classroom/pdf.ts';
import { GoogleClassroomReader } from '../../src/server/integrations/google-classroom/read.ts';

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
