import assert from 'node:assert/strict';
import test from 'node:test';
import { planning } from '../../src/server/ai/assistant.ts';
import { googleAttachments } from '../../src/server/integrations/google-classroom/material-discovery.ts';
import { courseStudyReply, studyActionHref } from '../../src/features/personal-tasks/study-chat.ts';

test('course teaching replies hide internal source markers and preserve examples', () => {
  assert.equal(courseStudyReply('Use A[1] to read the second element [1].\n\nThen increment the index. [1] [2]'),
    'Use A[1] to read the second element.\n\nThen increment the index.');
  assert.equal(courseStudyReply('The rule is clear.[1]'), 'The rule is clear.');
});

test('mobile PDF citations open the fit-width reader on the cited page', () => {
  const citation = '/api/ai/citations/00000000-0000-4000-8000-000000000001#page=3';
  const assignment = '/work/00000000-0000-4000-8000-000000000002';
  assert.equal(studyActionHref(citation, true), '/sources/00000000-0000-4000-8000-000000000001?page=3');
  assert.equal(studyActionHref(citation, false), citation);
  assert.equal(studyActionHref(assignment, true), assignment);
});

test('Plan uses Manila deadlines and excludes stale and completed work', () => {
  const item = (id, day, fields = {}) => ({ id, title: id, courseId: 'net', courseName: 'Networking',
    dueAt: day && new Date(day), stale: false, personalProgress: 'todo', source: 'personal', ...fields });
  const result = planning({ tasks: [
    item('overdue', '2026-11-13T15:59:00Z'),
    item('due today', '2026-11-14T15:59:00Z'),
    item('last day', '2026-11-20T15:59:00Z'),
    item('too far', '2026-11-20T16:00:00Z'),
    item('personal done', '2026-11-14T00:00:00Z', { personalProgress: 'done' }),
    item('Google checklist done, not submitted', '2026-11-14T00:00:00Z', { source: 'google_classroom', personalProgress: 'done' }),
    item('submitted in Google', '2026-11-14T00:00:00Z', { officialStatus: 'submitted' }),
    item('submitted in simulation', '2026-11-14T00:00:00Z', { simulated: { state: 'turned_in' } }),
    item('stale', '2026-11-14T00:00:00Z', { stale: true }),
    item('other course', '2026-11-14T00:00:00Z', { courseId: 'oop' }),
    item('no due date', null),
  ] }, 'net', new Date('2026-11-13T16:01:00Z'));
  assert.deepEqual(result.counts, { due: 4, overdue: 1, undated: 1 });
  assert.deepEqual(result.actions.map(action => action.label), ['overdue', 'Google checklist done, not submitted', 'due today', 'last day', 'no due date']);
});

test('Google material discovery honors publication, course identity, and link origin', () => {
  const value = { courseId: '123', id: 'work', state: 'PUBLISHED', alternateLink: 'https://classroom.google.com/c/123',
    materials: [
      { driveFile: { driveFile: { id: 'file', title: 'Guide', alternateLink: 'https://drive.google.com/file/d/file/view' } } },
      { driveFile: { driveFile: { id: 'other', alternateLink: 'https://drive.google.com.example.test/file' } } },
      { link: { url: 'https://example.test/private' } },
    ] };
  assert.deepEqual(googleAttachments(value, '123', 'assignment'), [
    { key: 'assignment:work:file', courseId: '123', title: 'Guide', url: 'https://drive.google.com/file/d/file/view', state: 'permission_required' },
    { key: 'assignment:work:other', courseId: '123', title: 'Google Drive file', url: null, state: 'permission_required' },
    { key: 'assignment:work:2', courseId: '123', title: 'Classroom attachment', url: 'https://classroom.google.com/c/123', state: 'unsupported' },
  ]);
  assert.deepEqual(googleAttachments(value, '456', 'assignment'), []);
  assert.deepEqual(googleAttachments({ ...value, state: 'DRAFT' }, '123', 'assignment'), []);
});
