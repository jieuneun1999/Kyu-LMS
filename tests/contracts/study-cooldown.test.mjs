import assert from 'node:assert/strict';
import test from 'node:test';
import { createStudyCooldown } from '../../src/server/ai/study-cooldown.ts';

const isCooldown = { code: 'STUDY_COOLDOWN', status: 429 };

test('study requests use one slot per account and wait five seconds after completion', async () => {
  let now = 1000;
  const run = createStudyCooldown(() => now);
  const pending = Promise.withResolvers();
  const first = run('student-a', () => pending.promise);
  const unexpected = () => assert.fail('a blocked request must not call its provider');

  now += 10_000;
  await assert.rejects(run('student-a', unexpected), isCooldown);
  assert.equal(await run('student-b', async () => 'other answer'), 'other answer');

  pending.resolve('first answer');
  assert.equal(await first, 'first answer');
  now += 4999;
  await assert.rejects(run('student-a', unexpected), isCooldown);
  now += 1;
  assert.equal(await run('student-a', async () => 'next answer'), 'next answer');
});

test('a provider failure ends the in-flight request and still applies the cooldown', async () => {
  let now = 1000;
  const run = createStudyCooldown(() => now);
  const providerError = new Error('provider unavailable');

  await assert.rejects(run('student-a', async () => { throw providerError; }), providerError);
  await assert.rejects(run('student-a', () => assert.fail('retry must wait')), isCooldown);
  now += 5000;
  assert.equal(await run('student-a', async () => 'recovered'), 'recovered');
});
