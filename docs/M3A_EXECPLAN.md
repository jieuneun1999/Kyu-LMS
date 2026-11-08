# Kyu M3A execution record

Latest continuity record: [M3A checkpoint](checkpoints/M3A_2026-11-08.md). The owner requested checkpoint, commit/persist to the proper GitHub branch, and stop on November 8. That authorizes this checkpoint's commit and push only to `feat/m3a-google-classroom-api`, superseding the original no-push limit for this exact save. Do not continue implementation or start external acceptance testing until resumed. No PR, merge, deployment or Cloud/database mutation is authorized.

## Run packet

The owner's November 8 implementation prompt approves GUARDED development of the real personal-account Google Classroom pilot. This record implements that prompt; it does not extend its authority.

- Repository: `jieuneun1999/Initial-Centralized-LMS` at `/mnt/c/Users/Papa/Desktop/Knowledgebase/Projects/LMS`.
- Verified M1 base: `67c8aaeb57dcdbb23d18cb82973492b59795fd8c`. Working branch: `feat/m3a-google-classroom-api`.
- Documentation: reviewed six-file documentation-only commit `201c575b5ace26d45def307adc27c74cac4bf27a`, cherry-picked as `82a7f29`. Original M1, main, frontend, and `codex/lms-session` branches remain unchanged.
- Scope: Phase A reconciliation, official API research, G0 setup and independently testable OAuth preparation for G1. Do not advance into G2–G6 while G0 is blocked. Later live acceptance requires the actual authorized accounts and provider readback.
- Exclusions: Leah's M2, simulated LMS, Graph, add-on, AI, redesign, deployment, PR, push, merge to main, billing, global configuration, existing secret access, and remote database changes.
- Topology: one owner and writer, no new worktrees. Independent security review remains required before acceptance. Do not represent self-review as independent review.
- Verification: existing contracts, focused protocol/security tests, TypeScript, lint comparison, build, actual local HTTP denial paths, private-storage SQL tests when a safe PostgreSQL runtime is available. Live Google and database results stay BLOCKED or NOT TESTED without their prerequisites.
- Repair budget: four attempts per failing slice, at most two on one hypothesis without new evidence, one review correction/recheck.
- Recovery: preserve branch and local commits, stop only run-owned processes. Do not reset, clean, delete existing work, apply migrations remotely, or revoke existing external grants.
- Environment: WSL, unrestricted filesystem, network enabled, approval policy never. These settings provide no technical containment or authority for protected effects.
- Expected result: `EXTERNAL_ACCESS_BLOCKED` if no real Google configuration/account consent is available, with safe local work and exact resume instructions preserved.

## Loaded instructions and adaptations

Read the complete canonical `/mnt/c/Users/Papa/.codex/AGENTS.md` and bounded risk, packet, grounding, credential, protected-action, topology, and source-bound verification sections of Manual 01, Workflow 02, Routing 05, and Craft 06. Read all eleven documents named in the owner's prompt. No repository-local verification skill or M3A packet existed at pickup. The M1 ExecPlan/checkpoint are the existing implementation trail. The other clean `lms-session` worktree also stops at M1; no private transcript inspection was necessary.

Loaded installed Open Pstack 1.20.0 `poteto-mode` completely in its own call, Session pickup in its own call, `figure-it-out`, Feature in its own call, `how`, `architect`, TypeScript, Model the Domain, Type System Discipline, Prove It Works, Sequence Verifiable Units, Show Me Your Work, Unslop, Technical Writing, TDD, No Comments, provider dispatch, Codex tool mapping, and Deslop. Also read Verification Before Completion. Installed root is `/home/papa/.local/share/orca/codex-accounts/e421e521-c7f5-4a75-a19b-96cf2c5904bc/home/plugins/cache/open-pstack/pstack/1.20.0/skills`.

Craft's one-writer adaptation controls Pstack's delegated implementation/panels. Design alternatives are compared by this owner. The decision trail stays here rather than creating a competing TSV. No UI changes are planned while G0 is blocked, so a redesign skill or generated artwork would add no value. Instruction reads are loading evidence only. Application and executed checks are recorded separately below.

## Work list

- [x] Read the Principles section of poteto-mode.
- [x] Locate the prior trail.
- [x] Reconstruct operational state.
- [x] Diff done vs pending.
- [x] Route the remaining work to the matching playbook and pick the verdict.
- [ ] Verify the inherited claims against the original goal on the real artifact.
- [x] Phase A: Frame.
- [x] Phase B: Design the workflow.
- [ ] Phase C: Run the loop.
- [x] Phase D: Keep the audit trail.
- [ ] Phase E: Verify and hand back.

Designed sequence: reconcile source, capture baseline checks, research G0 requirements, test OAuth protocol boundaries, implement restricted storage and authenticated OAuth handlers, exercise local failure paths, reconcile evidence and blockers. Skip delegated code-writing and automatic PR opening because the owner permits one writer and explicitly excludes PR creation. Keep later provider gates pending.

