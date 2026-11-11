# Kyu M1 backend reference

Kyu uses Supabase email/password authentication. Its academic content remains demo data from Mae's frontend. Google sign-in and Google Classroom linking are separate future features; neither is implemented in M1.

## Local development

Use the existing pnpm package manager and lockfile. The baseline uses Next 16.4.3 and React 19.3.0. M1 adds Supabase JS 2.119.0, SSR 0.12.7, and server-only 0.0.1.

1. Run `pnpm install --frozen-lockfile`.
2. Copy `.env.example` to ignored `.env.local` and fill the URL and publishable API key from the designated development project.
3. Set `NEXT_PUBLIC_SITE_URL` to the exact browser origin. This machine uses `http://127.0.0.1:3444` because Windows reserves ports 2926 through 3225.
4. Run `pnpm dev` and open `/sign-in`.
5. Use `/register` to request a student account. Open the confirmation email in the browser where registration started.

The manifest's packageManager is `pnpm@12.16.1`; this session's available pnpm was 11.25.0 and accepted the frozen lockfile. No package-manager or global tool upgrade was performed. `next.config.ts` disables Next's automatic agent-rule file generation, keeping development runs from rewriting repository instructions.

## Authentication boundaries

`src/lib/supabase/client.ts` creates a browser client using only public project configuration. `server.ts` creates a fresh cookie-backed server client per request. Application requests never use a service-role key.

`src/proxy.ts` refreshes sessions through `getClaims`, forwards updated cookies to the server render and browser, and redirects anonymous student requests. Private responses are marked no-store. The student layout and connect layout separately call `requireStudent`, which validates identity through Auth's `getUser`. `/api/me` independently validates identity and returns a consistent 401 envelope when unauthenticated. Proxy checks alone do not authorize data operations.

Server actions in `src/server/auth/actions.ts` validate form input and call Supabase for sign-in, registration, recovery, password update, and local-session sign-out. Next's built-in Server Action origin checks remain enabled. Return destinations use a local student-route allowlist. No arbitrary external return URL is accepted. Passwords are never logged or returned to the browser.

The server reads the authenticated student's profile using the publishable client and the student's own cookies. A client identity context contains display fields only. Missing profile names fall back to authenticated email identity. Academic stores retain sample coursework; no task persistence or task API was added.

## Email configuration and limits

