# M1+M2 acceptance evidence

Overall status: VERIFYING. Full M1+M2 is not accepted while remaining GUI/email gates are open. Source/branch and current automated receipts are in [ExecPlan](M2_EXECPLAN.md) and ignored docs/evidence/local/m2/verification.json. The owner authorized a WIP commit checkpoint; publication and deployment remain excluded. Read the actual saved revision from Git.

| User path | Observed evidence | Boundary |
| --- | --- | --- |
| Real sign-in/protection | Terra Medium observed anonymous redirect, blank fields, invalid-password denial, valid QA A identity, sign-out/account switching | Real Supabase Auth; QA identities admin-confirmed, not email-delivery proof |
| Create | Browser created UUID ec0e7b18-f131-4b17-a92a-75a050deb8e8; independent hosted row/state readback matched owner/title/notes/high/todo/Nov12 | Actual application form and actual Supabase insertion |
| Read/persistence | Browser reload, Home, Next Up, My Work, current calendar and detail showed same saved UUID | Real data, external samples remain labeled |
| Update | Browser edited title/notes/priority/date; hosted readback matched normal/todo/Nov13/version4 | Stable UUID and ownership preserved |
| Complete/reopen | Browser exercised both; controlled final Done selected after reload matched DBdone with completion timestamp and version14 | One earlier Done report was contradicted and superseded; use controlled receipt |
| Concurrent edit recovery | Browser stale form got prompt conflict, explicit Reload saved version recovered canonical fields, notes persisted | PT409 forward correction separately approved/applied; no automatic serialization retry |
| Two-user isolation | Browser B list empty and direct A detail denied; old A tab cleared on B login. HTTP and direct Supabase RLS denied cross-user reads/updates/deletes | Actual two authenticated QA identities |
| Delete | Hosted HTTP test deleted its own scratch task and read back zero canonical/state/link rows | Actual database deletion proved; final browser deletion remains pending |
| Dates/course link | Manila date serialization and SQL same-owner course association tested | No real courses available; provider sync/G2 excluded |
| Provider safety | Contracts/SQL and actual personal detail show no official submission; HTTP test found no submission attempts/resources/receipts | No turnIn, Drive or G2 implemented |
| Visual continuity | Saved actual desktop1440x900 and mobile390x844 light/dark PNGs, seven appearance themes retained, real task rendered | Mobile AI/dialog overlap fixed in source afterward; confirmation pending |
| M1 delivered links | Previous real messages existed, current callback protections tested | Complete default-PKCE signup/recovery/reuse/expiry/different-browser matrix still open; authorized inbox access unverified because browser/native tooling stopped; owner says settings are on |

## Inspect current evidence

[Desktop light](evidence/local/m2/browser/desktop-light.png), [desktop dark](evidence/local/m2/browser/desktop-dark.png), [mobile light](evidence/local/m2/browser/mobile-light.png), [mobile dark](evidence/local/m2/browser/mobile-dark.png), [mobile edit before overlay correction](evidence/local/m2/browser/mobile-dark-edit.png). These are local ignored artifacts, not published assets.

Hosted receipts are ignored browser-create-readback.json, browser-edit-readback.json, browser-conflict-done-readback.json, live-http-results.json, hosted-migration-readback.json and conflict-readback.json under docs/evidence/local/m2. Each retains its actual time and scope.

## Exact remaining acceptance

When browser/native tooling can identify the active Edge URL, delegate only to Terra6.1Medium: confirm modal layer at mobile viewport; delete only the retained run-owned browser task through its confirmation UI; verify cross-screen disappearance/refresh/direct-link denial; primary reads back cascade. Sign out and confirm protected redirect. Separately establish the authorized secondary inbox and run bounded real signup/recovery links in their initiating browser, stopping on SMTP/rate/access restrictions. No generated-link fixture is counted as delivered PKCE.

## Realistic student-workflow acceptance is open

The owner does not consider the generic QA task an adequate product demonstration and finds the practical difference between To do and Done unclear. The technical checks above do not close that feedback. A realistic study/report deadline, observable outstanding/completed filters and summaries, reopen behavior, and honest separation from official submission must be demonstrated before product acceptance. This checkpoint preserves progress without declaring the milestone complete.
