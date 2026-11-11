import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, writeFile } from 'node:fs/promises';
import { GoogleSubmissionProvider, ProviderError } from '../src/server/integrations/google-classroom/submission-provider.ts';
import { prepareTeacherPilot, publishTeacherPilot, TEACHER_SCOPES } from '../src/server/integrations/google-classroom/teacher-pilot.ts';

const origin = 'http://127.0.0.1:3445';
const redirectUri = origin + '/callback';
const publish = process.argv.includes('--publish');
const {
  GOOGLE_CLASSROOM_CLIENT_ID: clientId,
  GOOGLE_CLASSROOM_CLIENT_SECRET: clientSecret,
  GOOGLE_SUBMISSION_PILOT_COURSE: courseId,
  GOOGLE_TEACHER_PILOT_EMAIL: email,
  GOOGLE_TEACHER_PILOT_RUN: runId,
} = process.env;
if (!clientId?.endsWith('.apps.googleusercontent.com') || !clientSecret ||
  !/^[0-9]{1,32}$/.test(courseId ?? '') || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email ?? '') ||
  !/^[a-z0-9-]{8,48}$/.test(runId ?? '')) {
  console.error('Missing or invalid private pilot configuration. No Google request was sent.');
  process.exit(1);
}

const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Type': 'text/plain; charset=utf-8' };
const entry = randomBytes(24).toString('base64url');
let flow;
let callbackUsed = false;
let outcome;

const server = createServer(async (request, response) => {
  const respond = (status, text) => response.writeHead(status, headers).end(text);
  try {
    if (request.method !== 'GET' || request.headers.host !== '127.0.0.1:3445' ||
      typeof request.url !== 'string' || !request.url.startsWith('/')) return respond(404, 'Unavailable.');
    const url = new URL(request.url, origin);
    if (url.origin !== origin) return respond(404, 'Unavailable.');
    if (url.pathname === '/done' && outcome) {
      server.close();
      return respond(outcome.status, outcome.message);
    }
    if (url.pathname === '/' + entry && !flow) {
      const state = randomBytes(32).toString('base64url');
      const verifier = randomBytes(32).toString('base64url');
      flow = { state, verifier };
      const params = new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code',
        scope: TEACHER_SCOPES.join(' '), prompt: 'select_account consent', login_hint: email,
        access_type: 'online', include_granted_scopes: 'false', state,
        code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
      });
      return response.writeHead(302, { ...headers, Location: 'https://accounts.google.com/o/oauth2/v2/auth?' + params }).end();
    }
    const state = url.searchParams.get('state');
    if (url.pathname !== '/callback' || !flow || callbackUsed || !state || !/^[a-zA-Z0-9_-]{43}$/.test(state) ||
      url.searchParams.getAll('state').length !== 1 ||
      !timingSafeEqual(Buffer.from(state), Buffer.from(flow.state))) return respond(404, 'Unavailable.');
    callbackUsed = true;
    const code = url.searchParams.get('code');
    if (!code || url.searchParams.has('error') || url.searchParams.getAll('code').length !== 1) throw new ProviderError(401);
    const tokenResponse = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST', body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, code,
        code_verifier: flow.verifier, grant_type: 'authorization_code', redirect_uri: redirectUri }),
      cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(15000),
    });
    if (!tokenResponse.ok) throw new ProviderError(tokenResponse.status);
    const token = await tokenResponse.json();
    if (typeof token.access_token !== 'string' || typeof token.scope !== 'string' ||
      String(token.token_type).toLowerCase() !== 'bearer') throw new ProviderError(502);
    const provider = new GoogleSubmissionProvider(token.access_token);
    const prepared = await prepareTeacherPilot(provider, { courseId, email, runId, scopes: token.scope.split(/\s+/) });
    if (!publish) {
      console.log('Teacher and active pilot course verified. No coursework write requested.');
      outcome = { status: 200, message: 'Pilot teacher and class verified. You can close this tab.' };
      return response.writeHead(303, { ...headers, Location: '/done' }).end();
    }
    const directory = 'docs/evidence/local/g3-g6';
    await mkdir(directory, { recursive: true });
    const receipt = await publishTeacherPilot(provider, prepared, () =>
      writeFile(directory + '/' + runId + '.intent.json', JSON.stringify({ runId, courseId }) + '\n', { flag: 'wx', mode: 0o600 }));
    await writeFile(directory + '/' + runId + '.receipt.json', JSON.stringify(receipt, null, 2) + '\n', { mode: 0o600 });
    console.log('Published assignment and developer-project association verified through Google.');
    outcome = { status: 200, message: 'Pilot assignment verified. You can close this tab.' };
    return response.writeHead(303, { ...headers, Location: '/done' }).end();
  } catch (error) {
    process.exitCode = 1;
    console.error(error instanceof ProviderError ? 'Teacher pilot failed. Google status ' + error.status + '.'
      : error?.code === 'EEXIST' ? 'Prior create intent exists. Reconcile in Classroom before any further write.'
        : 'Teacher pilot could not be verified.');
    outcome = { status: 502, message: 'Kyu could not confirm the teacher pilot. See the private operator terminal.' };
    return response.writeHead(303, { ...headers, Location: '/done' }).end();
  }
});
server.on('error', () => {
  console.error('The isolated teacher callback could not start.');
  process.exitCode = 1;
});
server.listen(3445, '127.0.0.1', () => console.log('Open in the teacher browser: ' + origin + '/' + entry));
setTimeout(() => server.close(), 600000).unref();
