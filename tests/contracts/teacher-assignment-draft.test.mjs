import assert from 'node:assert/strict';
import test from 'node:test';
import { AssignmentDraftError, classroomDue, parseTeacherAssignmentDraft } from '../../src/features/teaching/assignment-draft.ts';

const courseId = '10e548f1-faf1-45eb-bf3d-a9ae81395d9c';
const now = Date.parse('2026-11-28T05:00:00Z');
const parse = (value) => parseTeacherAssignmentDraft(value, now);

test('A teacher draft keeps trimmed text and optional due date and points', () => {
  assert.deepEqual(parse({ courseId, title: '  Essay 1 ', description: ' Read chapter 2. ', dueAt: '2026-12-01T15:59:00.000Z', maxPoints: '50' }),
    { courseId, title: 'Essay 1', description: 'Read chapter 2.', dueAt: '2026-12-01T15:59:00.000Z', maxPoints: 50 });
  assert.deepEqual(parse({ courseId, title: 'Reflection', description: '', dueAt: '', maxPoints: '' }),
    { courseId, title: 'Reflection', description: '', dueAt: null, maxPoints: null });
});

test('A teacher draft rejects what Classroom would refuse or misplace', () => {
  for (const bad of [
    null,
    { courseId: 'not-a-uuid', title: 'A' },
    { courseId, title: '   ' },
    { courseId, title: 'x'.repeat(301) },
    { courseId, title: 'A', dueAt: 'tomorrow' },
    { courseId, title: 'A', dueAt: '2026-11-27T00:00:00Z' },
    { courseId, title: 'A', maxPoints: 2.5 },
    { courseId, title: 'A', maxPoints: 1001 },
    { courseId, title: 'A', maxPoints: -1 },
  ]) assert.throws(() => parse(bad), AssignmentDraftError, JSON.stringify(bad));
});

test('Classroom due parts are UTC, so a Manila 11:59 PM deadline lands on the same instant', () => {
  assert.deepEqual(classroomDue('2026-12-01T15:59:00.000Z'), {
    dueDate: { year: 2026, month: 12, day: 1 }, dueTime: { hours: 15, minutes: 59 },
  });
  assert.deepEqual(classroomDue(null), {});
});
