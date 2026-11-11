# M1+M2 implementation record

Authority: [packet](M2_RUN_PACKET.md), supplied November10 prompt, approved decisions.

## Method and phase list

Loaded installed Pstack1.21.0 poteto-mode completely in dedicated call and figure-it-out in own call. Selected how, architect, Model the Domain, Type System Discipline, TypeScript and Show Me Your Work. Canonical Manual/Workflow/Routing/Craft risk, packet, protected-action and verification sections read. Impeccable main/harden/craft-floor read; Windows engine absent and WSL unavailable, so approved code and frozen visual references govern. No engine downloaded.

Adaptation: primary grounds and compares architecture candidates directly; no panels/explainer agents or additional writers. Decision trail stays in this existing record, not duplicate log. UI computer use exactly Terra6.1medium.

- [x] Read the Principles section of poteto-mode.
- [x] Phase A: Frame.
- [x] Phase B: Design the workflow.
- [ ] Phase C: Run the loop.
- [ ] A. Reconcile conflicts and capture baseline.
- [ ] B. Real auth with approved layout/themes.
- [ ] C. Forward migration, typed atomic task service and contracts.
- [ ] D. UI canonical hydration and confirmed CRUD.
- [ ] E. Database/HTTP/browser two-user acceptance and visual checks.
- [ ] Phase D: Keep the audit trail.
- [ ] Phase E: Verify and hand back.

## Throughput and architecture

Riskiest unknown first is preserving auth and fail-closed provider behavior across fourteen overlapping paths. Then schema invariants/atomic writes, then shared client hydration, then end-to-end acceptance. One source writer; serialize installs/builds.

Data shape: PersonalTask = canonical academic_items row plus same-owner personal_task_states and optional separate same-owner course association. Task input has title/description, date-only deadline, priority and exactly todo/done. Server verifies user; client supplies no user_id/provider/official state.

Candidate A: browser table writes would need multi-request create/state/association and partial-write recovery. Rejected. Candidate B: authenticated API validates a narrow task contract and calls transactional SECURITY INVOKER RPC over existing tables, enforcing RLS; store hydrates typed serialized snapshots and applies confirmed mutations. Selected B because atomic create/update avoids orphan rows and keeps ownership with database RLS. Separate user-owned association avoids weakening provider composite FKs.

## Observations and decision trail

- Fresh remote heads verified. Backend cd6e97a, UI18f4ed2, main8258651. New Windows worktree preserves existing UI/backend files; Leah branch reserved. Git marks Linux worktree prunable from Windows due platform paths: do not prune it.
- Local no-commit UI merge found nine conflicts. Fourteen overlapping paths inspected; latest UI governs visuals, backend identity and provider safety are replayed narrowly.
- Initial integration contracts:19 passed/1 failed. Auto merge re-enabled demo Google canSubmit; existing contract caught it before acceptance. Restore fail-closed fixtures/panel. This is an integration failure, not baseline M3A failure.
- Windows Node22.20 available. WSL commands timeout and list reports no running distribution. Do not restart user services to repair environment.
- Three product choices approved via async questions. Hosted migration still separately gated by supplied prompt.

## November10 implementation progress

- User additionally requires visible Terra Medium end-to-end browser evidence before a pass. User confirmed actual Supabase insertion/persistence belongs to M2. Final acceptance stays open until that evidence.
- Approved calendar amendment: current Manila month, Monday-Sunday This Week, actual counts. Original hero/date/summary/NextUp/calendar used hard-coded October identities/IDs/counts; replaced only data/control plumbing, preserving current classes/themes/layout.
- Auth forms now theme-token based. Sidebar/Settings/Home use real student identity. Mock Google submission regression repaired; no live submission enabled. All nine merge conflicts resolved locally; no commit.
- Real task endpoints and SECURITY INVOKER transactional RPCs drafted. Store confirms writes, handles duplicate pending actions, versions, stale hydration and session isolation; form remains open on failure.
- Four task-contract checks and six store-behavior subtests passed (mock network boundary explicitly). Current complete contract snapshot before last store change:24 passed. TypeScript passed after calendar integration.
- PostgreSQL WASM sandbox final run:9 tests passed, including existing M1/M3A suites. Initial fixture collision, SQL test-bootstrap escaping and Supabase JWT-shape mismatch were harness failures, corrected without weakening product gates. The historical eleven-table RLS assertion was updated to require at least eleven and RLS on every public table; additive association otherwise made it stale. No historical migration changed.
- Frozen Windows dependency install completed, no global tools installed or versions changed. Local test dependency @electric-sql/pglite0.5.15 added and locked. WSL cold startup eventually completed with systemd-user warning; no distro/server restart was performed. Existing private dev environment copied into ignored .env.local; values never printed.
- Hosted read-only SQL/Data API preflight:0 academic_items,0 personal states,0 courses,0 legacy rows or missing states. CHECK names/definitions and policies match M1. Ledger contains M1/M3A only. Full candidate and consequences in M2_MIGRATION_REVIEW.md. Hosted migration is not applied.
- Independent reviewer m2_security_spec_review assigned once, read-only source/spec/security review. Build and remaining checks in progress; neither source review nor sandbox tests constitutes browser proof.

