# Kyu M1 execution record

Latest continuity record: [November 8 checkpoint](checkpoints/M1_2026-11-08.md). The owner subsequently authorized pushing this branch and updating PROJECT MANAGEMENT LMS through Alagad ni Mae, while deferring real-account testing. Those specific follow-up actions supersede the original packet's no-push/no-external-update boundary; PR, merge, deployment, and new feature work remain closed.

## Run packet

Owner request on November 7, 2026 authorizes the supplied M1 implementation prompt, a local development branch and reviewable commits, Supabase CLI use, and creation/configuration of a development project named Kyu in organization QCU. This is the GUARDED strategy and scope approval for authentication and database ownership work. No production deployment, merge, push, PR, provider OAuth, or external student communication is authorized. The explicit instruction not to create a PR yet controls.

- Workspace: `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS`, remote `jieuneun1999/Initial-Centralized-LMS`.
- Baseline: `origin/UI-UX-Version-1`, `ab184ec77ae23eb70b0ca38ed2ae8dc1a443cf59`. Empty launcher directory cloned without changing the parent Knowledgebase repository.
- Branch: `feat/m1-supabase-foundation`. Preserve original frontend and main.
- Scope: email/password auth, confirmation/recovery, cookie refresh, protected student routes, actual identity, normalized M1 schema and RLS, backend contracts, fail-closed demo submission semantics.
- Exclusions: Leah's Personal Tasks CRUD/services/endpoints/persistence, M2/M3, provider integration, redesign, deployment.
- Topology: primary Sol is the only code writer. User explicitly assigns all computer use to Terra High with specific bounded packets. One bounded independent read-only review is allowed by the applicable guarded policy. No nested agents, panels, or worktrees.
- Resources: only new Kyu development database. No unrelated project data. CLI's existing approved login may be used; secrets remain in ignored local files and never in evidence.
- Verification: frozen-lockfile baseline install, tsc/lint/build before and after; focused auth/redirect/submission tests; transactional database isolation tests with two identities; real auth/API/local browser checks; desktop/mobile before/after inspection. No existing project verification skill, canonical state, packet, or ExecPlan was found in the cloned repository.
- Repair budget: four attempts per failing slice; at most two attempts on one hypothesis without new evidence; one independent review and one correction/recheck.
- Recovery: stop local processes and preserve branch; migrations are additive on a new development project. Do not reset/drop databases or delete external users/data without a specifically bounded test cleanup contract.
- Stop at unexpected existing Kyu data, billing requirement, missing authentication, authority conflict, or budget exhaustion. Finish independent local work first.
- Expected result: DEMO_READY_IN_SANDBOX only after real M1 checks; otherwise list failed or unavailable acceptance individually.

## Method and instruction evidence

Loaded canonical Manual risk/envelope/protected-action/acceptance sections, Workflow work-item/guarded/verification sections, Model Routing role/packet/topology sections and Craft discovery/adaptation/architecture/UI/verification sections. Loaded installed Pstack `poteto-mode` 1.20.0 completely in a dedicated call, then `figure-it-out`, the Feature playbook in its own call, `how`, `architect`, provider dispatch and Codex tool mapping, TypeScript, Model the Domain, Type System Discipline, Prove It Works, Unslop and Show Me Your Work. Impeccable selected for auth-form continuity only; incumbent visuals govern.

Adaptation: Craft's one-owner rule replaces default implementation delegation and design panels. Primary compares server actions versus route handlers locally; no automatic forge actions. Existing v1.1 product/engineering contracts and visual v1.0 remain controlling. Skill loading is separate from application and tests below.

## Work list

