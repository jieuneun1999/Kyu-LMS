# M3A G1 UI + G2 read-sync acceptance

Latest evidence and the current reconnect handoff are in [the November 11 live acceptance record](M3A_G2_LIVE_ACCEPTANCE_2026-11-11.md). The original local-only and blocked-browser findings below are historical; they do not supersede the observed real teacher/student journey.

## Current result

Local implementation reviewed and verified; **LIVE ACCEPTANCE BLOCKED**. G2 is not accepted and this is not RELEASE_READY.

Workspace `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-M2`, existing branch `feat/m3a-google-classroom-sync`, HEAD/base `57ab27f1b8eade77939e095a5c238ea6633a2909`. Changes remain uncommitted. No push, main/Leah mutation or deployment occurred.

Final source:197 inputs, SHA256 `c29cc90d686cb040bb9da51ce1de3a21ee1a47344a9fcc6e73178beadf7b5bb3`. `docs/evidence/local/g2/verification.json` binds before/after source identity to all six verification commands. Documentation changes after that run do not change those inputs.

## Observed evidence

| Boundary | Actual result |
| --- | --- |
| Contracts |45 tests passed, including unchanged M1/M2/OAuth contracts, paginated provider parsing, full content, UTC/Manila dates, invalid records, bounded retries, partial failures, sample opt-in, owner switching and confirmed provider progress. Provider HTTP responses in these contract tests are injected fixtures. |
| PostgreSQL |17 tests passed in disposable PGlite across the four applied migrations plus the new forward migration. Stable upserts, owner/account/generation denial, busy leases, long content, RLS, provider-write denial, M2 course associations, separate progress/versioning, partial/stale retention and transaction rollback exercised. This is not hosted Supabase or simultaneous-connection proof. |
| Compiler/lint/build |TypeScript passed; lint0 errors/0 warnings/0 introduced findings against approved UI baseline; production build passed. |
| Privacy/source |Existing verifier checked three configured private values against source, Git diff and browser bundles; no findings. Source unchanged throughout the run. Private evidence/config remains ignored. |
| Real HTTP + Supabase |Existing QA-A and QA-B signed in through real Supabase Auth. All six new/updated academic endpoints reject anonymous, missing/wrong owner, and cross-site mutations as applicable. Own connection metadata and academic snapshots return matching owner envelopes and no-store. Unified snapshots match existing real M2 tasks (one forA, zero forB). Hosted G2 is absent, accurately reported `syncAvailable:false`, `providerReady:false`; personal task reads remain available. Safe HTML callback redirect/cookie clearing passed. |
| M1 local regression |21 HTTP checks passed: protected routes, anonymous API denial, auth pages, configured-origin callback destinations, no-store/no-referrer and actual callback query-log protection. Email transport was not exercised. |
| Real Google API read |The authorized server-only probe found one existing grant linked to an owner-approved Kyu account. Account ownership matched the credential account. Actual enrolled-course retrieval succeeded with zero courses, zero items and no issues. No hosted G2 persistence or successful-sync timestamp was written. This proves the empty-course API path only; it does not prove student enrollment, coursework retrieval or teacher resync. |
| Independent review |Read-only reviewer returned separate specification and engineering/security PASS for the corrected local candidate. Independently ran10 adapter/store tests and diff whitespace checks. Corrected strict calendar validation, total-item cap ordering, unknown-state handling, sidebar assertions and long Home titles. Final reviewed migration SHA256 `d42e638b427c0fcc4431b2dc4438a1c6a2d0f09be043f7b57f925368bdcf5143`. |
| Computer Use |Exact Terra6.1Medium attempted native Edge navigation and accessibility. Initial Kyu tab reported connection refused; primary subsequently verified HTTP200. Google chooser listed both authorized accounts, teacher selection reached loading. Final identity/class view was not observed. Native screenshot capture timed out. Computer Use stopped because the current browser URL could not be determined confidently enough to enforce policy. No bypass, fixture creation, enrollment, consent or browser success is claimed. |

Local raw receipts: `docs/evidence/local/g2/{contracts.log,database.log,typescript.log,lint.log,build.log,secrets.log,verification.json,live-http-results.json,local-auth-results.json,provider-read-results.json}`. Actual provider snapshot is ignored and private. Operator errors are retained in the execution record; there are no usable current-source GUI screenshots.

## Migration and compatibility

Prepared only: `supabase/migrations/20261110150000_m3a_google_read_sync.sql`. It widens only Google's title constraint, adds provenance/staleness/sync metadata and private leases, and supplies service-only writer plus owner-checked snapshot/progress functions. It does not rewrite previous migration files, delete rows, reset progress or grant provider-content writes to students. [ADR-005](decisions/ADR-005_2026-11-10_GOOGLE_READ_SYNC.md) records the owner-approved tradeoffs.

The exact new hosted migration has **not** been approved or applied. The owner's AFK/no-question direction is honored; no approval question is being issued. The implementation prompt explicitly preserves a separate hosted-schema gate, so broad earlier CLI authorization is not treated as approval of this later SQL. Applying it and recording its migration-ledger entry is pending exact authorization and a fresh read-only hosted preflight.

## Remaining acceptance

1. Approved hosted SQL application/readback and full hosted sync persistence, ownership, stable IDs and timestamp checks.
2. Terra direct Computer Use access that can establish the current URL and capture evidence; authenticated connection, canceled consent, disconnect/reconnect and required responsive light/dark states.
3. Authorized teacher creates/enrolls/publishes a synthetic Classroom assignment through official UI; student syncs; actual course/work appears consistently in Courses/My Work/Home/Calendar/detail; official source URL opens.
4. Teacher edits the same item; student marks personal progress and resyncs; same canonical UUID, updated content, no duplicates and retained M2 tasks/progress/course links.
5. Hosted concurrent/duplicate sync and remaining real provider negative/recovery paths. Deterministic coverage does not close these external gates.

No UI or teacher/student end-to-end PASS is claimed. Continue only within the existing packet. Do not repeat old migrations, create equivalent branches, reset data or publish this local candidate as accepted.

## November11 live schema update (supersedes pending migration above)

Owner explicitly approved the exact reviewed G2 migration and ledger entry. Fresh preflight matched the previous four migrations and1existingpersonalitem/state. Existing CLI Management API applied it transactionally,exit0; subsequentreadbackverifiedexactSQLhashd42e638b427c0fcc4431b2dc4438a1c6a2d0f09be043f7b57f925368bdcf5143,onecorrectnewledgerentry,allpublicRLSenabled,service-onlywriterandownerinvokerpermissions,retained1task/1state. ActualHTTPverifierpassedagainagainsthostedsnapshot:bothQAaccountsproviderReady=true/syncAvailable=true,ownM2readspreserved. Seeignoredg2/{approved-preapply-2026-11-11.json,migration-readback-2026-11-11.json,wrapper-verification.json,live-http-results.json}. No realGooglecourseworkpersistenceisclaimed.

Computer Use freshattemptsCU-G2-02/03stillblocked:runtimebrowsers[]andLocalbrowseruseisdisabledinWorksettings. Noowner-settingsinference,nativebypassorGUIacceptance. Remaininggatesarenowrealteacher/studentfixture,enrollment,OAuth/manualsync,sourceURL,teacheredit/resyncstableidentity/progress,pendingnegativeflowsandresponsivevisualevidence. Sourceunchanged;no commit/push.
