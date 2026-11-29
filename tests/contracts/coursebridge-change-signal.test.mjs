import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { verifyCourseBridgeChange } from '../../src/server/integrations/simulated-lms/change-signal.ts';

const secret = 'k'.repeat(40);
const body = JSON.stringify({ classId: '7d3f5a52-1c3a-4c39-9d7b-0b7f1f1d2e11' });
const now = 1_790_000_000_000;
const sign = (key, timestamp, text) => createHmac('sha256', key).update(`${timestamp}.${text}`).digest('hex');

test('a fresh CourseBridge signature over the exact body is accepted', () => {
  assert.equal(verifyCourseBridgeChange(secret, String(now), sign(secret, now, body), body, now), true);
});

test('tampered, stale, wrongly keyed or unsigned changes are rejected', () => {
  assert.equal(verifyCourseBridgeChange(secret, String(now), sign(secret, now, body), body.replace('11"', '12"'), now), false, 'changed body');
  const old = now - 6 * 60_000;
  assert.equal(verifyCourseBridgeChange(secret, String(old), sign(secret, old, body), body, now), false, 'older than five minutes');
  assert.equal(verifyCourseBridgeChange(secret, String(now), sign('x'.repeat(40), now, body), body, now), false, 'other secret');
  assert.equal(verifyCourseBridgeChange(secret, String(now), null, body, now), false, 'no signature');
  assert.equal(verifyCourseBridgeChange('short', String(now), sign('short', now, body), body, now), false, 'weak secret');
});