- [x] Read the Principles section of poteto-mode.
- [x] Phase A: Frame.
- [x] Ground. Existing sign-in navigates without auth; student layout renders AppShell unguarded; Zustand contains demo academic data; submission timers fabricate receipts.
- [x] Phase B: Design the workflow.
- [x] Phase C: Run the loop.
- [x] Capture baseline checks and actual desktop/mobile rendering.
- [x] Create Kyu, prepare migration/security test before applying it, verify two-user isolation.
- [x] Implement Supabase clients, proxy, authenticated server boundary, email auth and identity context.
- [x] Connect existing sign-in, add matching register/recovery/update routes, preserve shell.
- [x] Replace simulated official receipt path with explicit unsupported/demo contract and tests.
- [x] Run affected checks, real auth and browser paths, review and reconcile source-bound evidence.
- [x] Phase D: Keep the audit trail. Decisions and evidence stay in this record.
- [x] Phase E: Verify and hand back with explicit acceptance limits.
- [ ] Complete delivered registration/recovery email and default-template PKCE round trips with an eligible recipient or custom SMTP.

## Throughput checkpoint

- Blocking first steps: authority, clean source branch, baseline install/checks and live Supabase readiness before changes.
- Independent workstreams: CLI project provisioning can run alongside read-only frontend inspection; code writes remain sequential.
- Shared mutable state: one writer owns repository; Terra owns only browser interaction and explicitly assigned evidence output.
- Smallest safe decomposition: database/security, auth, UI wiring, submission contract, whole-path verification. One writer keeps auth and schema contracts consistent.

## Architecture decision

Use cookie-based SSR clients and Next.js server actions for form mutations. Server actions provide framework origin validation and integrate redirects/revalidation without a second JSON auth transport. A separate route-handler auth API would duplicate form/error handling. Callback/confirmation remain GET handlers with safe destinations. Proxy refreshes cookies; every protected server boundary independently validates user identity with `getUser`, so proxy alone is not authorization. A server-loaded identity context exposes only display fields. No service-role client in app requests.

Database rows retain `academic_items` plus `personal_task_states`; composite owner foreign keys prevent cross-user relationships. Provider and operation metadata are student-readable but server-write-only, preventing students from asserting connection scopes or official outcomes. Personal schema contracts are reserved for Leah; no task business implementation.

## Observations and acceptance evidence

- Repository baseline and branch creation verified with Git. Parent dirty work remains untouched.
- CLI 2.114.0 uses `orgs`, not the older `organizations` command. Official current CLI docs confirmed the installed command.
- QCU organization `rxwducmtjlziuowtwiuv` identified through existing CLI login. No Kyu project existed before this run.
- Baseline dependency install completed with the committed pnpm lockfile in about twelve minutes. Actual available pnpm was 11.25.0; manifest specifies 12.16.1. The manifest's package-manager field and baseline dependencies were preserved.
- CU-01 assigned to native `gpt-6.1-terra` at high for read-only dashboard readiness. No code ownership delegated.

## Final implementation and verification, November 8 Manila

Overall M1 acceptance remains **FAILED_ACCEPTANCE** solely for unexercised delivered-email registration/recovery and default-template PKCE round trips. The local authenticated application paths below are verified. This is not a release, deployment, merge, or owner visual approval.