## Independent review and application gate

Initial source review found P1 stale-tab identity confusion and P2 stale-form conflict recovery. Both accepted. Every task request now carries the displayed owner header, server compares it to validated auth before reading/writing, response echoes owner and client rejects mismatch. Cross-tab owner notifications clear private state. Explicit Reload saved version reviews current canonical fields/version before retry. Targeted contracts14 passed after correcting the last progress caller. Reviewer source-only correction/recheck gave separate spec and engineering/security PASS for this bounded scope. Migration hash230a2c6e92d6d65c9f4200d258a3944cb8635c1320932acd319175aa71e7a8db unchanged.

Production build passed (21 routes) before that owner-binding correction, so it is not final-source acceptance. A fresh final verification run follows. Full lint comparator initially failed because Mae's current config ignores scripts; repaired comparator to honor that existing scope and select18f4ed2 baseline. No rules suppressed or existing ESLint config changed.

Standard CLI dry run failed on direct Postgres timeout, applying nothing. Read-only Management API SQL preflight succeeded. Exact same migration plus one transactional ledger insert is prepared in ignored apply-reviewed-m2.sql, independently text-reviewed. User asked for separate approval with exact files/counts/effects/recovery. Until a reply arrives, do not execute it.

Owner approved the reviewed M2 migration and ledger entry. Fresh pre-apply counts and migration history match the reviewed zero-row baseline; migration/wrapper SHA256 match independent review. Executing only the approved transaction next.

Hosted approved migration applied through CLI Management API, exit0. Readback confirmed exact M1/M3A/M2 ledger, strict progress/completion checks, all-public RLS and seven non-definer functions with authenticated execution and no anonymous execution. Fresh public schema types generated by CLI2.114.0 and saved verbatim; a derived database-client type refines only nullable task due/course RPC args that Postgres metadata otherwise marks non-null. SQL/runtime tests prove those nullable cases. No historical migration or OAuth behavior changed.

Full verification run passed against181inputs digest e056ff81545f7e449bfd253df5bf7b14df8aa147aad4513756817b29c30a7d75, source unchanged during run. Current-UI lint has0errors/0warnings. After this run, corrected Home Open calendar to select existing calendar mode before navigation; final affected checks/build will follow graphical acceptance corrections, so this digest remains historical for the pre-link correction.

Owner approved exact non-retryable conflict forward correction and ledger entry. Owner explicitly authorized sharing the run-owned QA A password in chat; no server/OAuth secret sharing is authorized. Clipboard helper remains unused. Proceed with actual credential-form browser testing through Terra Medium.

Hosted HTTP test reached real create/retry/edit/complete/reopen/isolation, then stalled on intentional stale version. Root cause was application use of SQLSTATE40001, which PostgREST14 retries; Supabase official troubleshooting confirms. Read-only activity showed no remaining stalled M2 backend. Prepared new forward migration20261110130000 (no rewrite of applied M2), localSQL9tests passed, owner separately approved, CLI applied/read back PT409 in exactly three non-definer functions and fourth ledger row. No data/ACL change. Full HTTP rerun10namedchecks passed including actual409, direct RLS denial, real deletion/cascades and no official submissions. Exact prior scratch UUID was recovered/deleted only after owner/run/source checks; no unrelated rows touched.

Terra6.1medium CU02A actual password login/invalid rejection, account identity, one actual UI create, refresh/Home/NextUp/calendar passed. Primary read back UUID ec0e7b18-f131-4b17-a92a-75a050deb8e8 with ownerA, exact title/notes, high/todo and Manila due date. CU02B Done/reopen/edit persistence and cross-screen updates passed; primary edit readback follows. Three residual UI copy claims (local browser tasks, Local only source, Verified Single Sign-On) corrected to actual Kyu account/email-auth behavior.

Screenshots were emitted as native CUA tool images but not saved to files. Documented screenshot interface exposes bytes without file export; native app inventory has no Snipping Tool. Do not claim PNG files exist or invent browser filesystem calls. Live Edge tab and exact task link remain available for owner inspection. Authenticated browser delete/B/concurrency/mobile/email checks remain open.

CU02C verified B denial, stale-tab clearing and conflict feedback/recovery. Its reported final Done state was contradicted by primary DB readback. A fresh read-only GUI diagnostic confirmed To do selected (aria-pressed true), matching DB; prior Done claim is not accepted. Cause is NOT_PROVEN; do not call it stale client state without reproduction. Added aria-pressed to modal progress controls so subsequent conflict/selection checks use explicit state. Next controlled UI Done action will stop for immediate database completion readback.

Responsive evidence export succeeded via installed Playwright CLI workflow, delegated to same Terra6.1medium in isolated Edge session. Actual PNGs desktop-light/dark, mobile-light/dark and mobile-dark-edit exist under ignored browser/. Primary verified file bytes/hash and displayed desktop/mobile evidence in main chat. Actual form login and same UUID/status/notes rendered at1440x900 and390x844; seven theme choices retained and preferences restored. One material visual issue: AI bubble z60 over task modal z50. Raised modal overlay to70 only, preserving app appearance. Bounded confirmation follows before deleting test task.

