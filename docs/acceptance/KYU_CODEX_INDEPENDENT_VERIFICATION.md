# Kyu stabilization independent verification

**Backend verdict** — `KYU_BACKEND_VERIFIED_WITH_EXTERNAL_BLOCKERS`. Mae integration and hosted fresh-account acceptance remain open.

## Baselines

The remote `Kyu-stabilization` branch and isolated verification checkout agree at `89511955b3f1a1f8c1c4503f14587ab673d49f66`. Its application and migrations follow integrated candidate `e381e76`. Remote main is `5bee0b2`. The observed Cloudflare production deployment identifies `f0fe424`. This report assigns evidence to the source and environment actually exercised.

The public assistant answered a substantive existing-student Discrete Mathematics question correctly against a real indexed Classroom PDF. Practice generated a new exercise and Plan reported no seven-day deadlines for that view. Hosted Supabase lacked the candidate migrations and the academic sync timer was absent on Azure. Fresh signup, candidate scheduling, OOP entitlement and provider fallback still require hosted verification.

Briautomates' existing confirmed account was preserved. It has 17 saved course rows, 53 academic items, nine submission records and two provider connection records. Its Google Classroom link is disconnected. Hosted database readback found a saved OOP course and an index linked to the published OOP lesson, with zero accessible entitlements for Briautomates. Resetting it on the prior build would put the existing records at risk and leave the candidate acceptance gate unresolved.

## Regression results

| Check | Result |
| --- | --- |
| Kyu types, lint and production build | All exit 0. Lint reported one existing unused-variable warning. |
| Kyu contracts and database | 140/140 contracts and 55/55 database checks passed. |
| Lecture regression | 6 contract and 5 database checks passed. |
| CourseBridge types, lint and production build | All exit 0. |
| CourseBridge standard and native suites | 30 standard tests passed. The two skipped by the default command passed in the separate native PostgreSQL run. |
| CourseBridge integrated HTTP | 10/10 passed after the harness repairs. Real CourseBridge HTTP and Kyu provider code ran with local database and model doubles where documented. |

## Verification ledger

**Contract** denotes an observed local test with controlled boundaries. **Native** denotes provider or application behavior observed in the public system. **Partial** records the missing part of a gate. **Open** denotes acceptance still required.

