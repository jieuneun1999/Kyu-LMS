import assert from 'node:assert/strict';
import test from 'node:test';
import { workKindLabel } from '../../src/features/academic-items/provider-label.ts';

const classroom = (extra) => ({ source: 'google_classroom', type: 'assignment', ...extra });

test('Classroom work shows the coursework kind Classroom reports', () => {
  assert.equal(workKindLabel(classroom({ type: 'activity', workType: 'SHORT_ANSWER_QUESTION' })), 'Short-answer question');
  assert.equal(workKindLabel(classroom({ type: 'activity', workType: 'MULTIPLE_CHOICE_QUESTION' })), 'Multiple-choice question');
  assert.equal(workKindLabel(classroom({ workType: 'ASSIGNMENT' })), 'Assignment');
});

test('A Google Forms attachment marks a quiz assignment', () => {
  const quiz = classroom({ workType: 'ASSIGNMENT', attachments: [{ kind: 'form', title: 'Blank Quiz', url: null }] });
  assert.equal(workKindLabel(quiz), 'Quiz assignment');
  const linked = classroom({ workType: 'ASSIGNMENT', attachments: [{ kind: 'link', title: 'Kyu', url: null }] });
  assert.equal(workKindLabel(linked), 'Assignment');
});

test('Personal and untyped provider work keep their existing labels', () => {
  assert.equal(workKindLabel({ source: 'personal', type: 'personal_task' }), 'Personal task');
  assert.equal(workKindLabel({ source: 'simulated_lms', type: 'assignment' }), 'Assignment');
  assert.equal(workKindLabel({ source: 'simulated_lms', type: 'activity' }), 'Activity');
});
