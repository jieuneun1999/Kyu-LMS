import test from 'node:test';
import assert from 'node:assert/strict';
import { classroomSubmissionPage, returnedWithoutGrade } from '../../src/features/teaching/grades-client.ts';

const activity = { itemId: 'i0000000-0000-4000-8000-000000000001', courseId: 'c0000000-0000-4000-8000-000000000001', courseName: 'Rizal', courseCode: 'RIZAL', activityTitle: 'Reflection' };
const sub = (over) => ({ id: 's1', studentId: 'u1', state: 'TURNED_IN', updatedAt: '2026-11-29T01:00:00.000Z', submittedAt: '2026-11-29T00:59:00.000Z',
  late: false, attachments: [], associated: true, draftGrade: null, assignedGrade: null, studentName: 'Brian Reyes', ...over });

test('live Classroom rows map to Submitted, Graded (zero included) and Not submitted; drafts never show', () => {
  const page = classroomSubmissionPage({ maxPoints: 100, canGrade: true, classroomUrl: 'https://classroom.google.com/c/x/a/y',
    nextPageToken: 'next', submissions: [
      sub({}),
      sub({ id: 's2', state: 'RETURNED', assignedGrade: 0, draftGrade: 0 }),
      sub({ id: 's3', state: 'RETURNED', assignedGrade: null, draftGrade: 80 }),
      sub({ id: 's4', state: 'CREATED', submittedAt: null, studentName: null }),
      { junk: true },
    ] }, activity);
  assert.deepEqual(page.rows.map((r) => [r.id, r.status, r.assignedGrade]), [
    ['s1', 'submitted', null], ['s2', 'graded', 0], ['s3', 'submitted', null], ['s4', 'not_submitted', null]]);
  assert.equal(returnedWithoutGrade(page.rows[2]), true, 'returned with only a draft is labelled, not graded');
  assert.equal(page.rows[3].studentName, 'Name not shared by Classroom', 'a missing roster name is never invented');
  assert.equal(page.rows[0].submittedAt.toISOString(), '2026-11-29T00:59:00.000Z');
  assert.equal(page.nextPageToken, 'next');
  assert.equal(page.rows[0].maxPoints, 100);
});

test('only turned-in work with a grading grant and an update stamp is offered Send grade', () => {
  const rows = classroomSubmissionPage({ maxPoints: 10, canGrade: true, classroomUrl: null, submissions: [
    sub({}), sub({ id: 's2', state: 'RETURNED', assignedGrade: 9 }), sub({ id: 's3', updatedAt: null }),
  ] }, activity).rows;
  assert.deepEqual(rows[0].grading, { studentId: 'u1', expectedUpdatedAt: '2026-11-29T01:00:00.000Z' });
  assert.equal(rows[1].grading, undefined);
  assert.equal(rows[2].grading, undefined);
  const noGrant = classroomSubmissionPage({ maxPoints: 10, canGrade: false, submissions: [sub({})] }, activity).rows;
  assert.equal(noGrant[0].grading, undefined, 'without the write grant the drawer stays read-only');
});

test('review links are limited to classroom.google.com and malformed lists are rejected', () => {
  const page = classroomSubmissionPage({ submissions: [sub({})], classroomUrl: 'https://evil.example/' }, activity);
  assert.equal(page.classroomUrl, null);
  assert.equal(page.rows[0].reviewUrl, undefined);
  assert.throws(() => classroomSubmissionPage({ submissions: 'x' }, activity));
});
