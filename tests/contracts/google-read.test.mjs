import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GoogleClassroomReader,
  GoogleReadError,
  googleDueAt,
  googleWorkKey,
  parseGoogleAnnouncementPost,
  parseGoogleCourse,
  parseGoogleMaterialPost,
  parseGoogleTopic,
  parseGoogleWork,
} from '../../src/server/integrations/google-classroom/read.ts';
import { normalizeGoogleAttachments } from '../../src/server/integrations/google-classroom/material-discovery.ts';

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
    if (url.pathname === '/v1/courses') {
      if (url.searchParams.get('teacherId') === 'me') return json({});
      assert.equal(url.searchParams.get('studentId'), 'me');
      return json(url.searchParams.has('pageToken') ? { courses: [course('c2')] } : { courses: [course('c1')], nextPageToken: 'page2' });
    }
    const courseId = url.pathname.split('/')[3];
    if (url.pathname.endsWith('/studentSubmissions')) { assert.equal(url.searchParams.get('userId'), 'me'); return json(url.searchParams.has('pageToken') ? {} : { studentSubmissions: [{ courseId, courseWorkId: 'w1', id: 's1', state: 'NEW' }], nextPageToken: 's2' }); }
    assert.equal(url.searchParams.get('courseWorkStates'), 'PUBLISHED');
    return json(url.searchParams.has('pageToken') ? { courseWork: [work(courseId, 'w2')] } : { courseWork: [work(courseId)], nextPageToken: 'w2' });
  });
  const result = await reader.snapshot();
  assert.equal(calls.length, 11); assert.equal(result.items.length, 4); assert.equal(result.issues.length, 0);
  assert.deepEqual(result.items[0].submission, { id: 's1', state: 'NEW', updatedAt: null, late: false });
  assert.equal(result.items[1].submission, null);
});

test('empty courses are successful; repeated page tokens and duplicate coursework are rejected', async () => {
  assert.deepEqual(await new GoogleClassroomReader('t', async () => json({})).snapshot(), {
    courses: [], items: [], materials: [], announcements: [], topics: [], familyStatuses: [], completedCourseIds: [], issues: [],
  });
  await assert.rejects(new GoogleClassroomReader('t', async () => json({ nextPageToken: 'same' })).snapshot(), { code: 'INVALID_PROVIDER_DATA' });
  const result = await new GoogleClassroomReader('t', async input => new URL(input).pathname === '/v1/courses' ? json({ courses: [course('c1')] }) : json({ courseWork: [work(), work()] })).snapshot();
  assert.equal(result.items.length, 0); assert.equal(result.issues[0].code, 'INVALID_PROVIDER_DATA');
});

test('submission dates come from the latest turn-in transition after any reclaim', async () => {
  const transition = (state, hour) => ({ stateHistory: { state, stateTimestamp: `2026-11-10T0${hour}:00:00Z` } });
  const cases = [
    { current: 'RETURNED', history: [transition('RETURNED', 6), transition('TURNED_IN', 4), transition('RECLAIMED_BY_STUDENT', 3), transition('TURNED_IN', 2)], expected: '2026-11-10T04:00:00.000Z' },
    { current: 'RETURNED', history: [transition('TURNED_IN', 2), transition('RECLAIMED_BY_STUDENT', 3), transition('RETURNED', 4)], expected: null },
    { current: 'RETURNED', history: [transition('CREATED', 2), transition('RETURNED', 4)], expected: null },
    { current: 'TURNED_IN', history: [], expected: null },
    { current: 'RETURNED', history: [
      { stateHistory: { state: 'RECLAIMED_BY_STUDENT', stateTimestamp: '2026-11-10T03:00:00.000001Z' } },
      { stateHistory: { state: 'TURNED_IN', stateTimestamp: '2026-11-10T03:00:00.000002Z' } },
    ], expected: '2026-11-10T03:00:00.000Z' },
  ];
  for (const { current, history, expected } of cases) {
    const reader = new GoogleClassroomReader('t', async input => {
      const path = new URL(input).pathname;
      if (path === '/v1/courses') return json({ courses: [course('c1')] });
      if (!path.endsWith('/studentSubmissions')) return json({ courseWork: [work()] });
      return json({ studentSubmissions: [{ courseId: 'c1', courseWorkId: 'w1', id: 's1', state: current,
        updateTime: '2026-11-10T09:00:00Z', submissionHistory: history }] });
    });
    const { items, issues } = await reader.snapshot();
    assert.deepEqual(issues, []);
    assert.equal(items[0].submission.state, current);
    assert.equal(items[0].submission.submittedAt, expected);
  }
});

