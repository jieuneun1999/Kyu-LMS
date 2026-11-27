import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { authorizationRequest, GoogleOAuth, STUDENT_READ_SCOPES } from '../../src/server/integrations/google-classroom/oauth.ts';
import { GOOGLE_FILE_LIMIT, STUDENT_WRITE_SCOPES, turnInGoogleFile } from '../../src/features/submissions/google-pilot.ts';
import { readSubmissionFile, validateSubmissionFile } from '../../src/server/integrations/google-classroom/submission-file.ts';
import { GoogleSubmissionProvider, inspectStudentSubmission, writeAndReadStudentSubmission } from '../../src/server/integrations/google-classroom/submission-provider.ts';
import { prepareTeacherPilot, publishTeacherPilot, TEACHER_SCOPES } from '../../src/server/integrations/google-classroom/teacher-pilot.ts';

const target = { courseId: '123', workId: '456', sub: 'google-sub', scopes: STUDENT_WRITE_SCOPES };
const work = { id: '456', courseId: '123', workType: 'ASSIGNMENT', state: 'PUBLISHED', associatedWithDeveloper: true };
const submission = { id: '789', userId: 'student', courseId: '123', courseWorkId: '456',
  state: 'CREATED', associatedWithDeveloper: true };
const workPath = '/v1/courses/123/courseWork/456';

test('the confirmed student flow uses each verified result before advancing', async () => {
  const selected = new File(['sample'], 'lab.pdf', { type: 'application/pdf' });
  const ready = { capability: 'eligible', state: 'CREATED', verifiedAt: '2026-11-11T00:00:00Z', file: null, pending: false };
  const uploaded = { ...ready, file: { name: selected.name, state: 'uploaded' } };
  const attached = { ...ready, file: { name: selected.name, state: 'attached' } };
  const submitted = { ...attached, capability: 'already_submitted', state: 'TURNED_IN' };
  const steps = { upload: uploaded, attach: attached, turn_in: submitted };
  const calls = [];
  const write = async (action, file) => { calls.push([action, file]); return steps[action]; };

  await turnInGoogleFile(ready, selected, write);
  assert.deepEqual(calls, [['upload', selected], ['attach', undefined], ['turn_in', undefined]]);

  calls.length = 0;
  await turnInGoogleFile(attached, null, write);
  assert.deepEqual(calls, [['turn_in', undefined]]);

  calls.length = 0;
  await turnInGoogleFile(uploaded, null, async (action) => {
    calls.push(action);
    return { ...uploaded, pending: true };
  });
  assert.deepEqual(calls, ['attach']);

  calls.length = 0;
  await turnInGoogleFile(ready, selected, async (action) => {
    calls.push(action);
    return { ...attached, file: { name: 'other-tab.pdf', state: 'attached' } };
  });
  assert.deepEqual(calls, ['upload']);
});

const responses = {
  '/v1/userinfo': { sub: target.sub },
  '/v1/courses/123': { id: '123', courseState: 'ACTIVE' },
  [workPath]: work,
  [workPath + '/studentSubmissions']: { studentSubmissions: [submission] },
  [workPath + '/studentSubmissions/789']: submission,
};
function withProvider(overrides = {}, requests = []) {
  return new GoogleSubmissionProvider('test-bearer', async (url, init) => {
    const path = new URL(url).pathname;
    requests.push({ path, url, method: init?.method, body: init?.body });
    const result = Object.hasOwn(overrides, path) ? overrides[path] : responses[path];
    if (result instanceof Error) throw result;
    return result instanceof Response ? result : Response.json(result ?? { error: 'unmatched' }, { status: result ? 200 : 404 });
  });
}

