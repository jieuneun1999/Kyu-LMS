# Codex handoff — Kyu and CourseBridge after M-STAB-6 and CourseBridge final onboarding

Written by Claude Code on November 29, 2026. Read this before changing anything. It supersedes the open-items list in `KYU_M_STAB_6_LOCAL_ACCEPTANCE.md` and builds on `KYU_COURSEBRIDGE_FINAL_ACCEPTANCE.md`.

## 1. Where things stand

| Item | Value |
| --- | --- |
| Repository | `jieuneun1999/Initial-Centralized-LMS` |
| Branch | `Kyu-stabilization`. Work on it or a branch from it. Do not restart from `main` |
| Tip at handoff | The commit that adds this file. It sits on `d77889b` and `2ace3ed` (CourseBridge onboarding) and Codex's `d30f173` (study chat and Classroom posting) |
| Local checkouts | `Projects/LMS-kyu-stabilization` tracks `Kyu-stabilization`. Claude's worktree `Projects/LMS/.claude/worktrees/markdown-setup-check-5bd700` runs the local servers |
| Hosted Supabase | `cfabhdbbbwutzgjuplps`. The Kyu ledger is at `20261128160000`; the CourseBridge ledger is at `20261128120000` |
| Not applied | `supabase/migrations/20261128170000_classroom_teacher_post_requests.sql`. Kyu teacher posting to Classroom needs it |
| Production | Azure and Cloudflare still run older builds. Nothing from this branch is deployed |
| Verdicts | M-STAB-6 `DEMO_READY_WITH_EXTERNAL_BLOCKERS`. CourseBridge `COURSEBRIDGE_LOCAL_E2E_VERIFIED` |

### What already works locally (verified in a browser on real accounts)

- Google Classroom sync, student turn-in from Kyu, teacher posting (needs `170000` hosted), and teachers-only course knowledge.
- The unified Learn, Practice and Plan assistant (Codex), on DeepSeek primary through local n8n.
- CourseBridge:
  - Sign in or Create account from Kyu, with an optional class code and recovery from a bad code or a duplicate email.
  - Consent that shows the student, with Switch account. Joining classes from Kyu under `enrollments.write`, with a one-time permission step for older grants.
  - Automatic sync, about 60 s for active users. The empty state, expired-request and cancel handling.
  - The full turn-in, teacher return and feedback round trip.
- The post-sign-up page `/connect` offers Google and CourseBridge. Both return to `/connect` when started there, and to Settings when started in Settings.
- Identity-free funnel logging. Each CourseBridge step writes one `{"event":"coursebridge_connect", ...}` line to the Kyu server log.

## 2. Ground rules

1. **One writer.** Codex owns the next packet. Claude has stopped writing to this branch. Do not run two writers on the same checkout.
2. **Protected actions need the owner's explicit approval:**
   - hosted migrations;
   - Azure, Cloudflare or n8n production changes;
   - SMTP or Google Cloud changes;
   - activating extra hosted workers;
   - deleting or resetting accounts, classes or embeddings;
   - billing, paid transcription, merging into `main`, or force-pushing.
3. **Secrets.** Never print, log or commit them: `.env.local` values, the CourseBridge seed password, tokens, cookies. Test passwords for the three new CourseBridge students are in the git-ignored `docs/evidence/local/coursebridge-final/test-accounts.local.md`.
4. **Owner sign-in.** If a step needs the owner's own sign-in, such as Brian's Kyu account or the seeded CourseBridge teacher and Alex, open the page and ask the owner to sign in. Do not extract browser credentials.
5. **Record your work.** Update `state.md`, add an acceptance doc and a checkpoint under `checkpoints/`, and push fast-forward only.

## 3. Run the local environment

All launchers live in the git-ignored `docs/evidence/local/m-stab-6/` of the worktree that holds `.env.local`. Copy them, and `.env.local` together with `coursebridge/.env.local`, if you work from another checkout.

