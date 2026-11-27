import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import {
  authorizationRequest,
  validateCallback,
  seal,
  unseal,
  GoogleOAuth,
  GoogleConnectionError,
  STUDENT_READ_SCOPES,
  TEACHER_READ_SCOPES,
  hasClassroomReadScopes,
  hasStudentReadScopes,
  hasTeacherReadScopes,
  requireSameOrigin,
  requireRequestOrigin,
  parseStoredTokens,
} from "../../src/server/integrations/google-classroom/oauth.ts";
import {
  CLASSROOM_ANNOUNCEMENTS_READ_SCOPE,
  CLASSROOM_COURSES_READ_SCOPE,
  CLASSROOM_MATERIALS_READ_SCOPE,
  CLASSROOM_OPTIONAL_READ_SCOPES,
  CLASSROOM_TEACHER_WORK_READ_SCOPE,
  CLASSROOM_TOPICS_READ_SCOPE,
  GOOGLE_DRIVE_READ_SCOPE,
  classroomCapabilities,
  mergeGrantedScopes,
  missingOptionalClassroomScopes,
} from "../../src/server/integrations/google-classroom/scopes.ts";

const config = {
  clientId: "test-client.apps.googleusercontent.com",
  clientSecret: "synthetic-client-secret",
  redirectUri: "http://127.0.0.1:3444/api/connections/google/callback",
};
const reply = (data, status = 200) => new Response(JSON.stringify(data), { status });
const token = { access_token: "synthetic-access", refresh_token: "synthetic-refresh", expires_in: 3600, token_type: "Bearer", scope: STUDENT_READ_SCOPES.join(" ") };

test("authorization uses separate Google consent, offline access, incremental scopes, and S256 PKCE", () => {
  const a = authorizationRequest(config);
  const b = authorizationRequest(config);
  const url = new URL(a.url);
  assert.equal(url.origin, "https://accounts.google.com");
  assert.equal(url.searchParams.get("redirect_uri"), config.redirectUri);
  assert.equal(url.searchParams.get("code_challenge_method"), "S256");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("prompt"), "consent select_account");
  assert.equal(url.searchParams.get("include_granted_scopes"), "true");
  assert.deepEqual(url.searchParams.get("scope").split(" "), [
    ...STUDENT_READ_SCOPES,
    ...CLASSROOM_OPTIONAL_READ_SCOPES,
    "profile",
  ]);
  assert.notEqual(a.state, b.state);
  assert.notEqual(a.verifier, b.verifier);
  assert.ok(!url.href.includes(a.verifier));
  assert.ok(!url.href.includes(config.clientSecret));
  assert.ok(!url.href.includes("supabase"));
  assert.ok(!url.href.includes("coursework.students"));
  assert.ok(!url.href.includes("drive.file"));
});

test("incremental authorization modes support drive, optional, teacher, and login_hint without dropping incremental grant flag", () => {
  const driveUrl = new URL(authorizationRequest(config, "drive", { loginHint: "student@example.edu" }).url);
  assert.equal(driveUrl.searchParams.get("include_granted_scopes"), "true");
  assert.equal(driveUrl.searchParams.get("login_hint"), "student@example.edu");
  assert.equal(driveUrl.searchParams.get("prompt"), "consent");
  assert.deepEqual(driveUrl.searchParams.get("scope").split(" "), [
    "openid",
    CLASSROOM_MATERIALS_READ_SCOPE,
    GOOGLE_DRIVE_READ_SCOPE,
    "profile",
  ]);

  const teacherUrl = new URL(authorizationRequest(config, "teacher").url);
  assert.deepEqual(teacherUrl.searchParams.get("scope").split(" "), [
    "openid",
    CLASSROOM_COURSES_READ_SCOPE,
    CLASSROOM_TEACHER_WORK_READ_SCOPE,
    ...CLASSROOM_OPTIONAL_READ_SCOPES,
    "profile",
  ]);

  const optionalUrl = new URL(authorizationRequest(config, "optional").url);
  assert.deepEqual(optionalUrl.searchParams.get("scope").split(" "), [
    "openid",
    CLASSROOM_COURSES_READ_SCOPE,
    ...CLASSROOM_OPTIONAL_READ_SCOPES,
    "profile",
  ]);
});

