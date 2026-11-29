import test from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { classroomPushConfig, pushedCourseId, verifyPushToken, withPushScope } from '../../src/server/integrations/google-classroom/push.ts';

const env = {
  KYU_CLASSROOM_PUSH_TOPIC: 'projects/kyu-dev-123/topics/kyu-classroom',
  KYU_PUBSUB_PUSH_AUDIENCE: 'https://kyu.example.org/api/connections/google/changed',
  KYU_PUBSUB_PUSH_SERVICE_ACCOUNT: 'kyu-push@kyu-dev-123.iam.gserviceaccount.com',
};
const config = classroomPushConfig(env);
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
const keyFor = async kid => (kid === 'k1' ? jwk : null);
const now = 1_790_000_000_000;
const seg = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function token(claims, kid = 'k1', key = privateKey) {
  const head = seg({ alg: 'RS256', kid, typ: 'JWT' });
  const body = seg({ iss: 'https://accounts.google.com', aud: env.KYU_PUBSUB_PUSH_AUDIENCE, email: env.KYU_PUBSUB_PUSH_SERVICE_ACCOUNT,
    email_verified: true, iat: now / 1000 - 10, exp: now / 1000 + 3600, ...claims });
  return `Bearer ${head}.${body}.${createSign('RSA-SHA256').update(`${head}.${body}`).sign(key).toString('base64url')}`;
}

test('push stays off until the topic, audience and push service account are all configured', () => {
  assert.equal(classroomPushConfig({}), null);
  assert.equal(classroomPushConfig({ ...env, KYU_PUBSUB_PUSH_AUDIENCE: 'http://insecure' }), null);
  assert.deepEqual(withPushScope(['openid'], {}), ['openid']);
  assert.deepEqual(withPushScope(['openid'], env), ['openid', 'https://www.googleapis.com/auth/classroom.push-notifications']);
});

test('only a Google-signed token for our audience from our push account is accepted', async () => {
  assert.equal(await verifyPushToken(token({}), config, keyFor, now), true);
  assert.equal(await verifyPushToken(token({ aud: 'https://other.example.org' }), config, keyFor, now), false, 'audience');
  assert.equal(await verifyPushToken(token({ email: 'someone@evil.iam.gserviceaccount.com' }), config, keyFor, now), false, 'sender');
  assert.equal(await verifyPushToken(token({ exp: now / 1000 - 120 }), config, keyFor, now), false, 'expired');
  assert.equal(await verifyPushToken(token({ iss: 'https://evil.example' }), config, keyFor, now), false, 'issuer');
  assert.equal(await verifyPushToken(token({}, 'k2'), config, keyFor, now), false, 'unknown key');
  const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
  assert.equal(await verifyPushToken(token({}, 'k1', other), config, keyFor, now), false, 'forged signature');
  assert.equal(await verifyPushToken(null, config, keyFor, now), false, 'missing');
});

test('the Classroom course ID is read from the Pub/Sub message', () => {
  const data = Buffer.from(JSON.stringify({ collection: 'courses.courseWork', eventType: 'MODIFIED', resourceId: { courseId: '893820325898', id: '1' } })).toString('base64');
  assert.equal(pushedCourseId({ message: { data, messageId: '1' }, subscription: 's' }), '893820325898');
  const bad = Buffer.from(JSON.stringify({ resourceId: { courseId: '../x' } })).toString('base64');
  assert.equal(pushedCourseId({ message: { data: bad } }), null);
  assert.equal(pushedCourseId({}), null);
});