test('sync discovers new teaching courses and provider owners without assuming recording access', async () => {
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
    return json({ courses: [{ ...course('discrete'), ownerId: 'teacher-1' }, { ...course('new-course'), ownerId: 'another-teacher' }] });
  });
  const snapshot = await reader.snapshot();
  assert.deepEqual(courseQueries, ['student', 'teacher']);
  assert.deepEqual(snapshot.courses.map(c => [c.externalId, c.classroomRole, c.ownerId]),
    [['discrete', 'teacher', 'teacher-1'], ['new-course', 'teacher', 'another-teacher']]);
  assert.deepEqual(snapshot.completedCourseIds, ['discrete', 'new-course']);
  assert.deepEqual(snapshot.items, []);
});

test('failure to read teaching memberships keeps the student snapshot partial and usable', async () => {
  const calls = [];
  const reader = new GoogleClassroomReader('t', async input => {
    const url = new URL(input);
    calls.push(url.searchParams.has('teacherId') ? 'teacher' : url.pathname);
    if (url.searchParams.has('teacherId')) return new Response('', { status: 403 });
    if (url.searchParams.has('studentId')) return json({ courses: [course('c1')] });
    if (url.pathname.endsWith('/studentSubmissions')) return json({});
    return json({ courseWork: [work()] });
  });
  const result = await reader.snapshot();
  assert.equal(result.courses[0].classroomRole, 'student');
  assert.equal(result.items.length, 1);
  assert.deepEqual(result.issues, [{ courseId: null, code: 'FORBIDDEN' }]);
  assert.deepEqual(calls, ['/v1/courses', '/v1/courses/c1/courseWork', '/v1/courses/c1/courseWork/-/studentSubmissions', 'teacher']);
});