test("callbacks reject missing, unequal, duplicate, and denied authorization", () => {
  const { state } = authorizationRequest(config);
  assert.equal(validateCallback(new URLSearchParams({ state, code: "code" }), state), "code");
  for (const query of ["", "code=code", `state=${state}&code=code&state=${state}`, `state=${state}&code=a&code=b`, `state=${state}&error=access_denied`, `state=${state}&code=a&error=access_denied`, "state=wrong&code=code"]) {
    assert.throws(() => validateCallback(new URLSearchParams(query), state), GoogleConnectionError);
  }
  assert.throws(() => validateCallback(new URLSearchParams({ state, code: "code" }), undefined), GoogleConnectionError);
});

test("credential encryption rejects tampering, wrong user, wrong client, and wrong key", () => {
  const key = randomBytes(32);
  const aad = "user-one:test-client";
  const encrypted = seal(JSON.stringify(token), key, aad);
  assert.equal(unseal(encrypted, key, aad), JSON.stringify(token));
  assert.ok(!encrypted.includes("synthetic"));
  for (const context of ["user-two:test-client", "user-one:other-client"]) {
    assert.throws(() => unseal(encrypted, key, context), GoogleConnectionError);
  }
  assert.throws(() => unseal(encrypted, randomBytes(32), aad), GoogleConnectionError);
  assert.throws(() => unseal(encrypted.slice(0, -8), key, aad), GoogleConnectionError);
});

test("mutation origin rejects absent, cross-origin and cross-site requests", () => {
  const origin = "http://127.0.0.1:3444";
  requireSameOrigin(new Request(`${origin}/api/connections/google`, { method: "POST", headers: { origin } }), origin);
  for (const headers of [{}, { origin: "https://evil.invalid" }, { origin, "sec-fetch-site": "cross-site" }]) {
    assert.throws(() => requireSameOrigin(new Request(`${origin}/api/connections/google`, { method: "POST", headers }), origin), GoogleConnectionError);
  }
});

test("mutation origin preserves the actual Host when Next normalizes loopback URLs", () => {
  const origin = "http://127.0.0.1:3444";
  requireSameOrigin(new Request("http://localhost:3444/api/connections/google", {
    method: "POST", headers: { origin, host: "127.0.0.1:3444" },
  }), origin);
  for (const host of ["localhost:3444", "evil.invalid", "127.0.0.1:3445"]) {
    assert.throws(() => requireSameOrigin(new Request("http://localhost:3444/api/connections/google", {
      method: "POST", headers: { origin, host },
    }), origin), GoogleConnectionError);
  }
});

test("callback authority rejects a loopback alias, wrong port, scheme or forwarded host", () => {
  const origin = "http://127.0.0.1:3444";
  requireRequestOrigin(new Request("http://localhost:3444/api/connections/google/callback", {
    headers: { host: "127.0.0.1:3444" },
  }), origin);
  for (const [url, headers] of [
    ["http://localhost:3444", { host: "localhost:3444", "x-forwarded-host": "127.0.0.1:3444" }],
    ["http://localhost:3444", { host: "127.0.0.1:3445" }],
    ["https://localhost:3444", { host: "127.0.0.1:3444" }],
  ]) assert.throws(() => requireRequestOrigin(new Request(url, { headers }), origin), GoogleConnectionError);
});

test("HTTPS reverse proxy requests with matching Host and X-Forwarded-Proto pass origin checks", () => {
  const origin = "https://kyu.example.edu";
  requireRequestOrigin(new Request("http://127.0.0.1:3444/api/connections/google/callback", {
    headers: { host: "kyu.example.edu", "x-forwarded-proto": "https, http" },
  }), origin);
  requireSameOrigin(new Request("http://127.0.0.1:3444/api/connections/google/authorize", {
    method: "POST",
    headers: { origin, host: "kyu.example.edu", "x-forwarded-proto": "https" },
  }), origin);
  for (const headers of [
    { host: "kyu.example.edu", "x-forwarded-proto": "http" },
    { host: "kyu.example.edu" },
    { host: "evil.invalid", "x-forwarded-proto": "https" },
  ]) {
    assert.throws(
      () => requireRequestOrigin(new Request("http://127.0.0.1:3444/api/connections/google/callback", { headers }), origin),
      GoogleConnectionError,
    );
  }
});

