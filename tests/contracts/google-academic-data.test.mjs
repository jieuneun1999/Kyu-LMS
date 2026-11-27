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

test('live store only shows saved items, retains confirmed data on failure and persists imported progress', async () => {
  const original = globalThis.fetch;
  try {
    store().startSession('A'); assert.deepEqual(store().items, []); assert.deepEqual(store().courses, []); assert.deepEqual(store().events, []);
    globalThis.fetch = async url => { assert.equal(url, '/api/academic-data'); return response(data()); };
    await store().loadTasks(); assert.equal(store().items.length, 1); assert.equal(store().items.some(i => i.isDemo), false);
    assert.deepEqual(store().events, []);
    globalThis.fetch = async () => { throw new Error('offline'); }; await store().loadTasks(); assert.equal(store().items[0].id, item.id); assert.equal(store().items.some(i => i.isDemo), false);
    let finish; const pending = new Promise(resolve => { finish = resolve; }); let writes = 0;
    globalThis.fetch = async (url, options) => {
      assert.equal(options.headers['X-Kyu-Student'], 'A');
      if (options.method === 'POST') { writes++; assert.equal(url, '/api/academic-items/' + item.id + '/progress'); assert.deepEqual(JSON.parse(options.body), { progress: 'done', expectedVersion: 1 }); return pending; }
      return response(data({ providerItems: [{ ...item, progress: 'done', version: 2, completed_at: '2026-11-10T03:00:00Z' }] }));
    };
    const write = store().updatePersonalProgress(item.id, 'done'); assert.equal(store().items[0].personalProgress, 'todo'); assert.equal(await store().updatePersonalProgress(item.id, 'done'), false);
    finish(response({ id: item.id, progress: 'done', version: 2 })); assert.equal(await write, true); assert.equal(writes, 1); assert.equal(store().items[0].personalProgress, 'done');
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
