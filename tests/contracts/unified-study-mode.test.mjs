import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveStudyMode } from '../../src/features/personal-tasks/study-chat.ts';

test('one conversation routes deadlines, explanations and practice without guessing on every turn', () => {
  assert.equal(resolveStudyMode('What’s due in the next seven days?', 'auto', 'practice'), 'plan');
  assert.equal(resolveStudyMode('Which deadlines are overdue?', 'auto', 'learn'), 'plan');
  assert.equal(resolveStudyMode('What’s overdue?', 'auto', 'practice'), 'plan');
  assert.equal(resolveStudyMode('Give me a practice question on this course.', 'auto', 'learn'), 'practice');
  assert.equal(resolveStudyMode('Quiz me on that.', 'auto', 'learn'), 'practice');
  assert.equal(resolveStudyMode('I would change the private field directly.', 'auto', 'practice'), 'practice');
  assert.equal(resolveStudyMode('Explain why encapsulation matters.', 'auto', 'practice'), 'learn');
  assert.equal(resolveStudyMode('Explain why encapsulation matters.', 'practice'), 'practice');
  assert.equal(resolveStudyMode('What is the purpose of the constructor?', 'auto'), 'learn');
  assert.equal(resolveStudyMode('When is my next assignment due?', 'auto', 'practice'), 'plan');
  assert.equal(resolveStudyMode('List three tasks a constructor can perform.', 'auto'), 'learn');
  assert.equal(resolveStudyMode('Can you explain inheritance?', 'auto', 'practice'), 'learn');
  assert.equal(resolveStudyMode('Explain how an overdue fee is calculated in the example.', 'auto'), 'learn');
});
