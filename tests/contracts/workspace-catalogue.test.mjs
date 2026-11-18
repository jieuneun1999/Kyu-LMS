import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isHiddenCourse, visibleCatalogue } from '../../src/server/workspace-catalogue.ts';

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
