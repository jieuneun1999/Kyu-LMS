import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { diagnosticFailure } from '../../scripts/lib/safe-diagnostics.mjs';

test('diagnostic output rejects arbitrary labels and never inspects request/session objects', () => {
  let accessed = false;
  const secret = { get message() { accessed = true; throw new Error('private'); } };
  const output = [];
  diagnosticFailure(secret, line => output.push(line));
  diagnosticFailure('Cookie: private-session', line => output.push(line));
  diagnosticFailure('PRIVATE_UPPERCASE_TOKEN', line => output.push(line));
  diagnosticFailure('QA_HTTP_FAILED', line => output.push(line));
  assert.equal(accessed, false);
  assert.deepEqual(output.map(JSON.parse), [
    { ok: false, code: 'DIAGNOSTIC_FAILURE' },
    { ok: false, code: 'DIAGNOSTIC_FAILURE' },
    { ok: false, code: 'DIAGNOSTIC_FAILURE' },
    { ok: false, code: 'QA_HTTP_FAILED' },
  ]);
});

test('private browser harness suppresses arbitrary console values in the actual fatal path', () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { installPrivateBrowserDiagnostics } from './scripts/lib/safe-diagnostics.mjs';
    installPrivateBrowserDiagnostics();
    console.log({headers:{cookie:'PRIVATE_COOKIE'},session:{access_token:'PRIVATE_TOKEN'}});
    console.warn('Bearer PRIVATE_BEARER');
    throw new Error('Playwright request failed Cookie: PRIVATE_COOKIE');
  `], { cwd: new URL('../../', import.meta.url), encoding:'utf8' });
  assert.equal(child.status,1);
  assert.equal(child.stdout,'');
  assert.equal(child.stderr,'{"ok":false,"code":"BROWSER_FAILED"}\n');
});

for (const mode of ['throw', 'rejection']) test(`fatal ${mode} excludes cookies, authorization, stack, cause and session`, () => {
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import { installSafeDiagnostics } from './scripts/lib/safe-diagnostics.mjs';
    installSafeDiagnostics();
    const error = new Error('Cookie: sb-auth-token=PRIVATE_COOKIE', {
      cause: { request: { headers: { authorization:'Bearer PRIVATE_BEARER' } }, session: { refresh_token:'PRIVATE_REFRESH' } }
    });
    error.stack='PRIVATE_STACK';
    ${mode === 'throw' ? "setImmediate(() => {throw error})" : 'Promise.reject(error)'};
  `], { cwd: new URL('../../', import.meta.url), encoding: 'utf8' });
  assert.equal(child.status, 1);
  assert.equal(child.stdout, '');
  assert.equal(child.stderr, '{"ok":false,"code":"HARNESS_FAILED"}\n');
});

test('actual QA HTTP harness suppresses a failed assertion containing sensitive boundary input', () => {
  const child=spawnSync(process.execPath,['scripts/verify-m2-live.mjs','http','PRIVATE_COOKIE_AND_BEARER'],{
    cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:15_000,
  });
  assert.equal(child.status,1);
  assert.equal(child.stdout,'');
  assert.equal(child.stderr,'{"ok":false,"code":"HARNESS_FAILED"}\n');
});