test('bounded retries honor backoff and failed submission reads omit submission instead of wiping with null', async () => {
  let tries = 0; const delays = [];
  const result = await new GoogleClassroomReader('t', async input => {
    const path = new URL(input).pathname;
    if (path === '/v1/courses') return json({ courses: [course('c1')] });
    if (path.endsWith('/studentSubmissions')) return new Response('', { status: 403 });
    if (++tries < 3) return new Response('', { status: 429, headers: { 'retry-after': '1' } });
    return json({ courseWork: [work()] });
  }, async delay => { delays.push(delay); }).snapshot();
  assert.equal(tries, 3); assert.deepEqual(delays, [1000, 1000]);
  assert.equal(result.items[0].submission, undefined);
  assert.equal('submission' in result.items[0], false);
  assert.equal(result.issues[0].code, 'FORBIDDEN');
  assert.deepEqual(result.familyStatuses.find(f => f.family === 'course_work'), {
    courseExternalId: 'c1', family: 'course_work', status: 'complete', errorCode: null,
  });
  assert.deepEqual(result.familyStatuses.find(f => f.family === 'student_submissions'), {
    courseExternalId: 'c1', family: 'student_submissions', status: 'missing_scope', errorCode: 'FORBIDDEN',
  });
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

test('course parser strips enrollmentCode and preserves section without inventing a code', () => {
  const parsed = parseGoogleCourse({
    ...course('c1'),
    section: 'BSCS 3-A',
    enrollmentCode: 'SECRET-JOIN-99',
    description: 'Intro to OOP',
  });
  assert.equal(parsed.section, 'BSCS 3-A');
  assert.equal('enrollmentCode' in parsed, false);
  assert.equal('code' in parsed, false);
});

test('Classroom course metadata retains an optional subject and room when Google returns them', () => {
  const metadata = parseGoogleCourse({ ...course('c1'), subject: 'Computer Science', room: 'Lab 402' });
  assert.equal(metadata.subject, 'Computer Science');
  assert.equal(metadata.room, 'Lab 402');
  const absent = parseGoogleCourse(course('c1'));
  assert.equal(absent.subject, undefined);
  assert.equal(absent.room, undefined);
});

test('attachments, topics, materials, announcements, and short/MC coursework normalize safely', () => {
  const rawWork = {
    ...work('c1', 'q1'),
    workType: 'MULTIPLE_CHOICE_QUESTION',
    topicId: 'top_1',
    maxPoints: 25,
    materials: [
      { driveFile: { driveFile: { id: 'drv1', title: 'Slides.pdf', alternateLink: 'https://drive.google.com/file/d/drv1/view' } } },
      { youtubeVideo: { id: 'yt1', title: 'Lecture 1', alternateLink: 'https://www.youtube.com/watch?v=yt1' } },
      { link: { title: 'MDN Docs', url: 'https://developer.mozilla.org/en-US/' } },
      { link: { title: 'Insecure Link', url: 'http://insecure.example/page' } },
      { form: { title: 'Quiz Form', formUrl: 'https://docs.google.com/forms/d/e/123/viewform' } },
    ],
  };
  const parsedWork = parseGoogleWork(rawWork, 'c1');
  assert.equal(parsedWork.workType, 'MULTIPLE_CHOICE_QUESTION');
  assert.equal(parsedWork.topicId, 'top_1');
  assert.equal(parsedWork.maxPoints, 25);
  assert.equal('submission' in parsedWork, false);
  assert.deepEqual(parsedWork.attachments, [
    { kind: 'drive_file', externalId: 'drv1', title: 'Slides.pdf', url: 'https://drive.google.com/file/d/drv1/view' },
    { kind: 'youtube', externalId: 'yt1', title: 'Lecture 1', url: 'https://www.youtube.com/watch?v=yt1' },
    { kind: 'link', title: 'MDN Docs', url: 'https://developer.mozilla.org/en-US/' },
    { kind: 'link', title: 'Insecure Link', url: null },
    { kind: 'form', title: 'Quiz Form', url: 'https://docs.google.com/forms/d/e/123/viewform' },
  ]);
  assert.equal(normalizeGoogleAttachments({ ...rawWork, state: 'DRAFT' }, 'c1').length, 0);

  const topic = parseGoogleTopic({ courseId: 'c1', topicId: 'top_1', name: 'Week 1', updateTime: '2026-11-10T01:00:00Z' }, 'c1');
  assert.equal(topic.name, 'Week 1');
  assert.equal(topic.topicId, 'top_1');

  const mat = parseGoogleMaterialPost({
    courseId: 'c1', id: 'm1', state: 'PUBLISHED', title: 'Syllabus', description: 'Read before class',
    topicId: 'top_1', creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T02:00:00Z',
    alternateLink: 'https://classroom.google.com/c/c1/m/m1',
    materials: [{ link: { title: 'Course Site', url: 'https://example.edu/oop' } }],
  }, 'c1');
  assert.equal(mat.externalId, 'material:c1:m1');
  assert.equal(mat.attachments[0].title, 'Course Site');

  const ann = parseGoogleAnnouncementPost({
    courseId: 'c1', id: 'a1', state: 'PUBLISHED', text: 'Midterm moved to Friday.',
    creatorUserId: 'teacher_1', creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T02:00:00Z',
    alternateLink: 'https://classroom.google.com/c/c1/p/a1',
  }, 'c1');
  assert.equal(ann.externalId, 'announcement:c1:a1');
  assert.equal(ann.creatorUserId, 'teacher_1');
});

test('scoped snapshot reads materials, announcements, topics, teacher work, and isolates family failures', async () => {
  const scopes = [
    'https://www.googleapis.com/auth/classroom.courses.readonly',
    'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
    'https://www.googleapis.com/auth/classroom.coursework.students.readonly',
    'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
    'https://www.googleapis.com/auth/classroom.announcements.readonly',
    'https://www.googleapis.com/auth/classroom.topics.readonly',
  ];
  const reader = new GoogleClassroomReader('t', async input => {
    const url = new URL(input);
    const path = url.pathname;
    if (path === '/v1/courses') {
      if (url.searchParams.get('studentId') === 'me') return json({ courses: [course('c1')] });
      return json({ courses: [{ ...course('t1'), ownerId: 'me' }] });
    }
    if (path === '/v1/courses/c1/courseWork') return json({ courseWork: [{ ...work('c1', 'w1'), workType: 'SHORT_ANSWER_QUESTION', topicId: 'top_1' }] });
    if (path === '/v1/courses/c1/courseWork/-/studentSubmissions') {
      return json({ studentSubmissions: [{
        courseId: 'c1', courseWorkId: 'w1', id: 's1', state: 'RETURNED', assignedGrade: 95, draftGrade: 90,
        alternateLink: 'https://classroom.google.com/c/c1/a/w1/submissions/s1',
        submissionHistory: [{ stateHistory: { state: 'TURNED_IN', stateTimestamp: '2026-11-10T04:00:00Z' } }],
      }] });
    }
    if (path === '/v1/courses/c1/courseWorkMaterials') {
      return json({ courseWorkMaterial: [{
        courseId: 'c1', id: 'm1', state: 'PUBLISHED', title: 'Lab Notes', creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T01:00:00Z',
      }] });
    }
    if (path === '/v1/courses/c1/announcements') return new Response('', { status: 500 });
    if (path === '/v1/courses/c1/topics') return json({ topic: [{ courseId: 'c1', topicId: 'top_1', name: 'Module 1' }] });
    if (path === '/v1/courses/t1/courseWork') return json({ courseWork: [work('t1', 'tw1')] });
    if (path === '/v1/courses/t1/courseWorkMaterials') return json({});
    if (path === '/v1/courses/t1/announcements') return json({
      announcements: [{ courseId: 't1', id: 'ta1', state: 'PUBLISHED', text: 'Welcome class!', creationTime: '2026-11-10T01:00:00Z', updateTime: '2026-11-10T01:00:00Z' }],
    });
    if (path === '/v1/courses/t1/topics') return json({});
    return new Response('', { status: 404 });
  }, async () => {});

  const snap = await reader.snapshot(undefined, { scopes });
  assert.equal(snap.items.length, 2);
  assert.equal(snap.items[0].workType, 'SHORT_ANSWER_QUESTION');
  assert.equal(snap.items[0].submission.assignedGrade, 95);
  assert.equal(snap.items[0].submission.draftGrade, 90);
  assert.equal(snap.items[1].courseExternalId, 't1');
  assert.equal(snap.items[1].submission, undefined);
  assert.equal(snap.materials.length, 1);
  assert.equal(snap.announcements.length, 1);
  assert.equal(snap.topics.length, 1);
  assert.deepEqual(snap.familyStatuses.find(f => f.courseExternalId === 'c1' && f.family === 'announcements'), {
    courseExternalId: 'c1', family: 'announcements', status: 'failed', errorCode: 'UNAVAILABLE',
  });
  assert.deepEqual(snap.familyStatuses.find(f => f.courseExternalId === 'c1' && f.family === 'materials'), {
    courseExternalId: 'c1', family: 'materials', status: 'complete', errorCode: null,
  });
  assert.deepEqual(snap.familyStatuses.find(f => f.courseExternalId === 't1' && f.family === 'student_submissions'), {
    courseExternalId: 't1', family: 'student_submissions', status: 'skipped', errorCode: null,
  });
});