test("code exchange accepts core coursework access when optional scopes are declined", async () => {
  const calls = [];
  const oauth = new GoogleOAuth(config, async (url, options) => {
    calls.push({ url, options });
    return url.endsWith("/token") ? reply(token) : reply({ sub: "google-student-one", name: "Test Student", email: "different-from-kyu@example.invalid" });
  });
  const grant = await oauth.exchange({ code: "synthetic-code", verifier: "synthetic-verifier" });
  assert.equal(grant.identity.sub, "google-student-one");
  assert.deepEqual(grant.tokens.scopes, STUDENT_READ_SCOPES);
  assert.equal(calls[0].url, "https://oauth2.googleapis.com/token");
  assert.equal(calls[0].options.body.get("code_verifier"), "synthetic-verifier");
  assert.equal(calls[0].options.body.get("client_id"), config.clientId);
  assert.equal(calls[1].options.headers.Authorization, "Bearer synthetic-access");
  assert.equal(calls[1].url, "https://openidconnect.googleapis.com/v1/userinfo");
});

test("missing scopes, refresh token, malformed token, and Google failures never connect", async () => {
  for (const response of [
    reply({ ...token, scope: "openid" }),
    reply({ ...token, scope: "openid https://www.googleapis.com/auth/classroom.courses.readonly https://www.googleapis.com/auth/classroom.student-submissions.students.readonly" }),
    reply({ ...token, scope: "openid https://www.googleapis.com/auth/classroom.courses.readonly https://www.googleapis.com/auth/classroom.coursework.me" }),
    reply({ ...token, refresh_token: undefined }),
    reply({ ...token, expires_in: -1 }),
    reply({ ...token, token_type: "MAC" }),
    reply({ error: "invalid_grant", error_description: "DO_NOT_LEAK_SECRET" }, 400),
  ]) {
    const oauth = new GoogleOAuth(config, async () => response);
    await assert.rejects(oauth.exchange({ code: "code", verifier: "verifier" }), (error) => error instanceof GoogleConnectionError && !error.message.includes("DO_NOT_LEAK_SECRET"));
  }
});

const googleReturnedScopes = [
  "openid",
  "https://www.googleapis.com/auth/classroom.courses.readonly",
  "https://www.googleapis.com/auth/classroom.student-submissions.me.readonly",
];

test("code exchange accepts Google's returned own-student read alias without changing metadata", async () => {
  const oauth = new GoogleOAuth(config, async url => url.endsWith("/token")
    ? reply({ ...token, scope: googleReturnedScopes.join(" ") })
    : reply({ sub: "google-student-one" }));
  const grant = await oauth.exchange({ code: "synthetic-code", verifier: "synthetic-verifier" });
  assert.equal(grant.identity.sub, "google-student-one");
  assert.deepEqual(grant.tokens.scopes, googleReturnedScopes);
});

test("stored grants and refresh preserve Google's own-student read alias", async () => {
  const stored = { accessToken: "synthetic-access", refreshToken: "synthetic-refresh", expiresAt: Date.now() + 3600_000, scopes: googleReturnedScopes };
  assert.deepEqual(parseStoredTokens(stored), stored);
  const oauth = new GoogleOAuth(config, async () => reply({ ...token, refresh_token: undefined, scope: undefined }));
  const refreshed = await oauth.refresh(stored);
  assert.equal(refreshed.refreshToken, stored.refreshToken);
  assert.deepEqual(refreshed.scopes, googleReturnedScopes);
});

test("two authorized Google subjects remain distinct regardless of display email", async () => {
  const subjects = [];
  for (const sub of ["google-one", "google-two"]) {
    const oauth = new GoogleOAuth(config, async (url) => url.endsWith("/token") ? reply(token) : reply({ sub, email: "same-display@example.invalid" }));
    subjects.push((await oauth.exchange({ code: "code", verifier: "verifier" })).identity.sub);
  }
  assert.deepEqual(subjects, ["google-one", "google-two"]);
});

