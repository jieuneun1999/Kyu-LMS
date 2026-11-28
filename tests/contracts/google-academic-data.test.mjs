import test from 'node:test';
import assert from 'node:assert/strict';
import { taskSnapshot } from '../../src/features/personal-tasks/client.ts';
import { useAcademicStore } from '../../src/stores/academic-store.ts';
const course = { id: 'a3000000-1111-4000-8000-000000000001', name: 'Database Systems', code: 'BSIT 2A', provider: 'google_classroom', provider_metadata: { sourceUrl: 'https://classroom.google.com/c/abc' }, synced_at: '2026-11-10T02:00:00Z', stale: false };
const item = { id: 'a4000000-1111-4000-8000-000000000001', course_id: course.id, title: 'Normalization lab', description: 'Find dependencies.', due_at: '2026-11-17T15:59:00Z', source_url: 'https://classroom.google.com/c/abc/a/def/details', created_at: '2026-11-10T00:00:00Z', updated_at: '2026-11-10T01:00:00Z', synced_at: course.synced_at, stale: false, provider_metadata: { submission: null }, progress: 'todo', completed_at: null, version: 1 };
const data = changes => ({ tasks: [], courses: [course], providerItems: [item], providerReady: true, ...changes });
const response = value => Response.json({ ok: true, ownerId: 'A', data: value });
const store = () => useAcademicStore.getState();

test('provider snapshot preserves full content, actual dates and unknown status without creating a receipt', () => {
  const result = taskSnapshot(data({ providerItems: [{ ...item, title: 'x'.repeat(3000), description: 'd'.repeat(30000) }] }));
  assert.equal(result.tasks[0].title.length, 3000); assert.equal(result.tasks[0].description.length, 30000);
  assert.equal(result.tasks[0].dueAt.toISOString(), '2026-11-17T15:59:00.000Z');
  assert.equal(result.tasks[0].officialStatus, 'unknown'); assert.equal(result.tasks[0].lastVerifiedAt, undefined); assert.equal(result.tasks[0].isDemo, false);
  const verified = taskSnapshot(data({ providerItems: [{ ...item, provider_metadata: { submission: { state: 'TURNED_IN' } } }] }));
  assert.equal(verified.tasks[0].googleSubmissionState, 'TURNED_IN'); assert.ok(verified.tasks[0].lastVerifiedAt); assert.equal(verified.tasks[0].officialStatus, 'submitted');
  assert.throws(() => taskSnapshot(data({ providerItems: [{ ...item, source_url: 'https://evil.example' }] })));
  assert.throws(() => taskSnapshot(data({ courses: [] })));
});

test('a verified receipt updates official status without changing due date or personal progress', () => {
  const receipt = { item_id: item.id, google_state: 'TURNED_IN', last_verified_at: '2026-11-10T03:00:00Z' };
  const providerItems = [{ ...item, provider_metadata: { submission: { state: 'CREATED', updatedAt: '2026-11-10T01:00:00Z' } } }];
  const snapshot = taskSnapshot(data({ providerItems, submissionReceipts: [receipt] }));
  assert.equal(snapshot.tasks[0].officialStatus, 'submitted');
  assert.equal(snapshot.tasks[0].lastVerifiedAt.toISOString(), '2026-11-10T03:00:00.000Z');
  assert.equal(snapshot.tasks[0].personalProgress, 'todo');
  assert.equal(snapshot.tasks[0].dueAt.toISOString(), '2026-11-17T15:59:00.000Z');

  const reclaimed = { ...item, synced_at: '2026-11-10T04:01:00Z', provider_metadata: {
    submission: { state: 'RECLAIMED_BY_STUDENT', updatedAt: '2026-11-10T04:00:00Z' },
  }, progress: 'done', completed_at: '2026-11-10T03:30:00Z' };
  const updated = taskSnapshot(data({ providerItems: [reclaimed], submissionReceipts: [receipt] })).tasks[0];
  assert.equal(updated.officialStatus, 'not_submitted');
  assert.equal(updated.personalProgress, 'done');

  const unavailable = taskSnapshot(data({ providerItems: [reclaimed], submissionReceipts: null })).tasks[0];
  assert.equal(unavailable.officialStatus, 'unknown');
  assert.equal(unavailable.personalProgress, 'done');
});