| Check | Actual result and boundary |
| --- | --- |
| Baseline install | `pnpm install --frozen-lockfile` exit 0. Baseline TypeScript and production build exit 0 before frontend implementation. |
| Baseline lint prerequisite | First attempt could not load `@eslint-community/eslint-utils`. Its installed directory lacked package files. Frozen/offline reinstall did not repair it; fetched the exact locked 4.10.1 archive, verified its SHA-512 against lockfile, and restored only that generated dependency directory. No dependency version change or source rule suppression. |
| Final lint comparison | `node scripts/verify-lint-baseline.mjs` exit 0. Original `ab184ec` source and current source both have four errors and fifteen warnings. No added findings matched by path, rule, severity, message heading and actual source line. Full `eslint .` remains exit 1. Existing errors are Home's effect state update, AI drawer's Date.now render call, personal-task-sheet immutability, and use-media-query's effect state update. They were preserved within the frontend/task scope boundary. |
| Deterministic contracts | `pnpm test` exit 0, five tests. The demo-submission test failed before the fix on Google's `canSubmit: true`, then passed after. Redirect allowlist, credential validation, unsupported/unknown capability and simulated/pending receipt denial pass. |
| TypeScript | `pnpm typecheck` exit 0 on implemented source. |
| Production build | Final `pnpm build` exit 0 with 17 routes and Next.js Proxy. |
| Dependency audit | `pnpm audit --prod --json` exit 0, zero known reported vulnerabilities. This is an advisory snapshot, not proof of complete security. |
| Schema | Migration `20261107143000_m1_foundation.sql` applied through `supabase db push`; migration history read back as `20261107143000`. Push succeeded with an optional migration-catalog Docker-cache warning; Docker was not started. |
| RLS | `supabase db query --linked --file supabase/tests/m1_rls.sql --output json` exit 0, repeated on final schema. Eleven tables protected; two distinct transactional Auth identities; own reads/allowed writes, cross-user denial, owner reassignment denial, composite FK enforcement, and official-state write protection. SQL fixtures rolled back. |
| Live Auth and Data API | `scripts/verify-live.mjs` produced fifteen successful checks using two synthetic users and generated links. Confirmation required, token-hash verification, valid/invalid sign-in, cookie persistence over requests, explicit refresh, dashboard access, profile identity, cross-user profile denial, recovery session, consumed-token rejection, sign-out and forged-cookie rejection. Email transport and PKCE email callback were not exercised. |
| Browser auth | Terra High CU-03 observed anonymous redirect, invalid-password error, valid sign-in, refresh persistence, all four destinations, matching account identity, sign-out and subsequent protected redirect. No mail sent by browser tests. |
| Password update | Terra High CU-04 submitted the actual form, observed success redirect/notice, signed in with the new password, and signed out. Old-password rejection was not checked because the worker replaced the stored synthetic password before retaining the old value. |
| Visual preservation | Terra High captured before/after at 1440x900 and 390x844; primary inspected after images. Same sign-in card, shell, cards, fonts, spacing and mobile navigation. Supporting forms use the existing design. No global CSS, Tailwind tokens or public assets changed. This is a bounded continuity review, not owner art approval or a WCAG audit. |
| Submission actual page | Browser found an old explanatory promise about live turn-in. Primary replaced it with M1 demo/unavailable wording; Terra confirmed fresh detail page contains no Submit control or official receipt. Fresh detail and signed-out navigation had zero console errors. Earlier stale HMR/context errors occurred during implementation/restart, not the final fresh paths. |
| Impeccable | Context loader allowed scoped incumbent refinement. Complete main skill and selected harden/craft-floor references read. Mechanical detector over changed UI returned `[]`, exit 0. No global hook or skill update. |
| Independent review | `gpt-6.1-terra` high REV-01 plus one bounded recheck found no material specification or application-security defect. Review was read-only source assessment, not independent execution of live tests. It identified evidence overclaims and cleanup retry behavior; docs were qualified and cleanup made safe for already-absent run-owned users. One new platform-constraint comment retained; no MUST KILL findings. |
| Cleanup | `scripts/verify-live.mjs --cleanup` exit 0. Both exact recorded test users deleted after project/ID/email/run checks; Auth API readback returned 404. Fixture credential file and local privileged test-key file removed. Actual app project configuration and ignored database credential remain local. |
| Remote branch boundary | `origin/UI-UX-Version-1` remains `ab184ec`. `origin/main` fetched and read at `d0ee0cd`, containing README and docs only. Frontend baseline already adds 109 paths versus main before M1. A future main PR must disclose both frontend baseline and M1. No PR, push or merge performed. |

Sanitized local receipts live in ignored `docs/evidence/local/live-auth-results.json`, `rls-results.json`, `lint-comparison.json`, `dependency-audit.json`, `impeccable-detect.json`, and `verification-source.json`. Before/after PNGs are local evidence. Baseline sign-in contains a prefilled address and must not be published automatically.