## Resumption after usage cutoff

Owner resumed this same task and asked for milestone scope clarification. Explained that M2 includes full personal-task create/read/update/delete plus completion/reopen, persistence, cross-screen data and user isolation; M1 is real auth integration/acceptance. G2 sync/official submission remain excluded. No scope change or publication authorization inferred.

Reconciled exact branch and retained local no-commit integration at baselinecd6e97a. Git diff check passed. Existing Node server PID17068 still listens on3444; a fresh sign-in HTTP request timed out. Do not call the retained host newly healthy or restart blindly.

CU02E resumed exact Terra6.1Medium to confirm modal layering and delete only the browser proof task. No new GUI action occurred. Separate exact TerraMedium inbox-readiness packet encountered explicit Local browser use is disabled in Work settings while selecting the authorized secondary Google account. No individual message was opened, no signup/recovery sent, no account/security settings changed. All further GUI actions stopped, including CLI fallback; disabled browser access is not bypassed. Attempted async readiness question was aborted before dispatch.

Last proved browser task is retained Done, not deleted; prior PNGs remain real retained evidence. Modal z70 change is source-only until browser control returns. Default delivered-email acceptance remains unverified. Final non-GUI checks started through scripts/verify-m2.mjs; completion is not declared from historical receipts.

Canonical review_context.py ran from installed Python313 and refused combined backend/UI tracked diff over500KB. No limit was raised. Prepared a bounded local adaptation review-integration-source.md relative to approvedUI18f4ed2 for source/schema/tests/config, explicitly including new M2 files; excludes inherited UI image/assets/history docs. It is source-only, not independent review or test proof.

## Final non-GUI resumption results

Fresh serialized verify-m2 run completed exit0. Thirty-five contracts, nine PostgreSQL-WASM tests, TypeScript, approved-UI lint comparison (zero errors/warnings), production build and private-value scans all passed. Exact182input digest85783c66c2865fe86bee2ac78c4e261156765585f2ca90adc3aefd44683ec9cd remained unchanged through checks. Build success is observed in final receipt, not inferred from older build.log content. Fresh hosted readback at2026-11-10T12:53:49Z still finds exact browser task owned QA A, title/notes/date correct, normal/done, version14 and completed_at2026-11-10T12:27:18.974368Z. No browser deletion occurred.

Owner confirmed browser setting already on and requested a fresh retry. Both exact TerraMedium browser lanes retried; browser inventory returned empty/error. Owner then explicitly authorized direct native computer testing. Primary distinguished skill routing from runtime permission and directed capability-only native assessment. Actual native getApp reported accessibility unavailable; screenshot call stopped Computer Use because current Edge URL could not be determined with sufficient confidence to enforce policy. No native click/type/mutation occurred. This is a runtime/tool limitation, not proof owner setting off. Do not ask owner repeatedly to toggle it or bypass the explicit runtime stop.

Safe work finished; pending gates are mobilez70render confirmation, UI deletion/sign-out+DBcascade readback, and actual delivered-email PKCE in authorized inboxes. Prior native/screenshots and hosted HTTP proof remain valid at their recorded source/time boundaries. Milestone not marked complete. No commit/push/deploy or user/database resets performed.

## Owner-requested commit checkpoint

The owner questioned whether the QA task represents realistic student use and said the difference between To do and Done is unclear. Existing persistence/security tests remain evidence of mechanics only; they do not establish product usefulness or owner acceptance. Record realistic student-workflow demonstration and clearer observable status effects as open acceptance work. Do not invent a new status or redesign during this save.

Example for the next acceptance run: create Prepare SQL lab report with notes, Friday deadline and priority; find it in outstanding work, Home and Calendar; revise the deadline; mark the prepared report Done; verify the To do filter no longer includes it and Done does, progress/completion time survive reload, and no official Classroom submission occurs; reopen when corrections are needed; delete with confirmation and verify absence. Use real-course association only when actual owned courses exist. Include a second user and realistic failure/retry checks. The owner has not accepted the current QA sequence as that demonstration.

The owner authorized the scoped commit and session checkpoint. Both requested branches already exist: feat/m1-m2-integrated-owner for integration, feat/m2-personal-tasks-leah reserved at cd6e97a. Only integration is committed. No remote publication inferred. Before commit, complete Deslop/TechnicalWriting/Unslop instructions were loaded. Review stayed on the released M2/backend integration; no broad style rewrite or inherited Mae asset cleanup. Application source is unchanged from the final verified182input digest. Staging uses an exact file manifest and scans private server values plus run-owned fixture credentials; ignored evidence/environment remain excluded. Read commit outcome from Git, not this precommit record.

Staged whitespace check found only inherited formatting: Markdown hard breaks in exact approved AGENTS/main handoff, and blank lines in exact Mae globals.css/theme-previews. Staged blob IDs were verified identical to their authority refs; no unrelated formatting cleanup made. All remaining staged paths pass git diff --cached --check.
