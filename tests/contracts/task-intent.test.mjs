import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTaskIntent } from '../../src/features/personal-tasks/task-intent.ts';

// Saturday 29 November 2026, 10:00 in Manila.
const now = new Date('2026-11-29T02:00:00Z');

test('task requests become drafts with the date phrase moved into the due date', () => {
  assert.deepEqual(parseTaskIntent('Add a task to review chapter 3 tomorrow', now), { title: 'Review chapter 3', dueDate: '2026-11-30' });
  assert.deepEqual(parseTaskIntent('remind me to submit the lab report by Friday', now), { title: 'Submit the lab report', dueDate: '2026-12-04' });
  assert.deepEqual(parseTaskIntent('create a reminder: print the reviewer', now), { title: 'Print the reviewer', dueDate: null });
  assert.deepEqual(parseTaskIntent('Can you add a to-do to email my groupmates on Dec 3', now), { title: 'Email my groupmates', dueDate: '2026-12-03' });
  assert.deepEqual(parseTaskIntent('new task finish essay in 3 days', now), { title: 'Finish essay', dueDate: '2026-12-02' });
  assert.deepEqual(parseTaskIntent('add task pay org fee today', now), { title: 'Pay org fee', dueDate: '2026-11-29' });
  assert.deepEqual(parseTaskIntent('add a task to study for the quiz on 2026-12-10', now), { title: 'Study for the quiz', dueDate: '2026-12-10' });
});

test('weekday and month dates resolve forward from today in Manila', () => {
  assert.equal(parseTaskIntent('remind me to call home on Saturday', now).dueDate, '2026-12-05');
  assert.equal(parseTaskIntent('remind me to call home next Monday', now).dueDate, '2026-12-07');
  assert.equal(parseTaskIntent('remind me to renew my ID on January 5', now).dueDate, '2027-01-05');
  assert.equal(parseTaskIntent('remind me to renew my ID on February 30', now).dueDate, null);
});

test('looser phrasings still become a card, with an empty title when none is given', () => {
  assert.deepEqual(parseTaskIntent('can you add a sample personal task on my work', now), { title: '', dueDate: null });
  assert.deepEqual(parseTaskIntent('add a task', now), { title: '', dueDate: null });
  assert.deepEqual(parseTaskIntent('please add finish the essay to my tasks by Friday', now), { title: 'Finish the essay', dueDate: '2026-12-04' });
  assert.deepEqual(parseTaskIntent('Could you put buy bond paper on my to-do list tomorrow', now), { title: 'Buy bond paper', dueDate: '2026-11-30' });
  assert.deepEqual(parseTaskIntent('make a personal task called Group meeting on Monday', now), { title: 'Group meeting', dueDate: '2026-11-30' });
});

test('study questions are left for the assistant', () => {
  for (const question of ['What is due tomorrow?', 'How do I add a task?', 'Explain recursion', 'Create a study plan for my exams', 'Data structures, just a test personal task', 'What tasks do I have?']) {
    assert.equal(parseTaskIntent(question, now), null, question);
  }
});