| Service | Command (PowerShell, repository root) | Port |
| --- | --- | --- |
| n8n | `docs/evidence/local/m-stab-6/start-n8n.ps1` | `15678`, broker `15679` |
| Kyu | `npm run build`, then `docs/evidence/local/m-stab-6/start-local.ps1 -App kyu` | `3444` |
| CourseBridge | `cd coursebridge; npm run build`, then `start-local.ps1 -App coursebridge` | `3555` |
| Scheduler | `docs/evidence/local/m-stab-6/start-scheduler.ps1` (log in `scheduler.log`) | none |
| Knowledge worker | `docs/evidence/local/m-stab-6/start-knowledge-worker.ps1`, only when you need embedding | none |

Host traps:

- Windows reserves TCP ports 5677–5776 on this machine. That is why n8n runs on 15678 with the broker on 15679.
- Always do a clean build (`rm -rf .next` first). Incremental builds crash on this disk.
- Stop the server before rebuilding, because the build replaces `.next/standalone`.
- The local Kyu build needs `KYU_GOOGLE_CLASSROOM_PACKAGED_LOOPBACK=true` and `GOOGLE_CLASSROOM_SUBMISSIONS_ENABLED=true`. Both are set in `.env.local`.
- `start-local.ps1` forces `KYU_LECTURE_STT_ENABLED=false`, so paid transcription stays off.
- Supabase Auth allows `http://127.0.0.1:3444/**` as a redirect URL. Add the Azure origin before rolling out.
- The Codex acceptance driver processes (`kyu-acceptance-driver.js` and others) were stopped on the owner's instruction. They issued stray "manual" syncs that pushed the scheduler to 5 minutes. Do not leave browser drivers running after a session.

## 4. Verification commands

Run all of these before you report success, and report the actual output.

```powershell
npm test                      # Kyu contracts (173 at handoff)
npm run test:db               # Kyu database, every migration on PGlite (63)
npm run test:lecture          # lecture contracts and database (6 + 5). The FFmpeg test can time out under parallel load; rerun it alone
npx tsc --noEmit
npm run lint                  # one existing warning in tests/database/mai-knowledge.test.mjs
cd coursebridge; npm test     # 34 pass, 2 skipped without COURSEBRIDGE_TEST_DATABASE_URL
cd coursebridge; npx tsc --noEmit; npm run lint
```

## 5. Work packets, in order

Each packet ends in something the owner can run.

### P1. New-account check on `/connect` (FAST, owner present)

1. Ask the owner to sign into Kyu with a fresh account that has no CourseBridge connection.
2. On `http://127.0.0.1:3444/connect`, run CourseBridge, then Create account, then Allow. Confirm you land back on `/connect` showing "Connected", and that the server log shows `start` followed by `callback` with `returnTo: connect`.
3. Do the same with Google Classroom, then Connect. Confirm Google returns to `/connect`.

**Done when:** both providers return to `/connect` in the browser, with screenshots.

### P2. Academic catalogue cleanup (GUARDED, owner approval required)

The owner plans to reorganize the Google Classroom and CourseBridge classes. Agree the exact list with the owner first.

1. Remove the CourseBridge acceptance content: class `KYU-CB-ACC` (code `97MCB3`, ID `760e2466-a8f5-4afa-8a1c-4612100ba514`) and its assignment, announcement, material and submission, plus students Kyu Onboard C, D and E. The queued "Onboarding Guide" ingestion job goes with it.
2. Keep separate provider identities. Do not merge courses by title.
3. Back up anything you delete, as was done with `lesson-knowledge-backup.json`.

**Done when:** each student's Kyu workspace shows only the intended classes, with database readbacks before and after.

### P3. Final AI assistant acceptance (STANDARD, after P2)

1. Run the M-STAB-6 chat script in at least two Google courses and two CourseBridge courses on the cleaned catalogue.
2. Fix what Codex saw in OOP: replies that left dangling "source" wording, and replies that changed the exercise example partway through.
3. Prove the Gemini 3.5 Flash fallback on a real generation. The earlier forced-failure test got a 404 before generation.
4. Do not change models, chunking or retrieval unless a reproduced defect needs it. Keep the owner's OpenRouter balance in mind, which was about $3; keep replies short.

