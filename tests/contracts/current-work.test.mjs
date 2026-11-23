import test from 'node:test';
import assert from 'node:assert/strict';
import { currentWorkItems } from '../../src/features/academic-items/current-work.ts';

test('current work excludes an assignment missing from a successful sync and keeps connection-outage records', () => {
  const courses = [{ id: 'current', stale: false }, { id: 'offline', stale: true }];
  const items = [
    { id: 'archived', source: 'simulated_lms', courseId: 'current', stale: true, personalProgress: 'todo' },
    { id: 'submitted', source: 'google_classroom', courseId: 'current', personalProgress: 'todo', officialStatus: 'submitted' },
    { id: 'confirmed', source: 'simulated_lms', courseId: 'current', personalProgress: 'todo', simulated: { state: 'turned_in' } },
    { id: 'offline', source: 'simulated_lms', courseId: 'offline', stale: true, personalProgress: 'todo' },
    { id: 'personal', source: 'personal', courseId: 'offline', personalProgress: 'done' },
  ];
  const visible = currentWorkItems(items, courses);
  assert.deepEqual(visible, items.slice(1));
  assert.equal(visible.filter(item => item.personalProgress === 'todo').length, 3);
  assert.equal(items[0].id, 'archived', 'saved assignment remains available to its detail route');
});