| Gate | Independent result |
| --- | --- |
| V01 Teacher identity and ownership | Native. Inspected the approved teacher Classroom session and targeted classes. Candidate owner-ID parsing also passed. Kyu Teaching verification was not repeated. |
| V02 Course metadata | Partial. Native DM identity and title matched Kyu. Section and other course fields passed contracts. Full hosted field readback remains open. |
| V03 Assignment fields | Partial. Native assignments inspected in DM and RIZAL. Candidate normalization passed. Native candidate storage/readback remains open. |
| V04 Quiz coursework | Partial. RIZAL Forms-backed quiz observed. Contract supports assignment attachment kinds. Native candidate readback remains open. |
| V05 Short answer | Partial. Native RIZAL question observed and short-answer contract passed. Student post and candidate field readback remain open. |
| V06 Multiple choice | Contract. Options normalized from controlled provider data. Needs an authored native example. |
| V07 Material | Partial. Native DM lesson and same Indexed PDF appeared in Kyu. Candidate additive Material fields passed contracts. |
| V08 Announcement | Partial. Native RIZAL announcement observed and candidate projection passed. Candidate provider sync and display remain open. |
| V09 Topics | Contract. Association is course-scoped. Native RIZAL topic was empty. Needs a post assigned to a topic. |
| V10 Reuse | Open. Needs an existing reused native item with source and destination identity. |
| V11 Teacher attachments | Partial. Native PDF, link and Forms observed, and supported attachment projection tested. |
| V12 Student attachments | Contract. Own receipt and storage separation exercised. Native controlled file and cross-student scenarios remain open. |
| V13 Submission state | Contract. Provider readback semantics and read-only boundaries exercised. Native status transitions remain open. |
| V14 Submitted timestamp | Contract. Latest authoritative turn-in and distinct due/verification timestamps exercised. No new native turn-in. |
| V15 Personal-only progress | Contract. API rejects provider checklist updates and database denies broader writes. |
| V16 Automatic assignment sync | Contract. Scheduler/service and sync logic exercised. Hosted timer absent. |
| V17 Automatic announcement sync | Contract. Independent update family and snapshot freshness exercised. Hosted timer and native refresh open. |
| V18 Automatic material sync | Contract. Discovery and family handling exercised. Native candidate scheduling open. |
| V19 Newly enrolled course | Contract. Course discovery for active sessions covered. Needs native new enrollment and timer replay. |
| V20 Partial failure | Contract. Preserves saved observations without implying provider success. |
| V21 Duplicate prevention | Contract. Replayed records and course-scoped identifiers exercised. |
| V22 Fresh Kyu registration | Open for hosted. Older SMTP rejection and later successful signup HTTP events observed. No mailbox confirmation from a fresh candidate signup. |
| V23 Native Google permissions | Open for new account. Existing Student 2 sync worked. Candidate optional permission consent, denial and upgrade require live replay. |
| V24 Fresh PDF entitlement | Contract. Arbitrary users without pilot flags exercised. Fresh hosted OOP requires the linked account and deployed candidate. |
| V25 Existing index reuse | Contract. Canonical version and user entitlement exercised. Hosted reuse for a newly authorized student remains open. |
| V26 Automatic new PDF indexing | Contract. Discovery and controlled provider worker coverage. Candidate publication → sync → embedding → answer not observed live. |
| V27 Grounded response | Native for existing Student 2 on published DM content. Fresh candidate OOP response open. |
| V28 Follow-up and Practice | Partial. Native Practice and separate Plan responses observed. Context continuation exercised locally. Browser transport failed twice on native follow-up. No additional model call was sent. |
| V29 Unauthorized PDF denied | Contract. Cross-user and restricted source cases covered. Same-provider native candidate control remains open. |
| V30 CourseBridge self-registration | Sandbox HTTP. Fresh students registered, joined the class and were denied teacher privileges. |
| V31 CourseBridge OAuth and enrollment | Sandbox HTTP. Enrollment and OAuth PKCE produced a working Kyu sync. Hosted fresh connection remains open. |
| V32 CourseBridge submission and feedback | Sandbox HTTP. File submission, teacher return, status, feedback and cross-student isolation verified. Native concurrent receipts also passed. |
| V33 Native PostgreSQL | See [native database results](KYU_NATIVE_POSTGRES_E2E.md). |
| V34 Migration safety | Sandbox native replay. Pre/post fingerprints matched for populated fixtures. Hosted application and preservation remain open. |
| V35 Scheduler execution | Sandbox native database plus contracts. One eligible claim, duplicate claim prevention, a scheduled run and restricted RPC grants verified. Hosted timer missing. |
| V36 Visible workspace refresh | Partial. Existing user's manual sync succeeded. Stale-response contract passed. Candidate automatic visible refresh remains open. |
| V37 Mae compatibility | Contract. Source identities, API shape and scoped mutation verified. New field and state bindings need UI acceptance. |
| V38 Existing-account regression | Native. Student 2's connection and three AI modes exercised. |
| V39 Deployment readiness | Open. Public source, schemas and services confirmed older than the candidate. |
| V40 Lecture data preservation | Contract. Six lecture contracts and five database tests passed. Lecture source unchanged within the candidate. No new hosted lecture activity. |

## Evidence and handoffs

- [Native Classroom E2E](KYU_GCLASS_NATIVE_RESOURCE_E2E.md) and [field mapping](KYU_GCLASS_FIELD_MAPPING_VERIFICATION.md)
- [Native PostgreSQL](KYU_NATIVE_POSTGRES_E2E.md) and [backend defect record](KYU_CODEX_BACKEND_DEFECTS.md)
- [Mae integration](KYU_MAE_INTEGRATION_HANDOFF.md), [deployment manifest](KYU_STABILIZATION_DEPLOYMENT_MANIFEST.md), and [hosted acceptance actions](KYU_OWNER_ACTIONS.md)
- Fresh command logs and exit codes are in ignored `docs/evidence/local/kyu-codex-verification/` in the isolated verification checkout.