test('Classroom completion and submitted time are separate from checklist and verification time', () => {
  const submittedAt = '2026-11-10T01:15:00.000Z';
  const project = submission => taskSnapshot(data({ providerItems: [{ ...item, provider_metadata: { submission } }] })).tasks[0];
  const returned = project({ state: 'RETURNED', submittedAt });
  assert.equal(returned.providerCompletion, 'done');
  assert.equal(returned.submittedAt.toISOString(), submittedAt);
  assert.equal(returned.personalProgress, 'todo');
  assert.equal(returned.completedAt, undefined);
  assert.equal(project({ state: 'RETURNED' }).providerCompletion, 'unknown');
  assert.equal(project({ state: 'TURNED_IN' }).providerCompletion, 'done');
  assert.equal(project({ state: 'TURNED_IN' }).submittedAt, undefined);
  const reclaimed = project({ state: 'RECLAIMED_BY_STUDENT', submittedAt });
  assert.equal(reclaimed.providerCompletion, 'todo');
  assert.equal(reclaimed.submittedAt, undefined);
});

test('matching verified receipts retain turn-in evidence from a later sync observation', () => {
  const syncedAt = '2026-11-10T05:00:00.000Z';
  const submittedAt = '2026-11-10T01:15:00.000Z';
  const providerItems = [{ ...item, synced_at: syncedAt, provider_metadata: {
    submission: { id: 's1', state: 'RETURNED', updatedAt: '2026-11-10T03:00:00.000Z', observedAt: syncedAt, submittedAt },
  } }];
  const receipt = { item_id: item.id, provider_submission_id: 's1', google_state: 'RETURNED', last_verified_at: '2026-11-10T04:00:00.000Z' };
  const matching = taskSnapshot(data({ providerItems, submissionReceipts: [receipt] })).tasks[0];
  assert.equal(matching.providerCompletion, 'done');
  assert.equal(matching.submittedAt.toISOString(), submittedAt);

  const otherSubmission = taskSnapshot(data({ providerItems, submissionReceipts: [{ ...receipt, provider_submission_id: 'other' }] })).tasks[0];
  assert.equal(otherSubmission.providerCompletion, 'unknown');
  assert.equal(otherSubmission.submittedAt, undefined);
});

test('live store only shows saved items, retains confirmed data on failure and rejects progress writes to provider coursework', async () => {
  const original = globalThis.fetch;
  try {
    store().startSession('A'); assert.deepEqual(store().items, []); assert.deepEqual(store().courses, []); assert.deepEqual(store().events, []);
    globalThis.fetch = async url => { assert.equal(url, '/api/academic-data'); return response(data()); };
    await store().loadTasks(); assert.equal(store().items.length, 1); assert.equal(store().items.some(i => i.isDemo), false);
    assert.deepEqual(store().events, []);
    globalThis.fetch = async () => { throw new Error('offline'); }; await store().loadTasks(); assert.equal(store().items[0].id, item.id); assert.equal(store().items.some(i => i.isDemo), false);
    let writes = 0;
    globalThis.fetch = async () => {
      writes++;
      throw new Error('Unexpected fetch for disallowed LMS manual progress write');
    };
    assert.equal(await store().updatePersonalProgress(item.id, 'done'), false);
    assert.equal(store().items[0].personalProgress, 'todo');
    assert.equal(writes, 0);
    store().startSession('B'); assert.deepEqual(store().items, []); assert.deepEqual(store().events, []);
  } finally { globalThis.fetch = original; store().resetSession(); }
});

