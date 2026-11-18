// Exercises the build's actual HTML form and Server Action through the fixed local proxy.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { createServerClient } from '@supabase/ssr';
import { installSafeDiagnostics } from './lib/safe-diagnostics.mjs';

installSafeDiagnostics();
process.loadEnvFile('.env.local');
const stage1 = process.argv.includes('--stage1');
const origin = stage1 ? 'http://127.0.0.1:3460' : 'http://127.0.0.1:3444';
const project = 'cfabhdbbbwutzgjuplps';
assert.equal(process.env.NEXT_PUBLIC_SITE_URL, 'http://127.0.0.1:3444');
assert.equal(new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).hostname, project + '.supabase.co');
const fixture = JSON.parse(await readFile('docs/evidence/local/m2/auth-fixture.json', 'utf8'));
assert.equal(fixture.project, project);
assert.equal(fixture.users.length, 2);
const cookieJar = new Map();
const getCookies = () => [...cookieJar].map(([name, value]) => ({ name, value }));
const cookieHeader = () => getCookies().map(({name,value}) => name+'='+value).join('; ');
const createAuth = () => createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
  cookies: {
    getAll: getCookies,
    setAll: values => { for (const {name, value} of values) if (value) cookieJar.set(name, value); else cookieJar.delete(name); },
  },
});
const safeFetch = (path, options) => fetch(origin + path, { signal: AbortSignal.timeout(30_000), redirect:'manual', ...options });
const entities = { '&amp;':'&', '&quot;':'"', '&#x27;':"'", '&lt;':'<', '&gt;':'>' };
const decode = value => value.replace(/&(?:amp|quot|#x27|lt|gt);/g, entity => entities[entity]);

async function submit(email, password) {
  const page = await safeFetch('/sign-in');
  assert.equal(page.status, 200);
  const form = (await page.text()).match(/<form\b[^>]*>[\s\S]*?<\/form>/)?.[0];
  assert.ok(form);
  const data = new FormData();
  for (const [tag] of form.matchAll(/<input\b[^>]*>/g)) {
    if (!/\btype="hidden"/.test(tag)) continue;
    const name = tag.match(/\bname="([^"]+)"/)?.[1];
    if (name) data.append(decode(name),decode(tag.match(/\bvalue="([^"]*)"/)?.[1]??''));
  }
  assert.ok([...data.keys()].some(key => key.startsWith('$ACTION_')));
  data.set('email',email);
  data.set('password',password);
  const result = await safeFetch('/sign-in',{method:'POST',headers:{Origin:origin},body:data});
  for (const directive of result.headers.getSetCookie()) {
    const [pair] = directive.split(';');
    const equals = pair.indexOf('=');
    if (equals > 0) cookieJar.set(pair.slice(0,equals),pair.slice(equals+1));
  }
  return result;
}

const invalid = await submit(fixture.users[0].email,'invalid-qa-password');
console.log('Invalid password response',invalid.status);
assert.equal(invalid.status,200);
assert.match(await invalid.text(), /Sign-in failed/);
assert.equal((await safeFetch('/api/me')).status,401);
cookieJar.clear();
for (const user of fixture.users) {
  const auth = createAuth();
  try {
    const result=await submit(user.email,user.password);
    console.log('Valid password response',result.status);
    assert.equal(result.status,303);
    assert.equal(new URL(result.headers.get('location'),origin).pathname,'/home');
    const me=await safeFetch('/api/me',{headers:{Cookie:cookieHeader()}});
    console.log('Signed-in identity response',me.status);
    assert.equal(me.status,200);
    assert.equal((await me.json()).data.student.id,user.id);
    assert.match(me.headers.get('cache-control'),/no-store/);
    const refreshed=await auth.auth.refreshSession();
    console.log('Session refresh',refreshed.error?'failed':'passed');
    assert.ok(!refreshed.error && refreshed.data.user?.id===user.id);
    assert.equal((await safeFetch('/home',{headers:{Cookie:cookieHeader()}})).status,200);
  } finally {
    if (cookieJar.size) {
      const {error}=await auth.auth.signOut({scope:'local'});
      assert.ok(!error,'Scoped QA sign-out not confirmed');
    }
    cookieJar.clear();
  }
  assert.equal((await safeFetch('/api/me')).status,401);
}
const receipt={invalidPasswordDenied:true,serverActionSignIns:2,sessionRefreshes:2,scopedSignOuts:2,accountSwitch:true,privateResponse:true};
await writeFile(`docs/evidence/local/final-core/${stage1 ? 'stage1' : 'cf'}-server-action-auth.json`,JSON.stringify({origin,...receipt},null,2));
console.log(JSON.stringify(receipt));
