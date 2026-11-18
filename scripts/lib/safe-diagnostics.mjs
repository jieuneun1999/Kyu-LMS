// Diagnostics deliberately discard arbitrary values, including Error.message/stack/cause.
// A denylist cannot safely recognize every provider's token or request representation.
const codes = new Set(['HARNESS_FAILED', 'QA_HTTP_FAILED', 'BROWSER_FAILED', 'DIAGNOSTIC_FAILURE']);
export function diagnosticFailure(code, write = line => process.stderr.write(line)) {
  const label = codes.has(code)
    ? code : 'DIAGNOSTIC_FAILURE';
  write(JSON.stringify({ ok: false, code: label }) + '\n');
}

export function installPrivateBrowserDiagnostics() {
  installSafeDiagnostics('BROWSER_FAILED');
  // Historical browser probes dumped whole DOM/URL/error values. Retire those outputs.
  console.log = () => {};
  console.warn = () => {};
  console.error = () => diagnosticFailure('BROWSER_FAILED');
}

export function installSafeDiagnostics(code = 'HARNESS_FAILED') {
  const fail = () => { diagnosticFailure(code); process.exit(1); };
  process.once('uncaughtException', fail);
  process.once('unhandledRejection', fail);
}