test('overlapping workspace refreshes keep a loaded detail mounted and ignore the older snapshot', async () => {
  const original = globalThis.fetch;
  try {
    store().startSession('A');
    globalThis.fetch = async () => response(data());
    await store().loadTasks();
    let finishFirst, finishSecond;
    const first = new Promise(resolve => { finishFirst = resolve; });
    const second = new Promise(resolve => { finishSecond = resolve; });
    globalThis.fetch = () => first;
    const older = store().loadTasks();
    globalThis.fetch = () => second;
    const newer = store().loadTasks();
    assert.equal(store().taskStatus, 'refreshing');
    assert.equal(store().items[0].id, item.id);
    finishSecond(response(data({ providerItems: [{ ...item, title: 'Newer coursework' }] })));
    await newer;
    finishFirst(response(data()));
    await older;
    assert.equal(store().taskStatus, 'ready');
    assert.equal(store().items[0].title, 'Newer coursework');
  } finally { globalThis.fetch = original; store().resetSession(); }
});

test('a pending personal attachment and provider metadata stay with the original workspace owner', async () => {
  const original = globalThis.fetch;
  const task = {
    id: 'f1000000-1111-4000-8000-000000000001',
    title: 'Study notes', description: '', due_at: null, created_at: item.created_at, updated_at: item.updated_at,
    progress: 'todo', priority: 'normal', version: 1, completed_at: null,
    course_id: null, course_name: null, course_code: null, attachments: [],
  };
  const topic = { id: 'f2000000-1111-4000-8000-000000000001', courseId: course.id, externalTopicId: 'week-1', name: 'Week 1' };
  const freshness = [{ provider: 'google_classroom', accountId: 'f3000000-1111-4000-8000-000000000001', syncState: 'partial' }];
  const material = { ...item, type: 'resource' };
  let finishUpload;
  try {
    store().startSession('A');
    globalThis.fetch = async () => response(data({ tasks: [task], providerItems: [material], topics: [topic], freshness }));
    await store().loadTasks();
    assert.equal(store().classroomMaterials[0].id, material.id);
    assert.equal(store().topics[0].externalId, 'week-1');
    assert.equal(store().freshness[0].syncState, 'partial');
    globalThis.fetch = (url, request) => {
      assert.equal(url, `/api/personal-tasks/${task.id}/attachments`);
      assert.equal(request.headers['X-Kyu-Student'], 'A');
      return new Promise(resolve => { finishUpload = resolve; });
    };
    const pending = store().uploadTaskAttachment(task.id, new File(['notes'], 'notes.txt', { type: 'text/plain' }), 'upload-1');
    assert.equal(store().pendingIds[0], task.id);
    store().startSession('B');
    for (const key of ['items', 'classroomMaterials', 'topics', 'freshness', 'pendingIds']) {
      assert.deepEqual(store()[key], []);
    }
    finishUpload(response({ ...task, version: 2, attachments: [{
      id: 'f4000000-1111-4000-8000-000000000001', item_id: task.id,
      file_name: 'notes.txt', mime_type: 'text/plain', size_bytes: 5, created_at: item.created_at,
    }] }));
    assert.equal(await pending, null);
    assert.equal(store().ownerId, 'B');
    assert.deepEqual(store().items, []);
    assert.equal(store().taskError, null);
  } finally {
    globalThis.fetch = original;
    store().resetSession();
  }
});

