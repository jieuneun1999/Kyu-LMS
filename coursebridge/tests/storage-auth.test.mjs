import assert from 'node:assert/strict';
import test from 'node:test';
import { createStorageSession } from '../src/server/storage-auth.ts';

const id = '11111111-1111-4111-8111-111111111111';
const config = { origin: 'https://fixture.supabase.co', publishableKey: 'sb_publishable_fixture',
  email: 'storage@coursebridge.test', password: 'synthetic-storage-password', userId: id };
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');
const token = (exp, extra = {}) => `${encode({alg:'HS256'})}.${encode({sub:id,role:'authenticated',exp,app_metadata:{coursebridge_storage:true},...extra})}.fixture`;

test('private storage reuses a scoped service identity and never uses a service-role key', async () => {
  let calls = 0, now = 1_000_000;
  const session = createStorageSession(config, async (url, options) => {
    calls++;
    assert.equal(url.toString(), config.origin + '/auth/v1/token?grant_type=password');
    assert.equal(options.headers.apikey, config.publishableKey);
    assert.equal(options.redirect, 'error');
    assert.deepEqual(JSON.parse(options.body), { email:config.email, password:config.password });
    return Response.json({access_token:token(now / 1000 + 3600),expires_in:3600,
      user:{id,app_metadata:{coursebridge_storage:true}}});
  }, () => now);
  const [a,b] = await Promise.all([session.token(),session.token()]);
  assert.equal(a,b);
  assert.equal(calls,1);
  assert.equal(await session.token(),a);
  now += 3_600_000;
  assert.notEqual(await session.token(),a);
  assert.equal(calls,2);
  assert.throws(() => createStorageSession({...config,publishableKey:'sb_secret_forbidden'}), /publishable/);
  assert.throws(() => createStorageSession({...config,origin:'https://fixture.supabase.co/extra'}), /origin/);
});

test('unscoped, mismatched, privileged, and expired storage identities fail closed', async () => {
  const now = 1_000_000;
  for (const response of [
    {access_token:token(4600),expires_in:3600,user:{id,app_metadata:{}}},
    {access_token:token(4600),expires_in:3600,user:{id:'22222222-2222-4222-8222-222222222222',app_metadata:{coursebridge_storage:true}}},
    {access_token:token(4600,{role:'service_role'}),expires_in:3600,user:{id,app_metadata:{coursebridge_storage:true}}},
    {access_token:token(999),expires_in:3600,user:{id,app_metadata:{coursebridge_storage:true}}},
  ]) {
    const session = createStorageSession(config, async () => Response.json(response), () => now);
    await assert.rejects(session.token(), /Storage identity/);
  }
  const denied = createStorageSession(config, async () => Response.json({message:'private provider detail'}, {status:401}));
  await assert.rejects(denied.token(), error => !error.message.includes('private provider detail') && !error.message.includes(config.password));
});
