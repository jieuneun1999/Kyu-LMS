# Kyu and CourseBridge final onboarding, enrollment and sync acceptance

**Verdict** `COURSEBRIDGE_LOCAL_E2E_VERIFIED`. Every required journey passed in a real browser against the integrated local candidate and hosted Supabase. The limits are listed under [Remaining gaps](#remaining-gaps).

Executed by Claude Code on November 28, 2026, on branch `claude/kyu-m-stab-6` from `d30f173` and pushed to `Kyu-stabilization`.

## Runtime

| Piece | Where |
| --- | --- |
| Kyu | Local production build, `http://127.0.0.1:3444` |
| CourseBridge | Local production build, `http://127.0.0.1:3555`, hosted `coursebridge` schema |
| Supabase | Hosted `cfabhdbbbwutzgjuplps`. No migration was added or applied |
| Scheduler | Local `academic-sync-worker.mjs --loop --concurrency=4`, already syncing CourseBridge accounts |
| n8n | Local `127.0.0.1:15678`, unchanged |

## What changed

### CourseBridge

| Change | Files |
| --- | --- |
| New scope `enrollments.write` and a bearer route `POST /api/v1/enrollments`. The student comes only from the token. A `studentId` in the body is ignored | `server/config.ts`, `app/api/v1/enrollments/route.ts` |
| `joinClass` reuses `cb_join_class`, reports `alreadyEnrolled`, never duplicates membership, and is throttled at 20 code attempts per student per 15 minutes | `server/student.ts`, `server/api.ts` |
| Sign-in in the Kyu connect flow takes an optional class code. The code is tried only after the password is verified. A bad code keeps the session and offers "Join class and continue" or "Continue without joining" | `app/api/auth/login/route.ts`, `app/login/*` |
| Sign-in is now rate limited, at 10 attempts per email and 30 per address per 15 minutes | `server/auth.ts` |
| Registration keeps the atomic rollback for a bad code, then offers "Create account without joining a class". A duplicate email offers "Sign in instead" and carries the email over through `sessionStorage`, not the URL | `app/register/*` |
| The consent screen shows the connecting student's name and email, plain-language permissions, and "Not you? Switch account". A teacher session gets "Sign in as a student" or "Create a student account", never a role change | `app/oauth/authorize/*` |
| `prompt=create` on the authorize request opens registration when nobody is signed in | `app/oauth/authorize/page.tsx` |

### Kyu

| Change | Files |
| --- | --- |
| Connect asks "Do you already have a CourseBridge account?" with Sign in and Create account | `simulated-lms-connection-card.tsx`, `connections/simulated-lms/authorize` |
| New connections request `enrollments.write`. The three original scopes stay the only required ones, so existing grants keep working | `simulated-lms/connection.ts` |
| Join a class: a portaled dialog, `POST /api/connections/simulated-lms/enroll`, an inline sync of up to 20 s, then the scheduler if the sync does not finish | `simulated-lms-join-dialog.tsx`, `simulated-lms/enrollment.ts`, `client.ts`, `sync/service.ts` (`markAccountDue`) |
| A grant without class joining gets `PERMISSION_REQUIRED`. "Allow class joining" sends the student through consent once, keeps the typed code and reopens the dialog with it | Same files |
| Connection states: synchronizing, no classes yet, synchronized, sync delayed and retrying, reconnect required. The card polls every 5 s while a sync runs | `simulated-lms-connection-card.tsx` |
| The callback reports `authorization_expired` when the 10-minute flow lapses and `connected_sync_pending` when the first sync outlasts its budget. A pending first sync is handed to the scheduler | `connections/simulated-lms/callback`, `config.ts` |
| An open assignment page re-reads the CourseBridge receipt when background sync changes its state or feedback | `hooks/use-simulated-submission.ts` |
| After switching CourseBridge students, one copy per class is shown: the live one, otherwise the latest synced | `server/workspace-catalogue.ts` |
| My Work shows the read-back confirmation time as the submitted date for CourseBridge work | `features/academic-items/work-status.ts` |

### New Kyu account path

A confirmed Kyu sign-up lands on `/connect`. That page offered only Google Classroom, so a new student never saw CourseBridge until they found Settings. The CourseBridge card now appears there too, and it loads its own workspace data outside the app shell. A connection started on `/connect` returns to `/connect`; one started in Settings returns to Settings. The return page is carried in a short-lived httpOnly cookie, so error outcomes land in the right place as well.

### Funnel tracking

Kyu's server log records one JSON line per onboarding step: `{"event":"coursebridge_connect","step":"start|callback|join", ...}`. It carries the screen chosen, the outcome code and the return page, never a user ID or email. Example from this run: `start` (`sign_in`, `connect`), then `callback` (`invalid_input`, `connect`).

## Real-browser acceptance

Accounts are named by alias. Generated passwords for the three new test students are in the ignored `docs/evidence/local/coursebridge-final/test-accounts.local.md`. Screenshots are in the ignored `docs/evidence/local/coursebridge-final/`.

| Journey | Account | Observed | Readback | Result |
| --- | --- | --- | --- | --- |
| Teacher setup | Prof. Lea Navarro | Created `KYU-CB-ACC` (code `97MCB3`), then published an assignment due Dec 2 11:59 PM, an announcement and a PDF material | Class detail shows 1, 1 and 1 | Pass |
| A. Existing connected student | Brian → Alex | No forced reconnect. Join a class returned `PERMISSION_REQUIRED` without calling CourseBridge. After Switch account and Alex's consent, the dialog reopened with the code, then joined and synced in 11.2 s | Same `connected_accounts` row, scopes now include `enrollments.write`, 10 live courses, one CourseBridge account | Pass |
| B. Existing CourseBridge account, not yet connected | New Kyu account → Kyu Onboard D | Sign in with class code (already enrolled), consent, return | Connected and synchronized | Pass |
| C. New student with class code | Kyu Onboard C | A wrong code was rejected with no account created. With the corrected code the account was enrolled at registration, consented and returned to "Your classes are ready" | `cb_people` count 0 after the wrong code | Pass |
| D. New student without class code, join from Kyu | Kyu Onboard D | Created, consented and returned. Join `97MCB3` took 6.1 s. Course, announcement, assignment and material appeared without Sync now | Course in Kyu, due Dec 2 11:59 PM Manila | Pass |
| Connected, no classes yet | Kyu Onboard E | "Connected — no classes yet" and "You're connected. Join your first class using the code from your instructor." | — | Pass after fix |
| F. Submission lifecycle | Kyu Onboard D and teacher | Turned in a PDF from Kyu, with the "Simulation confirmed" receipt. The teacher downloaded the same 828-byte PDF and returned it with "Grade: 95/100" feedback | `cb_submissions` `turned_in`. Kyu `provider_submissions.simulated_state = returned` with the feedback 2 min 22 s after the return, through the scheduler | Pass |
| E. Wrong password | Login form | "That email and password do not match a CourseBridge account." | — | Pass |
| E. Duplicate email | Register form | "Sign in instead", with the email carried over and the pending connection preserved | — | Pass |
| E. Teacher session at consent | Teacher | "Student account required", offering a student sign-in or registration | — | Pass |
| E. Wrong student | Brian with Onboard D signed in | Consent shows the identity and offers Switch account. Approving as the wrong student was not clicked; the safety classifier blocked it | The existing database test rejects saving a different student | Covered by test |
| E. Cancel at consent | New Kyu account | "You cancelled in CourseBridge. Nothing was connected." | — | Pass |
| E. Expired authorization | Callback without the flow cookie, and Alex's real late approval | "The connection request expired…" The connection and the CourseBridge session were kept, and the retry went straight to consent | — | Pass |
| E. Missing enrollment permission | Brian | See A | — | Pass |
| Google returns to the starting page | Brian | A Google flow started on `/connect` came back to `/connect?google=…`; one started without `return` came back to Settings. Brian's Google link was untouched | — | Pass |
| New Kyu account onboarding page | Brian on `/connect` | The CourseBridge card shows beside Google with live connection data. A flow started there came back to `/connect` with its outcome | Log `start` → `callback` with `returnTo: connect` | Pass |
| Mobile | Register at 375 px | Single column, no horizontal scroll | — | Pass |

## Defects found and fixed during acceptance

1. The Join dialog was clipped inside the settings panel. It is now portaled to `body`.
2. The card stayed on "synchronizing" until the window regained focus. It now polls while syncing.
3. A connected account with no classes was told "Your classes are ready". The card now checks the course list, and counts the store as ready during a background refresh too.
4. From a teacher or other student session, Create account led to sign-in. It now leads to registration.
5. An open assignment page kept "Turned in" after the teacher returned it. The receipt now re-reads when the synced state changes.
6. Switching CourseBridge students showed the same class twice in the sidebar. One copy per class is now shown.
7. My Work showed "Submitted: —" for returned CourseBridge work. It now uses the read-back confirmation time.

## Regression

| Suite | Result |
| --- | --- |
| Kyu contracts | 173/173 |
| Kyu database (PGlite, every migration) | 63/63 |
| Kyu lecture contracts and database | 6/6 and 5/5. The first combined run timed out in FFmpeg under parallel load and passed on rerun |
| Kyu typecheck and lint | Clean. The one warning is in an untouched file |
| CourseBridge tests | 34 pass, 2 skipped, 0 fail. The native PostgreSQL tests need `COURSEBRIDGE_TEST_DATABASE_URL` |
| CourseBridge typecheck and lint | Clean |
| Production builds | Both clean builds passed and run the committed source |

New tests: `coursebridge/tests/enrollment.test.mjs` (4), `tests/contracts/coursebridge-enrollment.test.mjs` (5), plus additions to `workspace-catalogue.test.mjs` and `work-status.test.mjs`.

## Security review

| Area | Evidence |
| --- | --- |
| Student-only registration | Unchanged server check plus the existing tests |
| Passwords | Unchanged scrypt hashing. No Kyu password is reused or prefilled |
| Rate limits | Registration unchanged. Sign-in and class codes are new, with a test for codes |
| CSRF | Session routes keep the same-origin check. The consent decision keeps `sec-fetch-site` |
| OAuth | State, PKCE S256, redirect validation, one-time codes and expiry are unchanged. The new scope is validated against `SCOPES` |
| Enrollment authorization | Identity comes only from the bearer token. The test shows a body `studentId` is ignored and a token without the scope gets 403 |
| Account switching | Ends only the CourseBridge browser session. A Kyu link to a different student is refused by the existing `save` guard |
| Existing grants | Not invalidated. Class joining is requested only when first used |

**Account recovery.** CourseBridge has no self-service password reset. Building one safely needs mail delivery, which is not available without an SMTP change, so none was added. The supported recovery path is an operator resetting the password with the seed tooling.

## Remaining gaps

- CourseBridge has no numeric grade field. Grades travel in the feedback text. A structured grade needs a CourseBridge migration and owner approval.
- The new "Onboarding Guide" material is queued for indexing with 0 attempts. The local knowledge worker was not started in this milestone. Start it with `docs/evidence/local/m-stab-6/start-knowledge-worker.ps1`, or let the hosted worker take it once Azure runs this candidate.
- A step-up re-consent leaves the previous refresh token valid until it expires after 30 days. The new token replaces it in Kyu. CourseBridge revocation is per student and client, so revoking the old token would also revoke the new one.
- Kyu teacher posting to Google Classroom from `d30f173` still needs hosted migration `20261128170000`. It is unrelated to CourseBridge and was not applied.
- Older clients still trigger CourseBridge syncs. "Manual" syncs of Brian's account run every few minutes from outside this local build. Likely sources are the older public build or the Codex acceptance driver processes still running since Nov 28 evening. Each one resets the next scheduled sync to 5 minutes. The local 60-second scheduler still runs, and the returned grade arrived on its own. Stop those drivers, and roll Azure forward, to keep the 60-second cadence.
- Test content stays in CourseBridge for the owner's planned cleanup: class `KYU-CB-ACC` and students Kyu Onboard C, D and E.

## Owner testing

1. Open `http://127.0.0.1:3444/settings?tab=account-connections` as any Kyu account.
2. A connected student can use Join a class with `97MCB3`.
3. A Kyu account without CourseBridge can choose Connect CourseBridge, then Create account, enter a class code or leave it blank, Allow, and land back connected.
4. As the teacher at `http://127.0.0.1:3555/teacher`, publish something in `KYU-CB-ACC`. It appears in Kyu within about a minute, with no Sync now.