test('Classroom topics, activities, announcements, resources, freshness, and receipt fields project backward-compatibly', () => {
  const topicId = 'a5000000-1111-4000-8000-000000000001';
  const workActivityId = 'a4000000-1111-4000-8000-000000000002';
  const matId = 'a4000000-1111-4000-8000-000000000003';
  const annId = 'a4000000-1111-4000-8000-000000000004';
  const accId = 'a2000000-1111-4000-8000-000000000001';
  const snap = taskSnapshot({
    tasks: [],
    providerReady: true,
    courses: [{
      ...course,
      code: null,
      section: 'BSIT 2A',
      course_state: 'ACTIVE',
      classroom_role: 'student',
      lecture_role: 'student',
      resource_families: {
        course_work: { status: 'complete', synced_at: '2026-11-10T02:00:00Z', error_code: null },
        materials: { status: 'missing_scope', error_code: 'MISSING_SCOPE' },
      },
      topics: [{ id: topicId, course_id: course.id, external_topic_id: 'top_1', name: 'Week 1', stale: false }],
    }],
    providerItems: [
      {
        ...item,
        id: workActivityId,
        type: 'activity',
        subtype: 'SHORT_ANSWER_QUESTION',
        topic_id: topicId,
        topic_name: 'Week 1',
        max_points: 10,
        attachments: [{ kind: 'youtube', externalId: 'yt1', title: 'Intro Video', url: 'https://www.youtube.com/watch?v=yt1' }],
        provider_metadata: { workType: 'SHORT_ANSWER_QUESTION', submission: null },
      },
      {
        ...item,
        id: matId,
        type: 'resource',
        title: 'Syllabus PDF',
        due_at: null,
        attachments: [{ kind: 'drive_file', externalId: 'drv1', title: 'Syllabus.pdf', url: 'https://drive.google.com/file/d/drv1/view' }],
        provider_metadata: {},
      },
      {
        ...item,
        id: annId,
        type: 'announcement',
        title: '',
        description: 'Class starts at 9:00 AM Manila time.\nBring your laptops.',
        due_at: null,
        provider_metadata: { authorName: 'Prof. Santos' },
      },
    ],
    submissionReceipts: [{
      item_id: workActivityId,
      google_state: 'RETURNED',
      last_verified_at: '2026-11-10T04:00:00Z',
      provider_submission_id: 'sub_1',
      submitted_at: '2026-11-10T01:30:00Z',
      late: false,
      assigned_grade: 9.5,
      draft_grade: 9,
      alternate_link: 'https://classroom.google.com/c/abc/a/def/submissions/sub_1',
    }],
    freshness: [{
      provider: 'google_classroom',
      accountId: accId,
      syncState: 'partial',
      lastSyncAt: '2026-11-10T02:00:00Z',
      lastAttemptAt: '2026-11-10T02:00:00Z',
      lastError: 'PARTIAL',
      grantedScopes: ['openid', 'https://www.googleapis.com/auth/classroom.courses.readonly'],
    }],
  });

  assert.equal(snap.courses[0].code, 'Database Systems');
  assert.equal(snap.courses[0].section, 'BSIT 2A');
  assert.equal(snap.courses[0].classroomRole, 'student');
  assert.equal(snap.courses[0].lectureRole, 'student');
  assert.equal(snap.courses[0].resourceFamilies.materials.status, 'missing_scope');
  assert.equal(snap.courses[0].topics[0].name, 'Week 1');

  assert.equal(snap.tasks.length, 1);
  assert.equal(snap.tasks[0].type, 'activity');
  assert.equal(snap.tasks[0].workType, 'SHORT_ANSWER_QUESTION');
  assert.equal(snap.tasks[0].topicName, 'Week 1');
  assert.equal(snap.tasks[0].maxPoints, 10);
  assert.equal(snap.tasks[0].attachments[0].kind, 'youtube');
  assert.equal(snap.tasks[0].providerCompletion, 'done');
  assert.equal(snap.tasks[0].submittedAt.toISOString(), '2026-11-10T01:30:00.000Z');
  assert.equal(snap.tasks[0].submissionReceipt.assignedGrade, 9.5);

  assert.equal(snap.materials.length, 0, 'store.materials stays reserved for simulated_lms');
  assert.equal(snap.classroomMaterials.length, 1);
  assert.equal(snap.classroomMaterials[0].attachments[0].externalId, 'drv1');

  assert.equal(snap.events.length, 1);
  assert.equal(snap.events[0].title, 'Class starts at 9:00 AM Manila time.');
  assert.equal(snap.events[0].author, 'Prof. Santos');
  assert.equal(snap.freshness[0].syncState, 'partial');
});