test('Classroom consent requests write scopes only for the authorized submission upgrade', async () => {
  const config = { clientId: 'local', clientSecret: 'local', redirectUri: 'http://127.0.0.1/callback' };
  const params = purpose => new URL(authorizationRequest(config, purpose).url).searchParams;
  const readScopes = params().get('scope').split(' ');
  assert.deepEqual(readScopes.slice(0, STUDENT_READ_SCOPES.length), STUDENT_READ_SCOPES);
  assert.ok(STUDENT_WRITE_SCOPES.every(scope => !readScopes.includes(scope)));
  const upgraded = params('submission');
  assert.deepEqual(upgraded.get('scope').split(' '), [...STUDENT_READ_SCOPES.slice(0, 2), ...STUDENT_WRITE_SCOPES, ...readScopes.slice(STUDENT_READ_SCOPES.length)]);
  assert.equal(upgraded.get('code_challenge_method'), 'S256');
  const transport = async url => url.includes('userinfo') ? Response.json({ sub: target.sub })
    : Response.json({ access_token: 'test', refresh_token: 'test', token_type: 'Bearer', expires_in: 300,
      scope: [...STUDENT_READ_SCOPES.slice(0, 2), STUDENT_WRITE_SCOPES[0]].join(' ') });
  const grant = await new GoogleOAuth(config, transport).exchange({ code: 'test', verifier: 'test' });
  assert.equal(grant.tokens.scopes.includes(STUDENT_WRITE_SCOPES[1]), false);
  assert.equal((await inspectStudentSubmission(withProvider(), { ...target, scopes: grant.tokens.scopes })).capability, 'insufficient_scopes');
});

test('eligibility checks provider identity, both associations, the deadline and independent own submission', async () => {
  const requests = [];
  const eligible = await inspectStudentSubmission(withProvider({}, requests), target);
  assert.equal(eligible.capability, 'eligible');
  assert.equal(eligible.submission.id, '789');
  assert.ok(requests.some(r => new URL(r.url).searchParams.get('userId') === 'me'));
  const cases = [
    [{ '/v1/userinfo': { sub: 'different' } }, 'wrong_account'],
    [{ [workPath]: { ...work, associatedWithDeveloper: false } }, 'not_developer_associated'],
    [{ [workPath + '/studentSubmissions/789']: { ...submission, associatedWithDeveloper: false } }, 'not_developer_associated'],
    [{ [workPath]: { ...work, workType: 'SHORT_ANSWER_QUESTION' } }, 'unsupported_work_type'],
    [{ [workPath]: { ...work, dueDate: { year: 2000, month: 1, day: 1 }, dueTime: {} } }, 'closed_or_not_modifiable'],
    [{ [workPath + '/studentSubmissions/789']: { ...submission, userId: 'another' } }, 'provider_unavailable'],
    [{ [workPath + '/studentSubmissions']: {} }, 'closed_or_not_modifiable'],
    [{ [workPath + '/studentSubmissions/789']: { ...submission, state: 'TURNED_IN' } }, 'already_submitted'],
    [{ [workPath + '/studentSubmissions/789']: { ...submission, state: 'RETURNED' } }, 'closed_or_not_modifiable'],
    [{ '/v1/userinfo': new Response(null, { status: 401 }) }, 'reconnect_required'],
    [{ [workPath]: new Response(null, { status: 403 }) }, 'closed_or_not_modifiable'],
  ];
  for (const [overrides, expected] of cases) {
    assert.equal((await inspectStudentSubmission(withProvider(overrides), target)).capability, expected);
  }
});

test('a write timeout still needs a separate GET and cannot invent an official state', async () => {
  const { submission: before } = await inspectStudentSubmission(withProvider(), target);
  const path = workPath + '/studentSubmissions/789';
  const requests = [];
  const provider = withProvider({
    [path + ':turnIn']: new Error('timeout'),
    [path]: { ...submission, state: 'TURNED_IN' },
  }, requests);
  const result = await writeAndReadStudentSubmission(provider, target, before, 'turn_in', 'drive_1');
  assert.equal(result.actual.state, 'TURNED_IN');
  assert.deepEqual(requests.map(r => r.path), [path + ':turnIn', path]);
  assert.equal(requests[0].body, undefined);
  const unreadable = await writeAndReadStudentSubmission(withProvider({
    [path + ':turnIn']: Response.json({}), [path]: new Error('offline'),
  }), target, before, 'turn_in', 'drive_1');
  assert.equal(unreadable.actual, null);
  const denied = await writeAndReadStudentSubmission(withProvider({
    [path + ':modifyAttachments']: new Response(null, { status: 403 }),
  }), target, before, 'attach', 'drive_1');
  assert.equal(denied.denied, true);
  assert.deepEqual(denied.actual.attachmentIds, []);
});

