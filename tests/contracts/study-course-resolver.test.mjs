import test from 'node:test';
import assert from 'node:assert/strict';
import { chooseStudyCourse, courseAliases, courseNamedIn } from '../../src/server/ai/course-resolver.ts';

const oop = { id: 'c1', name: 'Object-Oriented Programming', code: 'OOP' };
const dm = { id: 'c2', name: 'Discrete Mathematics', code: null };
const tech = { id: 'c3', name: 'Technopreneurship', code: 'TECH' };
const net = { id: 'c4', name: 'Networking Fundamentals', code: 'NET101' };
const all = [oop, dm, tech, net];

test('aliases include the code, the full name and initials of multi-word names', () => {
  assert.deepEqual(courseAliases(oop).sort(), ['object-oriented programming', 'oop'].sort());
  assert.ok(courseAliases(dm).includes('dm'));
  assert.ok(!courseAliases(tech).includes('t'), 'single-word names get no one-letter initial');
});

test('a question naming exactly one class picks it; none or two picks nothing', () => {
  assert.equal(courseNamedIn('Explain encapsulation in OOP', all), 'c1');
  assert.equal(courseNamedIn('quiz me on discrete mathematics', all), 'c2');
  assert.equal(courseNamedIn('What is a DM proposition?', all), 'c2');
  assert.equal(courseNamedIn('What is a subnet mask? (NET101)', all), 'c4');
  assert.equal(courseNamedIn('Explain encapsulation', all), null);
  assert.equal(courseNamedIn('Compare OOP and technopreneurship', all), null);
  assert.equal(courseNamedIn('loop over the array', all), null, 'aliases match whole words only');
});

test('choice order: named, then the conversation course, then the only indexed course, else ask', async () => {
  const indexed = (ids) => async (id) => ids.includes(id);
  assert.deepEqual(await chooseStudyCourse('OOP inheritance?', all, 'c2', indexed([])), { kind: 'course', courseId: 'c1', reason: 'named' });
  assert.deepEqual(await chooseStudyCourse('and the next part?', all, 'c2', indexed([])), { kind: 'course', courseId: 'c2', reason: 'continued' });
  assert.deepEqual(await chooseStudyCourse('give me a practice question', all, null, indexed(['c3'])), { kind: 'course', courseId: 'c3', reason: 'only_indexed' });
  const ask = await chooseStudyCourse('give me a practice question', all, null, indexed(['c1', 'c2']));
  assert.equal(ask.kind, 'clarify');
  assert.deepEqual(ask.courses.map((c) => c.id), ['c1', 'c2'], 'only classes with materials are offered');
  const unknownLast = await chooseStudyCourse('next?', all, 'gone', indexed(['c1']));
  assert.deepEqual(unknownLast, { kind: 'course', courseId: 'c1', reason: 'only_indexed' }, 'a stale conversation course is ignored');
});

test('partial and misspelled course names still pick one course, and never guess between two', () => {
  const dsa = { id: 'c5', name: 'Data Structures and Algorithms', code: 'ABC123' };
  const db = { id: 'c6', name: 'Database Systems', code: null };
  const list = [...all, dsa, db];
  assert.equal(courseNamedIn('Data structures, just a test', list), 'c5');
  assert.equal(courseNamedIn('Data structuers and Algorithms', list), 'c5');
  assert.equal(courseNamedIn('explain object oriented progamming', list), 'c1');
  assert.equal(courseNamedIn('technopreneurshp quiz please', list), 'c3');
  assert.equal(courseNamedIn('explain systems', list), null);
  assert.equal(courseNamedIn('what is a data type', list), null);
});
