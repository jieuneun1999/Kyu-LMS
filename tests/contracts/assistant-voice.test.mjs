import assert from 'node:assert/strict';
import test from 'node:test';
import { quickReply, planFocus, withMeow } from '../../src/features/personal-tasks/assistant-voice.ts';
import { resolveStudyMode } from '../../src/features/personal-tasks/study-chat.ts';
import { planning } from '../../src/server/ai/assistant.ts';

const now = new Date('2026-11-29T08:00:00Z');
const item = (id, due, fields = {}) => ({ id, title: id, courseId: 'oop', courseName: 'OOP', source: 'google_classroom',
  dueAt: due ? new Date(due) : undefined, stale: false, ...fields });

test('a task left open since July is mentioned once as older, not listed as this week’s overdue work', () => {
  const tasks = [
    item('Data structures test', '2026-07-12T15:59:59Z', { source: 'personal', courseId: 'personal', courseName: 'Personal Planning', personalProgress: 'todo' }),
    item('Lab 4', '2026-11-30T15:59:00Z'),
  ];
  const week = planning({ tasks }, null, now, 'week');
  assert.match(week.content, /Lab 4/);
  assert.doesNotMatch(week.content, /^• .*Data structures test/m);
  assert.match(week.content, /older.*July/i);
  assert.match(week.content, /Data structures test/);

  const overdue = planning({ tasks }, null, now, 'overdue');
  assert.match(overdue.content, /Data structures test/);
  assert.match(overdue.content, /mark it done/i);
  assert.doesNotMatch(overdue.content, /Lab 4/);
});

test('plan replies sound like a person and answer the asked window', () => {
  assert.match(planning({ tasks: [] }, null, now, 'week').content, /all clear/i);
  assert.match(planning({ tasks: [] }, null, now, 'overdue').content, /nothing.*overdue/i);
  const tasks = [item('Quiz 2', '2026-11-29T15:00:00Z'), item('Essay', '2026-12-03T15:00:00Z')];
  const today = planning({ tasks }, null, now, 'today');
  assert.match(today.content, /Quiz 2/);
  assert.doesNotMatch(today.content, /Essay/);
  const tomorrow = planning({ tasks }, null, now, 'tomorrow');
  assert.match(tomorrow.content, /nothing due tomorrow/i);
  assert.match(tomorrow.content, /Quiz 2|Essay/);
});

test('the question picks the plan window', () => {
  assert.equal(planFocus('What’s overdue?'), 'overdue');
  assert.equal(planFocus('am i behind on anything'), 'overdue');
  assert.equal(planFocus('anything due today?'), 'today');
  assert.equal(planFocus('what about tomorrow'), 'tomorrow');
  assert.equal(planFocus('What’s due in the next seven days?'), 'week');
});

test('natural deadline questions and plan follow-ups route to the planner', () => {
  for (const question of ['do i have anything overdue?', 'am I behind?', 'what should I work on?', 'any homework due tomorrow?',
    'what’s on my plate this week', 'show me my deadlines', 'is anything late']) {
    assert.equal(resolveStudyMode(question, 'auto'), 'plan', question);
  }
  assert.equal(resolveStudyMode('what about tomorrow?', 'auto', 'plan'), 'plan');
  assert.equal(resolveStudyMode('and the overdue ones', 'auto', 'plan'), 'plan');
  assert.equal(resolveStudyMode('Explain inheritance', 'auto', 'plan'), 'learn');
  assert.equal(resolveStudyMode('Explain how an overdue fee is calculated in the example.', 'auto'), 'learn');
});

test('small talk gets a friendly local answer and course questions do not', () => {
  assert.match(quickReply('hi')?.content ?? '', /What do you need today/);
  assert.match(quickReply('Hello Kyu!')?.content ?? '', /What do you need today/);
  assert.match(quickReply('thank you so much')?.content ?? '', /Anytime|welcome/i);
  assert.match(quickReply('what can you do?')?.content ?? '', /due/);
  assert.equal(quickReply('What is polymorphism?'), null);
  assert.equal(quickReply('hi, can you explain recursion in OOP?'), null);
  assert.equal(quickReply('What’s overdue?'), null);
});

test('guardrails redirect cheating and off-scope requests without a model call', () => {
  assert.match(quickReply('can you do my homework for me')?.content ?? '', /can’t/);
  assert.match(quickReply('answer the quiz for me')?.content ?? '', /can’t/);
  assert.match(quickReply('change my grade to 100')?.content ?? '', /can’t/);
  assert.match(quickReply('what’s the weather in Manila')?.content ?? '', /outside/);
  assert.equal(quickReply('what is the weather layer in the networking model?'), null);
});

test('meow appears on some replies, never twice, and is stable per reply', () => {
  const ids = Array.from({ length: 60 }, (_, i) => `reply-${i}`);
  const meowed = ids.filter(id => withMeow('Here you go.', id) !== 'Here you go.');
  assert.ok(meowed.length > 8 && meowed.length < 35, `${meowed.length} of 60`);
  for (const id of ids) assert.equal(withMeow('Here you go.', id), withMeow('Here you go.', id));
  const once = withMeow('Here you go.', meowed[0]);
  assert.equal(withMeow(once, meowed[0]), once);
  assert.match(once, /meow/i);
});
