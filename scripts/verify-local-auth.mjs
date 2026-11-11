import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout } from "node:timers/promises";

const origin = process.argv[2] ?? "http://127.0.0.1:3444";
const url = new URL(origin);
assert.equal(url.hostname, "127.0.0.1", "Only the local development app may be exercised.");
assert.equal(url.protocol, "http:");
const checks = [];
async function check(path, status, method = "GET") {
  const response = await fetch(new URL(path, origin), { method, redirect: "manual", signal: AbortSignal.timeout(60_000) });
  assert.equal(response.status, status, `${method} ${path.split("?")[0]}`);
  checks.push({ method, path: path.split("?")[0], status });
  return response;
}

for (const path of ["/api/me", "/api/connections/google", "/api/connections/google/callback"]) {
  const response = await check(path, 401);
  assert.equal((await response.json()).ok, false);
}
for (const path of ["/api/connections/google/authorize", "/api/connections/google/disconnect"]) {
  await check(path, 401, "POST");
  await check(path, 405);
}
for (const path of ["/home", "/work", "/courses", "/updates", "/settings", "/update-password"]) {
  const response = await check(path, 307);
  assert.equal(new URL(response.headers.get("location"), origin).pathname, "/sign-in");
}
for (const path of ["/sign-in", "/register", "/forgot-password"]) await check(path, 200);

const marker = "KYU_FAKE_AUTH_CALLBACK_MARKER";
for (const path of ["/auth/callback", `/auth/callback?code=${marker}`, `/auth/confirm?token_hash=${marker}&type=unsupported`]) {
  const response = await check(path, 307);
  const destination = new URL(response.headers.get("location"), origin);
  assert.equal(destination.hostname, "127.0.0.1", "Email callbacks must preserve the configured browser hostname.");
  assert.equal(destination.pathname, "/sign-in");
  assert.equal(destination.searchParams.get("auth_error"), "1");
  assert.match(response.headers.get("cache-control"), /no-store/);
  assert.equal(response.headers.get("referrer-policy"), "no-referrer");
}
await check(`/api/connections/google/callback?code=${marker}&state=${marker}`, 401);

const logPath = process.argv[3];
if (logPath) {
  const control = "KYU_PUBLIC_LOG_CONTROL";
  await check(`/sign-in?verification=${control}`, 200);
  const deadline = Date.now() + 5000;
  let log;
  do {
    log = readFileSync(logPath, "utf8");
    if (log.includes(control)) break;
    await setTimeout(50);
  } while (Date.now() < deadline);
  assert.ok(log.includes(control), "Development request logging must be active for the control request.");
  assert.ok(!log.includes(marker), "Auth callback credentials must not appear in development request logs.");
}

const result = { origin, checks, callbackLogProtection: logPath ? "VERIFIED" : "NOT_TESTED", realEmailDelivery: "NOT_TESTED" };
if (process.argv[4]) writeFileSync(process.argv[4], JSON.stringify(result, null, 2) + "\n");
console.log(`PASS: ${checks.length} local HTTP checks; callback logging ${result.callbackLogProtection}. Real email acceptance is separate.`);
