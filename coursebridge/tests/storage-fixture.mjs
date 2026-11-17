export const storageKey = 'sb_publishable_coursebridge_fixture';
const userId = '11111111-1111-4111-8111-111111111111';
const email = 'storage@coursebridge.test';
const password = 'synthetic-storage-password-only';
const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

export function storageEnvironment(origin) {
  return { COURSEBRIDGE_SUPABASE_URL:origin, COURSEBRIDGE_SUPABASE_PUBLISHABLE_KEY:storageKey,
    COURSEBRIDGE_STORAGE_USER_ID:userId, COURSEBRIDGE_STORAGE_EMAIL:email, COURSEBRIDGE_STORAGE_PASSWORD:password };
}

export async function storageAuth(req, res) {
  if (req.url !== '/auth/v1/token?grant_type=password') return false;
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (req.method !== 'POST' || req.headers.apikey !== storageKey || raw !== JSON.stringify({email,password})) {
    res.writeHead(401).end();
    return true;
  }
  const metadata = {coursebridge_storage:true};
  const claims = {sub:userId,role:'authenticated',app_metadata:metadata,exp:Math.floor(Date.now()/1000)+3600};
  const access = `${encode({alg:'HS256'})}.${encode(claims)}.controlled-fixture-signature`;
  res.writeHead(200, {'Content-Type':'application/json'}).end(JSON.stringify({access_token:access,expires_in:3600,user:{id:userId,app_metadata:metadata}}));
  return true;
}
