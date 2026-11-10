# Kyu M1+M2 verification

Workspace: C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-M2 on feat/m1-m2-integrated-owner. Keep original Mae UI and M3A worktrees unchanged. [Run packet](M2_RUN_PACKET.md) and [ExecPlan](M2_EXECPLAN.md) bind authority.

## Deterministic checks

Run node scripts/verify-m2.mjs. It serializes contracts, PostgreSQL-WASM migration/RLS tests, TypeScript, current-UI lint comparison, production build and private-value browser/source scan. Logs and source manifests stay in ignored docs/evidence/local/m2. These checks are not browser or hosted acceptance. Scripts retain Mae's existing lint exclusion; application/test/config findings are compared to UI18f4ed2.

## Local app and real development backend

Use existing ignored .env.local targeting cfabhdbbbwutzgjuplps and exact origin http://127.0.0.1:3444. Never expose server keys. Run pnpm dev (or node node_modules/next/dist/bin/next dev --hostname127.0.0.1 --port3444 with arguments separated). Wait for real readiness and a successful /sign-in response; do not restart slow compilation blindly. Only one server in this checkout.

M2 migration was separately approved/applied; verify ledger before any retry. Never reapply existing migration files. The normal direct database transport timed out, so reviewed Management API SQL+ledger wrapper was used. See [migration review](M2_MIGRATION_REVIEW.md).

Explicitly create run-owned private QA identities with node scripts/verify-m2-live.mjs setup cfabhdbbbwutzgjuplps. Their random credentials are saved only in ignored auth-fixture.json. Admin-confirmed fixtures do not prove inbox delivery or default PKCE. No SMTP/confirmation settings are changed. Resume existing fixtures after verifying project/run markers; do not blindly create duplicates.

With the app ready, run node scripts/verify-m2-live.mjs http cfabhdbbbwutzgjuplps. It verifies live Auth, API owner/origin guards, real inserts/edits/timestamps, two-user RLS, retry/stale versions, strict progress constraints, deletion/cascades and no provider submissions. It deletes only its own scratch task. It retains QA identities for bounded graphical acceptance; do not remove unrelated users or records.

## Graphical acceptance

All browser/app interaction goes only to GPT-6.1 Terra Medium through explicit packets; primary owns code corrections. Use Edge or the available controlled browser. Never print passwords, cookies, server keys or email callback query values. Capture after token URLs are consumed and the password field is masked.

- Anonymous Home redirects to real sign-in. Invalid credentials cannot enter. Valid QA A identity appears in Settings. Refresh retains session. Sign-out rejects later protected reads.
- Add task from My Work. Choose title/notes/due date/priority, no course when none are real. A successful save closes the sheet and supplies a DB UUID. Read back row/state through primary.
- Confirm same record in Home, Next Up, My Work, Calendar/current Manila date and personal detail. Complete/reopen with one click; inspect completed_at and refresh.
- Edit all supported fields, save and reload. Open two tabs to induce version conflict; use explicit Reload saved version and review before retry.
- Switch to QA B. A task is absent and its direct detail URL is unavailable. Keep an old A tab to verify account-change clearing and denial of stale-owner writes.
- Return to A and delete with confirmation. Verify row/state/link deletion and no provider receipt or submission.
- Desktop/mobile and light/dark checks preserve Mae's layout, themes, folder colors and mobile navigation. Inspect loading, empty, errors, focus and long content. Sample external data remains labeled.

Actual signup/recovery delivered PKCE must use an owner-controlled eligible inbox and initiating browser. No repeat email requests after rate/recipient denial. Record provider blockage separately and continue independent M2 proof. Generated links and admin-confirmed users cannot close that gate.

Preserve source identity, screenshots and sanitized database receipts; raw private data stays ignored. A screenshot alone does not prove a database insert, and a passing SQL test does not prove the rendered flow.
