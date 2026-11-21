import test from 'node:test';
import assert from 'node:assert/strict';
import { GoogleClassroomReader, GoogleReadError, googleDueAt, googleWorkKey, parseGoogleWork } from '../../src/server/integrations/google-classroom/read.ts';

const course = id => ({ id, name: `Course ${id}`, courseState: 'ACTIVE' });
const work = (courseId = 'c1', id = 'w1') => ({ courseId, id, title: 'Database normalization lab', description: 'Explain the dependencies.', state: 'PUBLISHED', workType: 'ASSIGNMENT', creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T02:00:00Z', alternateLink: 'https://classroom.google.com/c/abc/a/xyz/details' });
const json = value => Response.json(value);

test('course-scoped keys cannot collide and full provider text is retained', () => {
  assert.notEqual(googleWorkKey('a_b', 'c'), googleWorkKey('a', 'b_c'));
  const input = { ...work(), title: '🎓'.repeat(3000), description: 'n'.repeat(30000) };
  assert.equal(parseGoogleWork(input, 'c1').title, input.title);
  assert.equal(parseGoogleWork(input, 'c1').description, input.description);
  assert.throws(() => parseGoogleWork({ ...input, title: input.title + 'x' }, 'c1'), GoogleReadError);
  assert.throws(() => parseGoogleWork({ ...input, description: input.description + 'x' }, 'c1'), GoogleReadError);
});

test('UTC deadlines convert accurately to Manila; missing deadlines remain absent', () => {
  assert.equal(googleDueAt({ year: 2026, month: 11, day: 17 }, { hours: 15, minutes: 59 }), '2026-11-17T15:59:00.000Z');
  assert.equal(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(googleDueAt({ year: 2026, month: 11, day: 17 }, { hours: 15, minutes: 59 }))), '23:59');
  assert.equal(googleDueAt(undefined, undefined), null);
  assert.throws(() => googleDueAt({ year: 2026, month: 2, day: 30 }, {}), GoogleReadError);
  assert.throws(() => googleDueAt({ year: 2026, month: 11, day: 1 }, undefined), GoogleReadError);
});

test('drafts are excluded, malformed ownership and unsafe source links fail closed', () => {
  assert.equal(parseGoogleWork({ ...work(), state: 'DRAFT' }, 'c1'), null);
  assert.equal(parseGoogleWork({ ...work(), state: 'DELETED' }, 'c1'), null);
  assert.throws(() => parseGoogleWork({ ...work(), state: 'UNKNOWN_NEW_STATE' }, 'c1'), GoogleReadError);
  assert.throws(() => parseGoogleWork({ ...work(), state: undefined }, 'c1'), GoogleReadError);
  for (const input of [{ ...work(), courseId: 'other' }, { ...work(), alternateLink: 'https://evil.example/a' }, { ...work(), title: '\ud800' }]) assert.throws(() => parseGoogleWork(input, 'c1'), GoogleReadError);
  assert.throws(() => parseGoogleWork({ ...work(), updateTime: '2026-02-30T01:00:00Z' }, 'c1'), GoogleReadError);
});

test('all three resources paginate with student-only queries; NEW submission is actual metadata', async () => {
  const calls = [];
  const reader = new GoogleClassroomReader('private-test-token', async (input, options) => {
    const url = new URL(input); calls.push(url);
    assert.equal(options.method, 'GET'); assert.equal(options.redirect, 'error'); assert.equal(options.headers.Authorization, 'Bearer private-test-token');
    assert.equal(url.origin, 'https://classroom.googleapis.com'); assert.equal(url.searchParams.has('access_token'), false);
    if (url.pathname === '/v1/courses') { assert.equal(url.searchParams.get('studentId'), 'me'); return json(url.searchParams.has('pageToken') ? { courses: [course('c2')] } : { courses: [course('c1')], nextPageToken: 'page2' }); }
    const courseId = url.pathname.split('/')[3];
    if (url.pathname.endsWith('/studentSubmissions')) { assert.equal(url.searchParams.get('userId'), 'me'); return json(url.searchParams.has('pageToken') ? {} : { studentSubmissions: [{ courseId, courseWorkId: 'w1', id: 's1', state: 'NEW' }], nextPageToken: 's2' }); }
    assert.equal(url.searchParams.get('courseWorkStates'), 'PUBLISHED');
    return json(url.searchParams.has('pageToken') ? { courseWork: [work(courseId, 'w2')] } : { courseWork: [work(courseId)], nextPageToken: 'w2' });
  });
  const result = await reader.snapshot();
  assert.equal(calls.length, 10); assert.equal(result.items.length, 4); assert.equal(result.issues.length, 0);
  assert.deepEqual(result.items[0].submission, { id: 's1', state: 'NEW', updatedAt: null, late: false });
  assert.equal(result.items[1].submission, null);
});

test('empty courses are successful; repeated page tokens and duplicate coursework are rejected', async () => {
  assert.deepEqual(await new GoogleClassroomReader('t', async () => json({})).snapshot(), { courses: [], items: [], completedCourseIds: [], issues: [] });
  await assert.rejects(new GoogleClassroomReader('t', async () => json({ nextPageToken: 'same' })).snapshot(), { code: 'INVALID_PROVIDER_DATA' });
  const result = await new GoogleClassroomReader('t', async input => new URL(input).pathname === '/v1/courses' ? json({ courses: [course('c1')] }) : json({ courseWork: [work(), work()] })).snapshot();
  assert.equal(result.items.length, 0); assert.equal(result.issues[0].code, 'INVALID_PROVIDER_DATA');
});

test('sync refreshes metadata for already granted teaching courses without importing their coursework', async () => {
  const courseQueries = [];
  const reader = new GoogleClassroomReader('t', async input => {
    const url = new URL(input);
    assert.equal(url.pathname, '/v1/courses');
    if (url.searchParams.has('studentId')) {
      courseQueries.push('student');
      return json({ courses: [] });
    }
    assert.equal(url.searchParams.get('teacherId'), 'me');
    courseQueries.push('teacher');
    return json({ courses: [course('discrete'), course('ungranted')] });
  });
  const snapshot = await reader.snapshot(undefined, ['discrete', 'former']);
  assert.deepEqual(courseQueries, ['student', 'teacher']);
  assert.deepEqual(snapshot.courses.map(c => c.externalId), ['discrete']);
  assert.deepEqual(snapshot.completedCourseIds, ['discrete']);
  assert.deepEqual(snapshot.items, []);
});

test('bounded retries honor backoff and unavailable metadata stays unknown/partial', async () => {
  let tries = 0; const delays = [];
  const result = await new GoogleClassroomReader('t', async input => {
    const path = new URL(input).pathname;
    if (path === '/v1/courses') return json({ courses: [course('c1')] });
    if (path.endsWith('/studentSubmissions')) return new Response('', { status: 403 });
    if (++tries < 3) return new Response('', { status: 429, headers: { 'retry-after': '1' } });
    return json({ courseWork: [work()] });
  }, async delay => { delays.push(delay); }).snapshot();
  assert.equal(tries, 3); assert.deepEqual(delays, [1000, 1000]);
  assert.equal(result.items[0].submission, null); assert.equal(result.issues[0].code, 'FORBIDDEN');
});

test('401 requires reconnect, 403/404 fail without retry, 5xx stops at three attempts, transport abort is safe', async () => {
  for (const [status, code, attempts] of [[401, 'RECONNECT_REQUIRED', 1], [403, 'FORBIDDEN', 1], [404, 'NOT_FOUND', 1], [500, 'UNAVAILABLE', 3]]) {
    let calls = 0;
    await assert.rejects(new GoogleClassroomReader('t', async () => { calls++; return new Response('', { status }); }, async () => {}).snapshot(), { code });
    assert.equal(calls, attempts);
  }
  await assert.rejects(new GoogleClassroomReader('t', async (_url, options) => { assert.ok(options.signal); throw new DOMException('aborted', 'AbortError'); }).snapshot(), { code: 'UNAVAILABLE' });
});

test('one inaccessible course retains a partial result without pretending missing data is empty', async () => {
  const result = await new GoogleClassroomReader('t', async input => {
    const path = new URL(input).pathname;
    if (path === '/v1/courses') return json({ courses: [course('c1'), course('c2')] });
    if (path.includes('/c2/')) return new Response('', { status: 404 });
    return path.endsWith('/studentSubmissions') ? json({}) : json({ courseWork: [work()] });
  }).snapshot();
  assert.equal(result.items.length, 1); assert.deepEqual(result.completedCourseIds, ['c1']); assert.deepEqual(result.issues, [{ courseId: 'c2', code: 'NOT_FOUND' }]);
});