test("refresh retains missing rotated refresh token and refuses revoked or reduced grants", async () => {
  const oauth = new GoogleOAuth(config, async () => reply({ ...token, refresh_token: undefined, scope: undefined }));
  const refreshed = await oauth.refresh({ refreshToken: "existing-refresh", scopes: STUDENT_READ_SCOPES });
  assert.equal(refreshed.refreshToken, "existing-refresh");
  for (const response of [reply({ error: "invalid_grant" }, 400), reply({ ...token, scope: "openid" })]) {
    const failed = new GoogleOAuth(config, async () => response);
    await assert.rejects(failed.refresh({ refreshToken: "existing-refresh", scopes: STUDENT_READ_SCOPES }), GoogleConnectionError);
  }
});

test("network errors and malformed userinfo use safe errors", async () => {
  const offline = new GoogleOAuth(config, async () => { throw new Error("DO_NOT_LEAK_SECRET"); });
  await assert.rejects(offline.exchange({ code: "code", verifier: "verifier" }), (error) => error instanceof GoogleConnectionError && !error.message.includes("DO_NOT_LEAK_SECRET"));
  const wrongProfile = new GoogleOAuth(config, async (url) => url.endsWith("/token") ? reply(token) : reply({ email: "not-a-stable-id@example.invalid" }));
  await assert.rejects(wrongProfile.exchange({ code: "code", verifier: "verifier" }), GoogleConnectionError);
});

test("revocation reports provider failure rather than inventing a disconnected grant", async () => {
  const oauth = new GoogleOAuth(config, async (url, options) => {
    assert.equal(url, "https://oauth2.googleapis.com/revoke");
    assert.equal(options.body.get("token"), "synthetic-refresh");
    return new Response(null, { status: 200 });
  });
  await oauth.revoke("synthetic-refresh");
  const offline = new GoogleOAuth(config, async () => new Response(null, { status: 503 }));
  await assert.rejects(offline.revoke("synthetic-refresh"), GoogleConnectionError);
});

test("disconnect retries distinguish already-invalid tokens from successful revocation", async () => {
  const alreadyInvalid = new GoogleOAuth(config, async () => reply({ error: "invalid_token" }, 400));
  assert.deepEqual(await alreadyInvalid.revoke("synthetic-refresh"), { status: "already_invalid" });
  const invalidRequest = new GoogleOAuth(config, async () => reply({ error: "invalid_request" }, 400));
  await assert.rejects(invalidRequest.revoke("synthetic-refresh"), GoogleConnectionError);
});

test("teacher-read grants validate cleanly and capability helpers preserve incremental grants", async () => {
  const teacherScopes = [...TEACHER_READ_SCOPES, CLASSROOM_ANNOUNCEMENTS_READ_SCOPE];
  assert.equal(hasStudentReadScopes(teacherScopes), false);
  assert.equal(hasTeacherReadScopes(teacherScopes), true);
  assert.equal(hasClassroomReadScopes(teacherScopes), true);

  const oauth = new GoogleOAuth(config, async url => url.endsWith("/token")
    ? reply({ ...token, scope: teacherScopes.join(" ") })
    : reply({ sub: "google-teacher-one", name: "Prof. Cruz", email: "cruz@example.edu" }));
  const grant = await oauth.exchange({ code: "synthetic-code", verifier: "synthetic-verifier" });
  assert.equal(grant.identity.email, "cruz@example.edu");
  assert.deepEqual(parseStoredTokens({ ...grant.tokens, loginHint: grant.identity.email }).scopes, teacherScopes);

  const incremental = await new GoogleOAuth(config, async url => url.endsWith("/token")
    ? reply({ ...token, refresh_token: undefined, scope: `openid ${GOOGLE_DRIVE_READ_SCOPE}` })
    : reply({ sub: "google-teacher-one" }))
    .exchange({ code: "inc-code", verifier: "inc-verifier" }, { allowPartialScopes: true, previousRefreshToken: "prior-refresh" });
  const merged = mergeGrantedScopes(teacherScopes, incremental.tokens.scopes);
  assert.equal(incremental.tokens.refreshToken, "prior-refresh");
  assert.deepEqual(classroomCapabilities(merged), {
    courses: true,
    studentWork: false,
    teacherWork: true,
    announcements: true,
    materials: false,
    topics: false,
    driveRead: true,
  });
  assert.deepEqual(missingOptionalClassroomScopes(merged), [
    CLASSROOM_MATERIALS_READ_SCOPE,
    CLASSROOM_TOPICS_READ_SCOPE,
  ]);
});