## Throughput checkpoint

- Blocking first steps: source identity, documentation, Mae comparison, existing auth/schema, exact Google API requirements, baseline checks.
- Independent workstreams: read-only official documentation and local baseline checks. No parallel code writers.
- Shared mutable state: M1 Supabase identity, connected-account metadata, repository and Next build outputs. Provider credentials must never enter client stores or public tables.
- Smallest safe decomposition: OAuth/security contracts, private storage, request adapters, setup/evidence. One owner keeps the identity and credential boundary consistent.

## Grounding and design

M1 authenticates with cookie-backed Supabase `getUser` at server boundaries. Its public `connected_accounts` has student SELECT only; provider writes are intentionally reserved. There are no provider secrets or privileged application clients. Public academic tables already enforce owner/account/provider composite foreign keys. M1 submission capability always denies native submission. The Zustand academic and connection stores contain demo fixtures, independent of the database. No store or personal-task changes are needed for OAuth preparation.

Compare two credential designs. Encrypted local files would avoid a migration but depend on one persistent filesystem and filesystem locks. A private PostgreSQL table with narrow service-only RPCs supports atomic one-use OAuth state, encrypted credentials, ownership, and compare-and-swap refresh. Choose private PostgreSQL storage, preserving public metadata and existing RLS. Prepare an additive migration without applying it remotely. Server-only encryption keys and a server database credential are owner-provisioned later. Do not acquire them from existing logins or secret files.

Name the data shapes before code: an OAuth flow binds a random state hash, PKCE verifier, expiry, authenticated Kyu user and generation; a Google grant binds stable Google `sub`, granted scopes, access/refresh tokens, expiry and configured OAuth client. Reconnection must match the existing provider identity. A generation/version check prevents a late callback or refresh from undoing disconnect or replacing a newer grant. No Google email matching or Supabase Google login is involved.

## Source and decision trail

| Decision | Evidence | Result |
| --- | --- | --- |
| Resume from M1 without modifying its branch | Both existing worktrees clean at `67c8aae`; M1 checkpoint and ExecPlan read | New M3A branch only |
| Fetch main explicitly | Existing remote fetch refspec listed only UI and M1; `ls-remote` reported main at `201c575` | Fetched explicit main ref without changing Git configuration |
| Use existing project commit identity per command | WSL cherry-pick initially failed because no committer configured; M1 commit identity read back | Continued with command-local identity; no global/repository config edits |
| Preserve Mae's newer UI separately | `0b7ce8195c1e02ed247ee3ba076329c1e56d1cbc`, eleven changed files versus `ab184ec` | Reviewed course folders/hero, dropdown, sidebar, updates, palette, and frontend governance/history. No UI merge or overwrite |
| Stop live gate progression at G0 | Environment variable names only inspected; existing local app config has no Google OAuth configuration or server credential | No secrets read, no invented Cloud project or consent |
| Keep credential secrets outside public metadata | Private PostgreSQL storage behind a service-only RPC, AES-GCM user/client/subject binding, owner IDs derived at authenticated routes | Additive migration prepared; no remote database mutation |
| Reject nullable state and version comparisons | Independent reviewer identified SQL three-valued logic bypass at the internal RPC boundary | Replaced comparisons with `IS DISTINCT FROM`, added required argument validation and executable negative SQL cases |
| Preserve disconnect retry state | Review identified successful revoke followed by failed local completion; concurrent disconnect could replace the version | Stable disconnect version, idempotent completion and explicit already-invalid provider outcome; provider failures remain disabled and retryable |
| Serialize refresh | A compare-and-swap write alone would still allow two simultaneous refresh requests | Bounded refresh lease plus version checks and release/expiry handling |
| Keep callback codes out of Next development logs | Installed Next 16 logging reference documents default URL logging and `incomingRequests.ignore` | Narrow callback exclusion; no global logging disable or external proxy changes |
| Use a disposable PostgreSQL runtime | WSL has psql but no PostgreSQL server; no Docker startup or remote credential access authorized | PGlite 0.5.15 archive downloaded to `/tmp/kyu-m3a-pglite-slruolbe`, SHA-512 checked against npm metadata. No app dependency or global installation |
| Preserve M1 evidence paths | Existing lint script would overwrite M1 `lint-comparison.json` | Added an optional evidence output argument and use a separate ignored M3A directory |

## Observed verification

Current input snapshot is `docs/evidence/local/m3a/source-before.json`, head `82a7f29`, 148 code/config/test inputs, digest `2705f34b9ed5754629c868cc2cad7101e13efc94692ab2f053595430b3a1cff8`. Generated dependencies, `.next`, secrets and docs are excluded. Final readback must check for source drift before associating this snapshot with later commits.

