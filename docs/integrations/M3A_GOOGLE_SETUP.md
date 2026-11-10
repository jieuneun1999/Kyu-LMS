# Prepare the personal-account Google pilot

This branch implements a guarded student OAuth backend and metadata endpoints. Use this guide for development configuration and the execution record for current observed acceptance. Existing application screens still show demo academic data; real coursework synchronization, Drive attachment and turn-in are separate later gates. Full M1 delivered-link acceptance remains open separately.

## Configure the development project

1. In [Google Cloud Console](https://console.cloud.google.com/), select or create the Kyu-owned development project. Record its project ID and number privately. Do not select a school production project or activate paid services.
2. In **APIs & Services > Library**, enable **Google Classroom API** for that project. Defer Drive API until G5's resource workflow is reviewed.
3. Open **Google Auth Platform**. Configure branding with the owner-approved app name and contact addresses. Choose an **External** audience with publishing status **Testing**.
4. Add the exact consenting personal Google teacher and student accounts as test users. Each person authorizes their own Google account. Never share passwords. These Google addresses may differ from the Supabase account addresses.
5. In **Clients**, create a **Web application** OAuth client in the same project. Register this exact development redirect URI:

   `http://127.0.0.1:3444/api/connections/google/callback`

6. Use `http://127.0.0.1:3444` consistently as the browser origin. `localhost` is a different origin and is not an interchangeable callback. No JavaScript-origin entry is needed for this server authorization-code flow. If Google requires an origin entry for another feature later, review it separately.
7. Put the real OAuth client ID and secret in ignored `.env.local` using the names in `.env.example`. Provision a separate base64-encoded random 32-byte `GOOGLE_CLASSROOM_TOKEN_KEY` directly in that ignored file. Do not paste the key into chat, screenshots, or shell output. Keep the key stable while encrypted credentials exist.
8. Provision the Kyu development project's server `SUPABASE_SECRET_KEY` through the approved credential channel. A current Supabase secret key or a legacy service-role key is supported. Keep the existing browser publishable key unchanged. This server key is privileged and must never use a `NEXT_PUBLIC_` name.
9. Review `supabase/migrations/20261108110000_m3a_google_oauth.sql` and run its storage tests in a safe PostgreSQL environment. Obtain exact owner authorization before applying it to the linked remote database. Do not expose `kyu_private` as a Data API schema.
10. After setup and review, set `GOOGLE_CLASSROOM_PILOT_ENABLED=true` locally and restart Next. Keep it false until these prerequisites hold. A variable or migration alone does not prove consent or Cloud readiness.

Google requires exact redirect matching. External apps in Testing ordinarily receive refresh tokens that expire after seven days when requesting Classroom scopes. Expect a reconnect during a longer pilot. These are provider constraints, not reasons to disable consent or publish the app. [Google web-server OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [token expiration rules](https://developers.google.com/identity/protocols/oauth2#expiration).

## Request only the current scopes

The prepared student authorization requests:

- `openid`, to obtain a stable Google `sub` from Google's UserInfo endpoint. It does not create or sign into a Supabase account.
- `https://www.googleapis.com/auth/classroom.courses.readonly`, for the later authorized course read.
- `https://www.googleapis.com/auth/classroom.coursework.me.readonly`, for the later student's coursework and submission read.

No email/profile scope is required for linking. The metadata display name can remain `Google account`. The backend does not match Google and Kyu email addresses. It refuses a different `sub` during reconnect. Disconnect the previous account before intentionally changing Google identities. One active student Google connection per Kyu user is supported by this pilot storage.

Google's console and the observed student consent return `https://www.googleapis.com/auth/classroom.student-submissions.me.readonly` for the requested coursework-read scope. The [official scope guide](https://developers.google.com/workspace/classroom/guides/auth) lists both names with the same own-student read description. The backend still requests the original documented coursework URI, accepts either exact own-student read name at grant/stored/refresh boundaries, and preserves the actual returned scope metadata. Teacher-read or write-only scope names do not substitute for this permission. Local contracts prove both names; actual live callback acceptance must still be recorded separately in the execution record.

The later teacher procedure needs a separate, guarded authorization for `https://www.googleapis.com/auth/classroom.coursework.students` to create one synthetic assignment. Student submission later requires `https://www.googleapis.com/auth/classroom.coursework.me`. Do not add those write scopes to the current student authorization. Determine the actual Drive flow before requesting `drive.file` or other Drive permissions. Teacher credentials must remain separate from student grants. [Classroom scope reference](https://developers.google.com/workspace/classroom/guides/auth).

## Exercise the prepared endpoints after G0

These developer-facing endpoints support guarded backend testing. A completed connection button and live-course hydration are not integrated into Mae's frontend by this packet.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/connections/google` | Validates Supabase user, reads that user's Google metadata through existing RLS, returns demo academic provenance and `canSubmit: false`. |
| `POST /api/connections/google/authorize` | Requires signed-in Kyu user and exact Origin. Persists encrypted PKCE transaction, sets ten-minute HttpOnly SameSite=Lax state cookie, redirects with 303 to Google. GET does not initiate authorization. |
| `GET /api/connections/google/callback` | Requires the same Kyu identity, matching state cookie and unexpired one-use server flow. Exchanges code, retrieves Google `sub`, validates scopes and account, and atomically saves encrypted tokens with read-only metadata. Returns a safe JSON connection result. |
| `POST /api/connections/google/disconnect` | Requires Kyu identity and exact Origin. Invalidates pending callbacks/refreshes, attempts Google revocation, and clears local credentials on confirmed revocation or explicit `invalid_token`. A network/provider failure leaves the account disabled and the encrypted token available for retry. |

For a controlled developer authorization, sign into Kyu at the exact local origin and fully navigate to `/home` before each POST/new flow. Do not submit from a callback JSON document: its no-referrer policy persists even if its body is replaced, so the strict Origin guard can correctly reject that context. From the normal Kyu page's developer console, submit a same-origin form without exposing tokens:

```js
const form = document.createElement("form");
form.method = "POST";
form.action = "/api/connections/google/authorize";
document.body.append(form);
form.submit();
```

Select the authorized student test account in Google's own account chooser. The callback returns connection metadata only. It does not claim course sync or submission. To inspect the connection later, open `/api/connections/google` in the same signed-in browser. To disconnect after explicit user intent, make a same-origin POST to `/api/connections/google/disconnect`; inspect its safe JSON result. Retrying a failed disconnect is supported. Revocation affects that Google user's grants for this entire developer project, including other OAuth clients in that project. [Google revocation rules](https://developers.google.com/identity/protocols/oauth2/web-server#tokenrevoke).

Do not use this student authorization to create coursework. G1's teacher authorization and test-class enrollment remain pending. After G0/G1 pass, implement G2 reads and reviewed UI integration, then the bounded G3 teacher creation procedure. A `read_only` connection is no proof that any course has been fetched.

## Protect callback traffic and credential storage

`kyu_private.google_connections` holds encrypted PKCE and token data. It has no client grants or RLS policies. Only the narrowly scoped `kyu_google_connection` RPC is callable by `service_role`; public/anon/authenticated execution is revoked. Application routes derive `p_user_id` from Supabase `getUser`, never a request body. The key and ciphertext must remain separate. Public `connected_accounts` retains metadata only and all existing student ownership policies.

AES-256-GCM binds ciphertext to the Kyu user, OAuth client, purpose and Google subject. PostgreSQL locks and generation checks reject repeated/expired callbacks, late saves after disconnect, stale refresh writes and cross-user lookups. A short refresh lease serializes refresh requests; callers retry transient contention without receiving tokens in HTTP responses. Configuration/client/key changes require an explicit credential migration or reconnection.

Next development access logging ignores the Google and email-auth callbacks so authorization codes, state and confirmation hashes do not enter request logs. Email callbacks use the configured site origin. Google request checks use the actual Host and scheme because Next normalizes loopback URL hostnames to `localhost`; `127.0.0.1` must retain its own browser cookies. Forwarded-host headers cannot override the check. Before real credentials are bound, verify that the hosting proxy, telemetry and any upstream access logger also redact callback query strings. No production hosting configuration is changed by this branch.

## Reviewed remote migration application plan — November 9

**Application is not authorized by this plan. Obtain the separately required owner approval before executing the mutation.**

Read-only hosted inspection found only M1 version `20261107143000`, no `kyu_private.google_connections` table, and enabled personal-progress RLS. A linked CLI dry run with `--skip-vault` reported exactly one pending migration, `20261108110000_m3a_google_oauth.sql`; no seeds or roles. Its SHA256 is `dcf803718c49a5b968653151ced9135a9c35b7d401c7c45a1b3c8ebac46e62fe`. Both actual migrations and both storage/RLS suites passed in disposable PGlite. Independent source review found no actionable defect; hosted execution and simultaneous connections remain untested.

1. Reconcile this source/hash, the Kyu development ref `cfabhdbbbwutzgjuplps`, and migration history again. Keep the local pilot disabled. Repeat `supabase db push --linked --project-ref cfabhdbbbwutzgjuplps --dry-run --skip-vault` from this worktree; stop if anything besides the one reviewed migration appears.
2. After separate exact approval, run the same command without `--dry-run`. Do not add `--include-all`, `--include-seed`, or `--include-roles`. This creates one private credential table and one public security-definer RPC with service-only execution; it does not change personal-task schema or existing records. The migration is transactional and is not safe to rerun blindly as raw SQL. Use the CLI migration ledger.
3. Read back ledger version `20261108110000`, table RLS, the composite owner/account foreign key, schema/table ACLs, and `has_function_privilege` for the exact RPC signature. `anon` and `authenticated` must have no private schema/table access or RPC execution; `service_role` must execute the RPC but have no direct private-table access. Never select or print ciphertext or credential rows. Preserve M1 ownership policies.
4. Only after Cloud configuration, ignored server credentials, readback and approved consenting student identity are ready, enable the local pilot and use `next dev` at the exact origin. Production mode intentionally rejects HTTP Google configuration. Exercise metadata-only results and stale/wrong-state denials before claiming G1.
5. On failure, leave the pilot disabled and preserve errors privately with secrets redacted. A transaction failure should roll back its DDL; inspect actual state and ledger before any retry. After a successful commit, recovery is a reviewed forward repair with the pilot disabled. Do not drop credential storage, rewrite M1, erase accounts, revoke unrelated grants or automatically undo shared remote data.

The remaining legacy personal `in_progress` CHECK belongs to ADR-003's separate M2 forward migration. November 9 inspection found no personal-state rows. Do not bundle that migration into M3A.

## Record evidence before advancing

Run the dependency-free protocol checks with `node --experimental-strip-types --test tests/contracts/*.test.mjs`. Run TypeScript, lint and build after the frozen-lockfile dependency install completes. Use `node scripts/verify-lint-baseline.mjs docs/evidence/local/m3a/lint-comparison.json` to preserve historical M1 evidence.

`supabase/tests/m3a_google_oauth.sql` is a transactional storage/security check for a database with both M1 and M3A migrations. It rolls back synthetic fixtures. For a local-only check without Docker or Supabase credentials, provision an approved `@electric-sql/pglite` package outside the application and run `node scripts/verify-google-storage.mjs /absolute/path/to/package/dist/index.js`. The script creates a disposable in-memory PostgreSQL database, supplies a synthetic `auth.uid`, applies both actual migrations and runs both SQL suites. It does not contact or prove hosted Supabase Auth, PostgREST, hosted grants or simultaneous database connections. PGlite is a temporary verification tool, not a new application dependency.

Use `docs/M3A_EXECPLAN.md` for actual dates, source hashes, test commands, live account roles and gate results. Keep private provider IDs and screenshots under ignored `docs/evidence/local/`. Never commit authorization URLs, codes, tokens, student PII or signed file URLs.

Run `node scripts/verify-local-auth.mjs http://127.0.0.1:3444 <ignored-next-dev-log> <ignored-result-json>` for anonymous API/protected-route checks, invalid callback handling, exact email redirect hostname and callback-log protection. It uses fake callback values and a public log control. It does not send email, authenticate a real user, test true token expiry or replace delivered-link acceptance.

G3 must use [courses.courseWork.create](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/create) with the teacher authorization from this same project. Verify `associatedWithDeveloper` as the student before write capability. G6 requires an independent [StudentSubmission read](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/get) confirming `TURNED_IN` after [turnIn](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn). No callback, upload, mock response or local test satisfies those gates.
