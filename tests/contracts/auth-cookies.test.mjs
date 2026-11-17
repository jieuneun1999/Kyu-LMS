import test from 'node:test';
import assert from 'node:assert/strict';
import { createServerClient } from '@supabase/ssr';
import { supabaseCookieOptions } from '../../src/lib/supabase/config.ts';
import { isSupabasePublicKey } from '../../src/lib/supabase/public-key.ts';

test('the browser key boundary rejects privileged and malformed Supabase keys', () => {
  const legacy = role => 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.fixture';
  assert.equal(isSupabasePublicKey('sb_publishable_fixture'), true);
  assert.equal(isSupabasePublicKey(legacy('anon')), true);
  for (const key of [legacy('service_role'), legacy('authenticated'), 'eyJbogus', 'sb_secret_fixture']) {
    assert.equal(isSupabasePublicKey(key), false);
  }
});

test('Supabase SSR login cookies use Secure on HTTPS and support the local HTTP demo', async () => {
  const previous=process.env.NEXT_PUBLIC_SITE_URL;
  const id='10000000-0000-4000-8000-000000000001';
  const now=Math.floor(Date.now()/1000);
  const encode=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
  const token=encode({alg:'HS256',typ:'JWT'})+'.'+encode({sub:id,aud:'authenticated',role:'authenticated',iat:now,exp:now+3600})+'.fixture';
  const transport=async input=>{
    const url=new URL(String(input));
    assert.equal(url.origin,'https://fixture.supabase.co');
    if(url.pathname==='/auth/v1/logout')return new Response(null,{status:204});
    assert.equal(url.pathname,'/auth/v1/token');
    return Response.json({access_token:token,refresh_token:'controlled-refresh-token',token_type:'bearer',expires_in:3600,
      user:{id,aud:'authenticated',email:'fixture@example.invalid',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}});
  };
  async function login(options) {
    const writes=[];
    const client=createServerClient('https://fixture.supabase.co','sb_publishable_fixture',{
      global:{fetch:transport},...(options?{cookieOptions:options}:{}),
      cookies:{getAll:()=>[],setAll:values=>writes.push(...values)},
    });
    const {error}=await client.auth.signInWithPassword({email:'fixture@example.invalid',password:'controlled fixture password'});
    assert.equal(error,null);
    const active=writes.filter(cookie=>cookie.value);
    assert.ok(active.length,'The actual SSR SDK did not write a login cookie');
    await client.auth.signOut({scope:'local'});
    return active;
  }
  try {
    process.env.NEXT_PUBLIC_SITE_URL='https://kyu.example.invalid';
    const defaults=await login();
    assert.ok(defaults.every(cookie=>cookie.options.secure!==true),'Control: SDK default does not enforce Secure');
    const secured=await login(supabaseCookieOptions());
    assert.ok(secured.every(cookie=>cookie.options.secure===true));
    process.env.NEXT_PUBLIC_SITE_URL='http://127.0.0.1:3444';
    const local=await login(supabaseCookieOptions());
    assert.ok(local.every(cookie=>cookie.options.secure===false));
  } finally {
    if(previous===undefined)delete process.env.NEXT_PUBLIC_SITE_URL;else process.env.NEXT_PUBLIC_SITE_URL=previous;
  }
});