| Check | Observed result and limits |
| --- | --- |
| Protocol and existing contracts | `node --experimental-strip-types --test tests/contracts/*.test.mjs` exit 0, 16 tests. New file initially failed because the OAuth module did not exist, then passed after implementation. Synthetic transport responses test protocol/error behavior, not real Google grants. Final output retained in `docs/evidence/local/m3a/contracts.log`. |
| Local PostgreSQL migrations | `node scripts/verify-google-storage.mjs /tmp/kyu-m3a-pglite-slruolbe/package/dist/index.js` exit 0. Both actual migrations applied to a disposable in-memory PostgreSQL WASM instance. No migration applied remotely. |
| Local PostgreSQL ownership/storage | Same command executes unchanged M1 RLS suite and new M3A SQL suite, both pass. Covers role grants, two-user metadata visibility, direct credential/RPC denial, identity mismatch, null arguments, one-use/expired state, refresh lease, reconnect deduplication, modeled late callback/refresh and repeated disconnect. Synthetic `auth.uid` supplies the test identity. This is not hosted Supabase Auth/PostgREST or simultaneous-connection evidence. Output retained in `docs/evidence/local/m3a/storage.log`. |
| Initial dependency/runtime checks | Existing dependency tree could not load `@eslint-community/eslint-utils`, `@swc/helpers`, and React/Node type declarations. Early pnpm commands initiated dependency restoration instead of producing check results; stopped those run-owned package-manager processes and started one explicit frozen-lockfile, ignore-scripts install. No dependency version or lockfile edit authorized or made. Early compiler/build results with missing dependencies are not application acceptance. |
| Source preservation | `git diff 67c8aae` over components, student/auth pages, stores, features, assets, shared libraries, package.json and pnpm-lock.yaml was empty. Mae's later `0b7ce81` remains separately preserved, reviewed but not integrated by this OAuth slice. Desktop/mobile rendered preservation is not established merely by that source comparison. |
| Independent review | Native read-only `oauth_review` assessed spec/security and No Comments, reported no remaining material source defect after the first corrections, independently ran eleven OAuth tests, and made no edits. Same parent model, no model diversity claimed. Its reviewed OAuth hash `aeee0494d9332e8679c7fcbc5d956d91f81997df0ffed2d3bd9d1031c09d779b` and migration hash `332a3c3fcee389c9cb895ca494908af3c6d834aac91a446eb46dcda1f3407ee2` precede final stricter argument checks, TypeScript narrowing, callback header and consistent empty-disconnect response. Those later narrow changes are exercised locally, not misrepresented as the reviewer's exact candidate. No comments/suppressions needed deletion. |

Official references checked in this session: [Google web OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [OAuth expiration](https://developers.google.com/identity/protocols/oauth2#expiration), [OpenID identity](https://developers.google.com/identity/openid-connect/openid-connect), [Classroom scopes](https://developers.google.com/workspace/classroom/guides/auth), [CourseWork create](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/create), [turnIn](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn), [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys), and [PGlite](https://pglite.dev/docs/). These establish documented requirements, not account eligibility, project configuration or successful API operations.

## Owner-requested stop, November 8

Stopped the run-owned frozen-lockfile install on the owner's instruction. It had downloaded Next and reached 84/86 package additions but had not returned success. `node_modules` is incomplete and must be restored before attempting runtime checks. No app server was started in this run. Final TypeScript, lint, build, local HTTP denial paths, callback logging suppression and rendered desktop/mobile inspection remain **NOT VERIFIED**. Do not treat historical M1 check results as current results or claim the application builds at this checkpoint.

The independent review's two findings were corrected and local SQL/protocol checks passed as described above. The last narrow changes after the reviewer's exact hashes remain explicitly distinguished. No source suppressions, dependency version changes or frontend edits were introduced. The package restore and early incomplete-environment checks do not establish a compiler regression. The next run must establish a usable environment, run the final checks, and then resume G0 only when owner setup is available.

Checkpointing follows the complete canonical Session Checkpoint Protocol and installed Pause safely playbook. The owner's exact GitHub-save instruction overrides Pause safely's default no-push limit. One `wip:` commit preserves this unfinished slice. Remote readback and its SHA are reported after the push, without claiming that action in advance here.

## Gate status

| Gate | Status |
| --- | --- |
| G0 Cloud/OAuth readiness | BLOCKED. Owner must select/configure Cloud project, OAuth client, test users and ignored server configuration. |
| G1 two identities/class enrollment | NOT TESTED. OAuth code preparation does not establish authorization or enrollment. |
| G2 real reads/sync | NOT IMPLEMENTED in this blocked slice. |
| G3 API-created assignment | NOT IMPLEMENTED in this blocked slice. |
| G4 per-item eligibility | Existing fail-closed capability retained. Live checks NOT TESTED. |
| G5 Drive attachment | NOT IMPLEMENTED; scopes not requested. |
| G6 turn-in/readback | NOT IMPLEMENTED; no official receipt enabled. |

M1 delivered registration/recovery mail and default-template PKCE acceptance remain open. Historical M1 results are not rerun results for this branch.