The Kyu development project is `cfabhdbbbwutzgjuplps` in QCU organization `rxwducmtjlziuowtwiuv`, Singapore. Its Supabase dashboard is [Kyu](https://supabase.com/dashboard/project/cfabhdbbbwutzgjuplps).

Configured through CLI:

- Email confirmation is required. Password minimum is 12 characters. Refresh-token rotation is enabled.
- Existing TOTP enrollment and verification stay enabled. No OAuth provider was activated.
- Site URL is `http://127.0.0.1:3444`; local callback allowlists cover `localhost:3444/auth/**` and `127.0.0.1:3444/auth/**` for development only.
- Recovery uses secure password changes. The UI accepts 12 to 128 characters and requires a validated authenticated session for updates.

The project's free default email service rejected custom templates. It retains the default confirmation/recovery templates. `/auth/callback` exchanges the PKCE code and requires the initiating browser's verifier cookie. The callback implements an actionable sign-in error for invalid exchanges. Generated token-hash tests verify consumed-link rejection; delivered PKCE links, actual expiry, and different-browser behavior remain unverified. `/auth/confirm` supports verified token-hash links for an approved future custom template and isolated tests. Optional template examples are in `supabase/templates`; they are not active remote configuration.

Default email service recipient/rate restrictions apply. Real signup-email and recovery-email delivery require an eligible recipient or an owner-configured SMTP provider. This run's generated links prove Auth and the token-hash handler, not inbox delivery or the default template's PKCE round trip. Expiry and different-browser error handling are implemented but have not been exercised with delivered mail. Do not disable confirmation to work around delivery restrictions. Custom SMTP credentials and any paid plan changes require separate owner configuration/authorization.

## Database contracts

Migration `20261107143000_m1_foundation.sql` creates eleven public tables with RLS and explicit API grants:

| Tables | Authenticated student access |
| --- | --- |
| `profiles` | Read own row; update only name, timezone, onboarding fields. User ID and timestamps are not writable. |
| `academic_items` | Read own rows; insert/update/delete own personal or imported `personal_task` records under RLS. Provider-owned rows are read-only. |
| `personal_task_states` | Read/write own canonical item progress. Composite foreign keys require item ownership. This is a schema contract for Leah. |
| `connected_accounts`, `courses`, `resource_links`, `sync_runs`, `activity_events` | Read own rows only. Provider metadata cannot be asserted by a student. |
| `submission_attempts`, `submission_resources`, `provider_submissions` | Read own rows only. No student writes to official outcomes or operation history. |

Every update policy checks both old and new ownership. Composite owner/provider/account foreign keys prevent cross-user or mismatched provider relationships. Unique provider/account/external IDs retain canonical identity. `profiles` is created by a restricted auth-user trigger with a fixed empty search path. Trigger functions grant no execution to public, anon, or authenticated roles. New exposed tables require explicit grants under current Supabase defaults.

The migration stores no OAuth tokens, file bytes, or privileged keys. Future provider credentials belong in server-only restricted storage; `connected_accounts` stores only account identity, scopes, status, and freshness. Future privileged provider writers need explicitly reviewed grants and ownership checks. M1 exposes no privileged provider-write endpoint.

`academic_items` and `personal_task_states` are the normalized task contract. No competing task table was introduced. The current schema reserves manual items without provider-course association; Leah can extend that contract through a reviewed migration when her M2 module requires it. Personal Tasks CRUD, endpoints, services, edit/delete behavior, imports, and Zustand persistence remain Leah's work. Provider capability caches and add-on-specific tables are deferred until a provider implementation needs them.

## Future backend modules

Create server clients through the shared server utility. Validate a user with `getUser` or `requireStudent` in each independently callable server boundary. Do not trust `getSession` user contents for authorization. Use the user's own client and RLS. Derive the owner from the authenticated identity; never accept a request's user ID as authority.

Use generated `src/types/database.ts` types and the record aliases in `src/types/backend.ts`. Regenerate after migrations with `supabase gen types typescript --linked --schema public`. PostgreSQL constraint strings still require boundary validation in request handlers; generated types do not validate untrusted payloads.

`src/server/http.ts` returns `{ ok: true, data }` or `{ ok: false, error: { code, message } }` with no-store headers. Keep errors safe; do not return raw database details or secret configuration. `/api/me` demonstrates this convention without adding an out-of-scope academic CRUD endpoint.

## Submission safety

M1 always returns `canSubmit: false`. Missing capabilities and supplied available capabilities fail closed. Demo fixtures cannot authorize live operations. The submission panel retains its existing container and fallback styling while removing fake transfers, random receipt IDs, and official-success timers.

`unverifiedPresentation` separates demo, pending, failed, and unsupported states. None can produce an official receipt. Existing official-state and transfer-stage types remain contracts for later work, not proof of provider integration. Official verified outcomes require a future server-authorized provider readback. No file upload, turnIn, Graph submit, or provider orchestration is implemented.

## Verification commands

Run `pnpm test`, `pnpm typecheck`, `pnpm lint`, and `pnpm build`. Unit contracts use Node 22's native TypeScript stripping; no new test-runner dependency is required. See `M1_EXECPLAN.md` for baseline failures and actual results.

Run transactional two-identity schema checks with `supabase db query --linked --file supabase/tests/m1_rls.sql`. They create synthetic auth/database fixtures and roll back the transaction. Never run a remote reset to verify this migration.

`scripts/verify-live.mjs` is an explicit Kyu-only integration script. It requires `KYU_TEST_REMOTE=cfabhdbbbwutzgjuplps`, ignored `.env.local`, and an ignored `.env.test.local` containing `SUPABASE_TEST_SERVICE_ROLE_KEY` supplied through the approved project CLI login. That credential is used only in the test process to generate synthetic account links without sending email. It never enters application requests or browser bundles.

The script retains run-owned test IDs/credentials in ignored `docs/evidence/local/auth-fixture.json` for the bounded browser packet. `--cleanup` first verifies each recorded ID, email prefix, and run marker, then deletes only those test accounts and cascading profiles. Do not run another setup over an existing fixture. Remove expired local test credentials after cleanup. Screenshots, tokens, and raw local evidence are excluded from Git.

## Review and release boundary

This branch derives from `UI-UX-Version-1`, while main is documented by the supplied prompt as a documentation baseline. Compare any future proposed main merge against the actual current remote before proceeding; its diff may include Mae's entire frontend plus M1. No PR, push, merge, release, or deployment is performed by this packet.

The canonical M1 acceptance and remaining items are recorded in `M1_EXECPLAN.md`. A passing build or generated-link test does not establish mail delivery, real provider integration, owner visual approval, or a production release.

## Resume actual email acceptance after November 9

The current M3A execution record owns the resumed observations. Use `http://127.0.0.1:3444` throughout one browser context. Next's loopback normalization previously changed callback redirects to `localhost`; the corrected callbacks use `NEXT_PUBLIC_SITE_URL`. Keep the default email template and email confirmation enabled. Check Supabase Authentication > URL Configuration for the exact configured local origin and callback destinations before requesting another delivered link.

Actual signup and recovery messages arrived during this run, but a fresh corrected-origin recovery request returned an unavailable-or-rate-limited response. That generic application message does not prove the exact provider cause. Supabase's [default SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp) currently limits delivery to organization-team addresses and two messages per hour. Do not blindly resend or replace actual delivery with an admin-generated token.

After the provider window permits another request, start at the exact origin, request one fresh recovery message, and open its delivered link in the same browser. Verify the password-update page, submit a private fresh password, then test new-password login, old-password denial, reload and logout. A regular authenticated password change is maintenance, not proof of that recovery callback. First-time signup PKCE acceptance still needs a separately authorized unused test identity; the already confirmed account is not a fresh signup fixture. Do not delete or reset it to manufacture that evidence.

If owner-controlled custom SMTP is needed, first obtain approval for that provider-level configuration. The owner selects an existing SMTP service and validated sender/domain, then supplies its host, port, username and password directly in Kyu's Authentication email/SMTP settings. Keep confirmation, password policy and secure account-change controls enabled. Verify sender-domain records and provider delivery logs, preserve the exact callback configuration, and repeat the real browser flow. Do not purchase a service, invite organization members to bypass restrictions, paste SMTP credentials into chat, or change settings merely to force a passing result.
