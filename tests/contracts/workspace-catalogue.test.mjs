import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classroomStudySource, isHiddenCourse, isHiddenProviderItem, visibleCatalogue } from '../../src/server/workspace-catalogue.ts';

const owner = '10000000-0000-4000-8000-000000000001';
const other = '10000000-0000-4000-8000-000000000002';
const retired = '20000000-0000-4000-8000-000000000001';
const kept = '20000000-0000-4000-8000-000000000002';
const snapshot = {
  courses: [{ id: retired }, { id: kept, stale: true }],
  providerItems: [{ id: 'item-retired', course_id: retired }, { id: 'item-kept', course_id: kept }],
  tasks: [{ id: 'task-kept', course_id: retired }],
  providerReady: true,
};

test('retirement excludes exactly the configured courses and coursework for one student', t => {
  const prior = process.env.KYU_HIDDEN_COURSES;
  process.env.KYU_HIDDEN_COURSES = JSON.stringify({ [owner]: [retired] });
  t.after(() => {
    if (prior === undefined) delete process.env.KYU_HIDDEN_COURSES;
    else process.env.KYU_HIDDEN_COURSES = prior;
  });

  assert.deepEqual(visibleCatalogue(snapshot, owner), {
    ...snapshot,
    courses: [snapshot.courses[1]],
    providerItems: [snapshot.providerItems[1]],
  });
  assert.strictEqual(visibleCatalogue(snapshot, other), snapshot);
  assert.equal(isHiddenCourse(owner, retired), true);
  assert.equal(isHiddenCourse(owner, kept), false);
  assert.equal(isHiddenCourse(other, retired), false);
  assert.deepEqual(snapshot.courses.map(course => course.id), [retired, kept]);
});

test('an active Classroom replacement hides only its linked CourseBridge copy for its owner', t => {
  const prior = process.env.KYU_CLASSROOM_STUDY_SOURCES;
  process.env.KYU_CLASSROOM_STUDY_SOURCES = JSON.stringify({ [owner]: { [kept]: retired } });
  t.after(() => {
    if (prior === undefined) delete process.env.KYU_CLASSROOM_STUDY_SOURCES;
    else process.env.KYU_CLASSROOM_STUDY_SOURCES = prior;
  });
  const bridge = { id: retired, provider: 'simulated_lms', stale: false };
  const classroom = { id: kept, provider: 'google_classroom', stale: false };
  const catalogue = { ...snapshot, courses: [bridge, classroom] };
  assert.deepEqual(visibleCatalogue(catalogue, owner), {
    ...catalogue,
    courses: [classroom],
    providerItems: [snapshot.providerItems[1]],
  });
  assert.deepEqual(visibleCatalogue(catalogue, other), catalogue);
  const stale = { ...catalogue, courses: [bridge, { ...classroom, stale: true }] };
  assert.deepEqual(visibleCatalogue(stale, owner), stale);
  assert.equal(classroomStudySource(owner, classroom), retired);
  assert.equal(classroomStudySource(other, classroom), null);
  assert.equal(classroomStudySource(owner, { ...classroom, stale: true }), null);
  assert.equal(classroomStudySource(owner, { ...classroom, provider: 'simulated_lms' }), null);
});

test('a retired provider item disappears without hiding its course or another owner’s work', t => {
  const retiredItem = '30000000-0000-4000-8000-000000000001';
  const keptItem = '30000000-0000-4000-8000-000000000002';
  const previous = process.env.KYU_HIDDEN_PROVIDER_ITEMS;
  process.env.KYU_HIDDEN_PROVIDER_ITEMS = JSON.stringify({ [owner]: [retiredItem] });
  t.after(() => {
    if (previous === undefined) delete process.env.KYU_HIDDEN_PROVIDER_ITEMS;
    else process.env.KYU_HIDDEN_PROVIDER_ITEMS = previous;
  });

  const workspace = {
    courses: [{ id: kept, stale: false }],
    providerItems: [
      { id: retiredItem, course_id: kept },
      { id: keptItem, course_id: kept },
    ],
    tasks: [{ id: retiredItem, course_id: kept }],
  };
  assert.deepEqual(visibleCatalogue(workspace, owner), {
    ...workspace,
    providerItems: [workspace.providerItems[1]],
  });
  assert.strictEqual(visibleCatalogue(workspace, other), workspace);
  assert.equal(isHiddenProviderItem(owner, retiredItem), true);
  assert.equal(isHiddenProviderItem(other, retiredItem), false);
});

test('switching CourseBridge students shows one copy per class: the live one, else the latest synced', () => {
  const web = (id) => ({ mode: 'simulation', style: 'teams_style', webUrl: `http://127.0.0.1:3555/student/classes/${id}` });
  const oldCopy = '30000000-0000-4000-8000-000000000001';
  const liveCopy = '30000000-0000-4000-8000-000000000002';
  const otherStale = '30000000-0000-4000-8000-000000000003';
  const sameTitleGoogle = '30000000-0000-4000-8000-000000000004';
  const rejoined = {
    courses: [
      { id: oldCopy, name: 'Acceptance', provider: 'simulated_lms', stale: true, synced_at: '2026-11-28T15:00:00Z', provider_metadata: web('a') },
      { id: liveCopy, name: 'Acceptance', provider: 'simulated_lms', stale: false, synced_at: '2026-11-28T14:00:00Z', provider_metadata: web('a') },
      { id: otherStale, name: 'Networking', provider: 'simulated_lms', stale: true, provider_metadata: web('b') },
      { id: sameTitleGoogle, name: 'Acceptance', provider: 'google_classroom', stale: true, provider_metadata: {} },
    ],
    providerItems: [{ id: 'old-work', course_id: oldCopy }, { id: 'live-work', course_id: liveCopy }],
    tasks: [],
    providerReady: true,
  };
  const visible = visibleCatalogue(rejoined, owner);
  assert.deepEqual(visible.courses.map((c) => c.id), [liveCopy, otherStale, sameTitleGoogle]);
  assert.deepEqual(visible.providerItems.map((i) => i.id), ['live-work']);
});

test('two stale copies of one CourseBridge class keep only the most recently synced', () => {
  const web = { mode: 'simulation', style: 'teams_style', webUrl: 'http://127.0.0.1:3555/student/classes/z' };
  const older = '40000000-0000-4000-8000-000000000001';
  const newer = '40000000-0000-4000-8000-000000000002';
  const visible = visibleCatalogue({
    courses: [
      { id: newer, provider: 'simulated_lms', stale: true, synced_at: '2026-11-28T15:04:00Z', provider_metadata: web },
      { id: older, provider: 'simulated_lms', stale: true, synced_at: '2026-11-28T14:38:00Z', provider_metadata: web },
    ],
    providerItems: [], tasks: [], providerReady: true,
  }, owner);
  assert.deepEqual(visible.courses.map((c) => c.id), [newer]);
});