Final code/config/test input digest is `4e0bdb1122c8b3fece7e2a0e774133537f4aa6fed49300f02cc6c9da000557fe` across 136 source inputs, with base `ab184ec`. The source manifest excludes docs and generated evidence. It describes the exercised dirty candidate; local commits below preserve that candidate rather than claiming the baseline SHA itself passed M1 checks.

## Decision trail and deviations

| Decision | Reason and evidence | Outcome |
| --- | --- | --- |
| Use one writer and bounded Terra computer packets | Owner's direct instruction and Craft topology override Pstack's default feature delegation/panels. CU-01, CU-02, CU-03, CU-04; REV-01 source-only. | No nested agents or worktrees. |
| Use token-hash links only for isolated tests | Free default email service rejected template modification. Kept confirmation enabled and retained default templates; `/auth/callback` implements normal PKCE, `/auth/confirm` supports future custom templates and generated test links. | Generated-link evidence is separated from mail delivery. |
| Preserve security defaults while configuring development | Generated CLI config initially differed from remote TOTP defaults; restored TOTP enrollment/verification immediately. Final config retains confirmation, rotation, secure password change and twelve-character minimum. | No essential control disabled for testing. |
| Use port 3444 | Initial ports 3000 and 3107 failed with EACCES. Read-only Windows exclusions showed reserved 2926-3225; ephemeral bind and actual Next readiness confirmed 3444. | Updated local origin and remote development callback URLs without changing system configuration. |
| Retain baseline lint defects | Source comparison proves four errors and fifteen warnings predate M1. Leah's task sheet is outside this packet. | Full lint failure disclosed, no suppressions or unrelated repairs. |
| Remove simulated receipt path | Model the Domain separates unverified demo/pending states; Prove It Works used red-before contracts and actual browser evidence. | No timed/random official receipt or enabled M1 native submission. |
| Preserve generated instruction boundary | Next dev created a root AGENTS.md; inspected it and the installed version-matched Next docs, set local `agentRules: false`, and removed only that run-generated file. | No owner instruction or global configuration overwritten. |

## Remaining work and handoff

- Configure an approved custom SMTP provider or use an eligible default-service recipient, then test actual `/register` email confirmation and `/forgot-password` email recovery through `/auth/callback` in the initiating browser. No SMTP credentials or paid plan change were invented. An optional public Auth-settings read timed out; no result was inferred from its null output.
- Test delivered-link expiry/different-browser behavior and old-password rejection when closing the email acceptance gap. UI form and generated-link tests do not establish those outcomes.
- Review/repair inherited lint issues separately if the owner releases that scope. Current M1 source introduces no matched findings.
- Leah retains all M2 task CRUD, endpoints, business logic, persistence, edit/delete synchronization and import work. Provider OAuth/linking/sync/submission, Google authentication, AI backend and M3 remain unimplemented.
- Local server remains available at `http://127.0.0.1:3444/sign-in` for inspection. Test users have been removed; a user must register with an eligible email. Use `pnpm dev` to relaunch.
- Owner choices remain CONTINUE with the email prerequisite, CHANGE the scoped implementation, or STOP. RELEASE and any push/PR/merge/deployment need their exact owner authorization; this packet does not perform them.

## Local commit sequence

- `95e8a52` establishes Supabase schema, explicit grants, RLS tests, generated types and development configuration.
- `53ae5cc` connects email authentication, server identity validation, cookie refresh, protected pages and cohesive auth forms.
- `a19061b` removes fabricated submissions and adds fail-closed demo contracts.
- The final documentation/verification commit records this evidence and repeatable scripts. Its SHA is read back from Git in the handoff; it is not embedded in its own content.

The supplied prompt authorizes these local reviewable commits. Main and the original frontend branch are unchanged. Final Git status and source-manifest verification are performed after the documentation commit.
