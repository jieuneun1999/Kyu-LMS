import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";

const ref = "cfabhdbbbwutzgjuplps";
assert.equal(process.env.KYU_TEST_REMOTE, ref, "Set KYU_TEST_REMOTE to the designated Kyu development project ref.");
const env = Object.fromEntries(readFileSync(".env.local", "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]));
const url = env.NEXT_PUBLIC_SUPABASE_URL;
assert.equal(new URL(url).hostname, `${ref}.supabase.co`);
const serviceKey = readFileSync(".env.test.local", "utf8").trim().replace(/^SUPABASE_TEST_SERVICE_ROLE_KEY=/, "");
assert.ok(serviceKey, "A project-scoped test admin credential must be available through the approved CLI login.");
const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const fixturePath = "docs/evidence/local/auth-fixture.json";
mkdirSync("docs/evidence/local", { recursive: true });

if (process.argv.includes("--cleanup")) {
  const fixture = JSON.parse(readFileSync(fixturePath, "utf8"));
  assert.equal(fixture.projectRef, ref);
  for (const user of fixture.users) {
    assert.ok(user.email.startsWith("kyu-m1-test-"));
    const { data, error } = await admin.auth.admin.getUserById(user.id);
    if (error?.status === 404 && !data.user) continue;
    assert.ifError(error);
    assert.equal(data.user.email, user.email);
    assert.equal(data.user.user_metadata.m1_run, fixture.run);
    const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
    assert.ifError(deleteError);
    const readback = await admin.auth.admin.getUserById(user.id);
    assert.equal(readback.data.user, null);
    assert.equal(readback.error?.status, 404);
  }
  unlinkSync(fixturePath);
  console.log("PASS: both recorded test users are absent; only matched run-owned users were deleted.");
  process.exit(0);
}

assert.equal(existsSync(fixturePath), false, "Existing fixture must be reviewed and cleaned explicitly before another setup.");
const fixture = { projectRef: ref, run: randomBytes(8).toString("hex"), users: [] };
const evidence = { projectRef: ref, startedAt: new Date().toISOString(), checks: [] };
function passed(check) { evidence.checks.push(check); console.log(`PASS: ${check}`); }
const clients = [];
for (const letter of ["a", "b"]) {
  const email = `kyu-m1-test-${fixture.run}-${letter}@example.com`;
  const password = randomBytes(24).toString("base64url");
  const { data, error } = await admin.auth.admin.generateLink({ type: "signup", email, password, options: { data: { full_name: `M1 Student ${letter.toUpperCase()}`, m1_run: fixture.run } } });
  assert.ifError(error);
  assert.ok(data.user?.id && data.properties?.hashed_token);
  fixture.users.push({ id: data.user.id, email, password });
  writeFileSync(fixturePath, JSON.stringify(fixture, null, 2));
  const cookies = new Map();
  const client = createServerClient(url, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, { cookies: {
    getAll: () => [...cookies].map(([name, value]) => ({ name, value })),
    setAll: (values) => values.forEach(({ name, value }) => value ? cookies.set(name, value) : cookies.delete(name)),
  } });
  const unconfirmed = await client.auth.signInWithPassword({ email, password });
  assert.ok(unconfirmed.error);
  passed(`${letter}: confirmation is required before sign-in`);
  const confirmation = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/auth/confirm?type=email&token_hash=${encodeURIComponent(data.properties.hashed_token)}`, { redirect: "manual" });
  assert.equal(confirmation.status, 307);
  assert.equal(new URL(confirmation.headers.get("location")).pathname, "/connect");
  assert.ok(confirmation.headers.getSetCookie().some((cookie) => cookie.startsWith("sb-")));
  passed(`${letter}: live token confirmation through the application callback`);
  const invalid = await client.auth.signInWithPassword({ email, password: `${password}-wrong` });
  assert.ok(invalid.error);
  passed(`${letter}: invalid password rejected`);
  const signedIn = await client.auth.signInWithPassword({ email, password });
  assert.ifError(signedIn.error);
  assert.equal(signedIn.data.user.id, data.user.id);
  const cookieHeader = () => [...cookies].map(([name, value]) => `${name}=${value}`).join("; ");
  clients.push({ client, cookies, cookieHeader, user: data.user });
  for (let iteration = 0; iteration < 2; iteration++) {
    const response = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/api/me`, { headers: { cookie: cookieHeader() } });
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.data.student.id, data.user.id);
    assert.equal(body.data.student.fullName, `M1 Student ${letter.toUpperCase()}`);
    assert.equal(body.data.academicData.mode, "demo");
  }
  passed(`${letter}: signed-in HTTP identity and session persistence across requests`);
  const refreshed = await client.auth.refreshSession();
  assert.ifError(refreshed.error);
  assert.ok(refreshed.data.session);
  const home = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/home`, { headers: { cookie: cookieHeader() } });
  assert.equal(home.status, 200);
  assert.ok((await home.text()).includes("Student"));
  passed(`${letter}: refreshed session accesses the actual dashboard`);
}
const [a, b] = clients;
const hidden = await a.client.from("profiles").select("*").eq("user_id", b.user.id);
assert.ifError(hidden.error);
assert.deepEqual(hidden.data, []);
const deniedUpdate = await a.client.from("profiles").update({ full_name: "forged" }).eq("user_id", b.user.id).select();
assert.ifError(deniedUpdate.error);
assert.deepEqual(deniedUpdate.data, []);
passed("Data API RLS prevents A from reading or changing B's profile");

const { data: recovery, error: recoveryError } = await admin.auth.admin.generateLink({ type: "recovery", email: fixture.users[0].email });
assert.ifError(recoveryError);
const recoveryResponse = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/auth/confirm?type=recovery&token_hash=${encodeURIComponent(recovery.properties.hashed_token)}`, { redirect: "manual" });
assert.equal(recoveryResponse.status, 307);
assert.equal(new URL(recoveryResponse.headers.get("location")).pathname, "/update-password");
const recoveryCookies = recoveryResponse.headers.getSetCookie().map((cookie) => cookie.split(";")[0]).join("; ");
const recoveryPage = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/update-password`, { headers: { cookie: recoveryCookies } });
assert.equal(recoveryPage.status, 200);
assert.ok((await recoveryPage.text()).includes("Choose a new password"));
passed("live recovery token creates a session and opens password-update form; email transport is not exercised");
const expiredLink = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/auth/confirm?type=recovery&token_hash=${encodeURIComponent(recovery.properties.hashed_token)}`, { redirect: "manual" });
assert.equal(new URL(expiredLink.headers.get("location")).pathname, "/sign-in");
passed("reusing a consumed recovery link is rejected");

const signedOut = await b.client.auth.signOut({ scope: "local" });
assert.ifError(signedOut.error);
const protectedResponse = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/home`, { headers: { cookie: b.cookieHeader() }, redirect: "manual" });
assert.equal(protectedResponse.status, 307);
passed("sign-out clears the session and protected HTTP routes redirect");
const forgedResponse = await fetch(`${env.NEXT_PUBLIC_SITE_URL}/api/me`, { headers: { cookie: "sb-cfabhdbbbwutzgjuplps-auth-token=forged" } });
assert.equal(forgedResponse.status, 401);
passed("forged session cookie cannot authenticate the API");
evidence.finishedAt = new Date().toISOString();
writeFileSync("docs/evidence/local/live-auth-results.json", JSON.stringify(evidence, null, 2));
console.log("Test fixtures retained for the bounded browser verification packet; run --cleanup afterward.");