**Done when:** a transcript table for each course, plus a fallback receipt that names the model.

### P4. Teacher dashboard and grades (STANDARD, then GUARDED for the migration)

1. Get the approved design from the owner. Codex could not open `https://claude.ai/artifact/TVKoQcvGKtWAHRRyBFR58S`. It specifies a teacher Home with a class list, then Class, then Assignment, with only Submitted, Not submitted and Graded, and one Send grade action. Build it in Mae's theme; it is teacher-only.
2. Classroom grades use `assignedGrade` on Kyu-posted coursework, which is associated with the developer project. Read the grade back after setting it.
3. CourseBridge has no numeric grade; grades currently go in the feedback text. A structured grade needs a CourseBridge migration plus a Kyu mapping. Propose it and wait for approval before applying it hosted.

**Done when:** a teacher grades from Kyu, the student sees the grade, and both providers read it back.

### P5. Azure rollout (CRITICAL, owner approval at each step)

Follow `docs/acceptance/KYU_STABILIZATION_DEPLOYMENT_MANIFEST.md`, adding these:

1. Apply `20261128170000` hosted after a PGlite rehearsal and readback.
2. Deploy Kyu and CourseBridge from the same commit, with server and static assets together.
3. Apply the local n8n workflow (`n8n/kyu-ai-assistant.deepseek-local.json`) to Azure n8n.
4. Install the scheduler with `--loop --concurrency=4` on Azure, then stop the local one.
5. Replace the old Azure knowledge timer (it still runs the old worker with `--sync-first`), and retire the old public build.
6. Add the Azure origin to the Supabase redirect URLs. Consider turning on leaked-password protection.

**Done when:** the public URLs pass the P1 and P3 smoke checks, with the rollback path written down.

### P6. Smaller items

- The To-dos footnote about the personal checklist, and the Home greeting word break at narrow widths.
- CourseBridge password reset needs mail delivery, so it is blocked on an SMTP decision. The current recovery path is an operator reset with the seed tooling.
- Run the CourseBridge native PostgreSQL tests on a machine with `COURSEBRIDGE_TEST_DATABASE_URL`.

## 6. Where to look

| Topic | File |
| --- | --- |
| CourseBridge onboarding evidence | `docs/acceptance/KYU_COURSEBRIDGE_FINAL_ACCEPTANCE.md`, screenshots in `docs/evidence/local/coursebridge-final/` |
| M-STAB-6 evidence and the Codex continuation | `docs/acceptance/KYU_M_STAB_6_LOCAL_ACCEPTANCE.md` |
| Deployment order and rollback | `docs/acceptance/KYU_STABILIZATION_DEPLOYMENT_MANIFEST.md` |
| Checkpoints | `checkpoints/checkpoint-KYU-COURSEBRIDGE-FINAL.md`, `checkpoints/checkpoint-KYU-M-STAB-6.md` |
| CourseBridge connect and join | `src/server/integrations/simulated-lms/{connection,enrollment,client,config}.ts`, `src/app/api/connections/simulated-lms/*`, `src/components/molecules/simulated-lms-*.tsx` |
| CourseBridge server side | `coursebridge/src/app/{login,register,oauth/authorize}`, `coursebridge/src/app/api/v1/enrollments`, `coursebridge/src/server/{auth,student}.ts` |
| Sync cadence and scheduler | `src/server/sync/service.ts`, `scripts/academic-sync-worker.mjs` |

## Codex functional implementation continuation

Continue from the [functional checkpoint](../../checkpoints/checkpoint-KYU-FINAL-FUNCTIONAL-IMPLEMENTATION.md) and [execution plan](../KYU_FINAL_FUNCTIONAL_EXECPLAN.md). The signed-in onboarding account already had both providers connected. The current-source preview can demonstrate the shared join dialog and provider fallback. Native enrollment and grading remain gated on the listed migrations, approved test fixtures, and the approved Teaching layout.
| Return-to-start for both providers | `kyu_google_return` and `kyu_simulated_lms_return` cookies, set in each provider's `authorize` route and read in its `callback` |