test('only confirmed, matching Drive metadata and Classroom attachment are accepted', async () => {
  const path = workPath + '/studentSubmissions/789';
  const { submission: before } = await inspectStudentSubmission(withProvider(), target);
  const requests = [];
  const file = { name: 'work.pdf', mime: 'application/pdf', size: 40, hash: 'abc' };
  const metadata = { id: 'drive_1', name: file.name, mimeType: file.mime, size: '40', sha256Checksum: file.hash, ownedByMe: true, trashed: false };
  const provider = withProvider({
    '/drive/v3/files/generateIds': { ids: ['drive_1'] }, '/upload/drive/v3/files': { id: 'drive_1' },
    '/drive/v3/files/drive_1': metadata,
    [path + ':modifyAttachments']: Response.json({}),
    [path]: { ...submission, assignmentSubmission: { attachments: [{ driveFile: { id: 'drive_1' } }] } },
  }, requests);
  const id = await provider.allocateDriveId();
  await provider.uploadDriveFile(id, { ...file, bytes: Buffer.from('fixture') });
  assert.ok(Buffer.from(requests[1].body).includes(Buffer.from('"id":"drive_1"')));
  assert.equal(await provider.driveFile(id, file), true);
  const fixture = Buffer.from('fixture');
  const fallback = new GoogleSubmissionProvider('test-bearer', async url =>
    new URL(url).searchParams.get('alt') === 'media' ? new Response(fixture) :
      Response.json({ ...metadata, size: String(fixture.length), sha256Checksum: undefined }));
  assert.equal(await fallback.driveFile(id, {
    ...file, size: fixture.length, hash: createHash('sha256').update(fixture).digest('hex'),
  }), true);
  await assert.rejects(withProvider({ '/drive/v3/files/drive_1': { ...metadata, ownedByMe: false } }).driveFile(id, file), { status: 422 });
  const verified = await writeAndReadStudentSubmission(provider, target, before, 'attach', id);
  assert.deepEqual(verified.actual.attachmentIds, [id]);
});

test('file boundary rejects wrong type, ZIP without Word parts, and oversize streams', async () => {
  const pdf = Buffer.from('%PDF-1.7\nexample\n%%EOF\n');
  assert.equal(validateSubmissionFile('lab.pdf', 'application/pdf', pdf).size, pdf.length);
  assert.throws(() => validateSubmissionFile('lab.docx', 'application/octet-stream', pdf), /valid DOCX or PDF/);
  assert.throws(() => validateSubmissionFile('../lab.pdf', 'application/pdf', pdf), /valid name/);
  const request = new Request('https://example.test', { method: 'PUT',
    headers: { 'x-kyu-filename': 'lab.pdf', 'content-type': 'application/pdf' },
    body: Buffer.alloc(GOOGLE_FILE_LIMIT + 1) });
  await assert.rejects(readSubmissionFile(request), { status: 413 });
});

test('teacher workflow rejects the wrong identity and independently reads a single project-associated publication', async () => {
  const teacher = { email: 'teacher@example.test', email_verified: true, sub: 'teacher' };
  const input = { courseId: '123', email: teacher.email, runId: 'fixture-run', scopes: TEACHER_SCOPES };
  const marker = 'Kyu pilot receipt fixture-run';
  const requests = [];
  const provider = withProvider({
    '/v1/userinfo': teacher, '/v1/courses': { courses: [{ id: '123', courseState: 'ACTIVE' }] },
    '/v1/courses/123/courseWork': { id: '456' }, [workPath]: { ...work, description: marker },
  }, requests);
  await assert.rejects(prepareTeacherPilot(provider, { ...input, email: 'other@example.test' }), { status: 403 });
  const prepared = await prepareTeacherPilot(provider, input);
  const before = requests.length;
  await assert.rejects(publishTeacherPilot(provider, prepared, async () => { throw new Error('previous intent'); }), /previous intent/);
  assert.equal(requests.length, before);
  const receipt = await publishTeacherPilot(provider, prepared, async () => {});
  assert.deepEqual(receipt, { courseId: '123', workId: '456', associatedWithDeveloper: true, state: 'PUBLISHED' });
  assert.ok(requests.some(r => new URL(r.url).searchParams.get('teacherId') === 'me'));
  assert.equal(requests.at(-1).path, workPath);
});
