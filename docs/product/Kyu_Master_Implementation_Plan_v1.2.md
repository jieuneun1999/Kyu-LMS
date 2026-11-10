# Kyu — Master Implementation Plan v1.2

**Status:** ACTIVE November 2026 execution plan, approved November 8, 2026.
**Presentation target:** November 26, 2026 (Asia/Manila).
**Product:** Kyu: A Centralized Platform for Academic Information and Task Management Through LMS Integration.
**Decision:** [ADR-002](../decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) for provider execution; **[ADR-003](../decisions/ADR-003_2026-11-08_SIMPLIFY_PERSONAL_PROGRESS.md) for the mandatory two-state personal progress amendment**.
**UX authority:** [Frozen Screen Structure v1.1](QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md), **except its obsolete three-state personal progress vocabulary, superseded specifically by ADR-003**. All other frozen UX and visual contracts remain intact.
**Visual authority:** [Frozen Visual Reference v1.0](../design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md), [Submission Addendum v1.1](../design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md), plus Mae's approved UI-UX-Version-1 refinements.
**Engineering inheritance:** [Implementation v1.1](QCU_Academic_Hub_Implementation_Plan_v1.1.md) remains the reference for validated data security, submission orchestration, testing discipline and architecture, except where this v1.2 plan and ADR-002 specifically revise the provider path, assignments, and dates.

> North star: one Kyu student workspace, official provider submissions only where independently API-verified, and simulated integrations identified honestly. The original LMS remains authoritative for any real submitted file and official state.

> **IMPORTANT — NEXT IMPLEMENTATION MUST APPLY ADR-003:** Student-facing **personal progress is now strictly `To do` / `Done`**. Remove `In progress` from the My Work filter, task badges/controls, Home summaries, item detail, and personal-task form **when implementation is authorized**. This is documentation-only today: neither Mae's UI code nor the M1 Supabase migration has been changed. Upload/submit/verification operation states are separate and remain untouched.


> **November 10, 2026 backend/readiness update (supersedes the November 8 status snapshot below; no branches merged):** M1 foundation at 67c8aae has authenticated Supabase SSR and eleven RLS-protected tables; real signup and recovery messages have been delivered during subsequent M3A testing, but delivered callback/PKCE acceptance is not complete. M3A advanced to cd6e97a on feat/m3a-google-classroom-api: student Google OAuth connection/disconnect/reconnect was tested with real consent, its narrow hosted private-storage migration was applied under separate owner approval, contracts/build passed, and G2 course/work reads remain unimplemented. UI-UX-Version-1 advanced independently to 18f4ed2. The M1 task tables are available for Leah to begin M2, but no M2 implementation branch has been published. See the M2 professional implementation handoff linked in §4. Earlier November 8 statements are retained as dated evidence; do not treat them as today's latest status.

> **New optional research track — Kyu Lecture Companion:** The university-scale design is **one permissioned lecturer/capture source per lecture** and **one transcript shared with authorized course members**. A **simulation-only, real Supabase Realtime broadcast pilot** is proposed *after core MVP gates*, not a November presentation commitment. No live Google Meet audio, Google Meet iframe, official Google transcript feed, recording, speech recognition, or AI integration is implemented or implied by this documentation. See the [pilot specification](../experiments/KYU_LECTURE_COMPANION_SIMULATED_PILOT_v0.1.md).

## 1. Frozen product and engineering boundaries

- Retain four primary destinations: **Home (S03), My Work (S04), Courses (S06), Updates (S08)**, plus S01 Sign In, S02 Connect Sources, S05 Item Detail, S07 Course Workspace, S09 AI, S10 Settings, Search, and Add/Edit Personal Task.
- **Mae's frontend is the accepted design.** No visual redesign, CSS/tokens/layout overhaul, or replacement frontend. Use new backend services and narrowly scoped behavioral integrations. Her November 7 UI refinement commit is newer than the original M1 baseline: reconcile through review rather than overwriting.
- Next.js 16 App Router + TypeScript; Supabase Auth, PostgreSQL and per-user RLS; server-only OAuth secrets; consistent normalized academic records and item identity; typed provider adapters and honest provenance.
- Student **personal Done** and **official LMS Submitted** are independent states. All external providers fail closed for submission without verified per-item capability. Unknown and simulated statuses cannot produce official provider receipts.
- **NEW M2 progress contract (ADR-003):** Personal progress supports only `todo` and `done` in the student experience, with one-click complete/reopen. The old `in_progress` category is deprecated for personal progress; it must not appear in new UI or newly created personal states after M2 implementation. Do **not** confuse this with valid asynchronous submission progress or the provider's independently verified status.
- Preserve authenticated, user-owned records; constrain file and provider access; no privileged browser keys, no permanent duplicated submission files by default, no AI writes, and no n8n in submission path.
- Existing M1 database foundation uses profiles, connected_accounts, courses, academic_items, personal_task_states, sync_runs, activity_events, submission_attempts, submission_resources and provider_submissions. Review existing migrations before extending.
- Student Kyu Auth remains Supabase email/password. Google OAuth for Classroom access is an independently authorized **connected account**; it must not create an unrelated second Kyu user or assume matching emails.
- Institutional Google add-on and Microsoft Graph Education remain **future/conditional** integrations, not current November live acceptance prerequisites.

## 2. Current repo evidence and important blockers — November 8

- **main:** documentation only as of the decision, preserving v1.1 history. This document activates v1.2 execution.
- **feat/m1-supabase-foundation:** M1 auth forms, SSR sessions, protected routes, eleven-table schema/RLS and fail-closed mock submission safety are committed. Contract tests, typecheck, build, synthetic-user Auth/Data API checks and two-user RLS were recorded as passed in the M1 checkpoint.
- **M1 NOT fully accepted:** actual delivered signup/recovery emails, default email-template PKCE round-trip and some expiry/recovery edge cases remain unverified. Do not reclassify M1 as complete based on synthetic tests. Inherited frontend lint findings were disclosed.
- **UI-UX-Version-1:** Mae made additional November 7 UI refinements after M1 forked from the earlier UI commit. Review integration conflicts separately; never auto-overwrite either branch.
- **M2 Personal Tasks:** Leah owns task CRUD, task state persistence, UI wiring to Home/My Work/calendar and associated tests. **Required M2 change: implement ADR-003's two-state `todo`/`done` behavior**. M3A should not touch her work or claim her feature complete.
- **Legacy M1 database constraint:** `personal_task_states.progress` currently allows `'todo'`, `'in_progress'` and `'done'`. The next authorized M2 implementation must inspect all dependents and create a **new reviewed migration** to normalize any legacy `'in_progress'` data (default recommendation: map to `'todo'`), then restrict future values; do not rewrite or silently mutate the committed M1 migration.

## 3. Provider implementation strategy

### M3A: real Google Classroom API with personal test accounts

Goal: demonstrably real Google Classrooms, coursework records and official eligible submissions, **without Education add-on licensing** for this developer-created coursework pilot.

- Create/configure a Kyu-owned Google Cloud project; enable the Google Classroom API; register a web OAuth client with exact local redirect URI(s), consent/testing configuration and specific authorized test users. Add Drive API only when implementing legitimate file attachments.
- Prepare **authorized teacher and student personal Google test accounts**. Teacher creates a test class (UI or API) and enrolls the student. Do not reuse unrelated real classes or ask for anyone's password.
- Teacher OAuth uses the same Kyu Google Cloud developer project that will later submit student work. Initially create/publish **one synthetic test assignment through courses.courseWork.create**, using the teacher's authorized access. Do not build a full faculty dashboard merely for this test: use a guarded developer-only script/tool with explicit teacher consent.
- Student independently authorizes Google; Kyu fetches real courses, CourseWork and student submission metadata. Normalize read results to Kyu records without interfering with Leah's personal tasks.
- The creating developer project associates coursework with that OAuth project. Check **associatedWithDeveloper**, actual workType ASSIGNMENT, assigned/student identity, scopes, due/closed behavior, and native provider resource links before enabling student submit.
- For file test, use a sanctioned student-authorized Drive attachment workflow, verify Google Drive ownership/permission/visibility and modifyAttachments with the correct student authorization; never promise any MIME or file size without checking provider requirements.
- After explicit confirmation, call studentSubmissions.turnIn with the owning student's Google token. Re-read studentSubmissions.get and require official state **TURNED_IN** before showing **Google-verified**. Timeouts, uploads, pending, and synthetic statuses do not count.
- CourseWork manually created in Classroom UI without Kyu add-on / developer association may be readable but is **not universally writable** by Kyu. Show Open in Classroom on ineligible items.
- This path is a real Classroom API feasibility pilot, NOT the Classroom Add-on. Classroom add-on teacher-attached assignments still need a separately authorized future institutional environment.
- OAuth user consent, Google API eligibility, consent-screen testing constraints and verification requirements remain external gates; document a specific blocker if unsuccessful instead of inventing a success.

See the [M3A test plan](../integrations/GOOGLE_CLASSROOM_PERSONAL_ACCOUNT_API_PILOT_v1.2.md) for staged gates.

### M3B: simulated Teams-style external LMS API

Goal: exercise provider-to-Kyu network communication and assignment/submission flows through our **own independent demo service**. This is NOT Microsoft Teams Graph.

- A minimal simulated LMS has synthetic teacher, student, course, coursework and submission records; REST endpoints to list courses/assignments and create/read simulated submissions.
- Kyu uses a typed **simulated provider adapter** behind the same conceptual academic-item UI. Identify simulated source and environment separately from live Google/actual Microsoft provider records. M1's provider enum does not yet include a simulation provider; an additive schema/type migration or clearly separate demo-only store is required.
- Label all connections, course data, submission buttons and receipts **Simulated LMS / Teams-style demo**, never official Microsoft verified.
- No Entra tenant, Microsoft school account or Microsoft API access is inferred.
- Defer building until M3A feasibility and M2 coordination permit. [Mock provider test plan](../integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md).

### Future institutional extensions (outside active November gates)

- Google teacher-attached Classroom Add-on with eligible Education license, permitted Marketplace Draft/tester installation and per-item teacher association.
- Microsoft Graph Education via school tenant administrator consent and official Graph submissions.
- Neither is established or approved by this document.

## 4. Ownership and non-overlap

| Owner | In scope | Do not absorb |
| --- | --- | --- |
| Technical lead — M1 completion | Real-account Auth email acceptance, Auth/RLS maintenance, shared integration architecture | Leah's task CRUD |
| Leah — M2 | Personal Task CRUD on academic_items/personal_task_states, persistence, **two-state To do/Done** completion and one-click reopen, My Work/Home/calendar task views, validation and tests; reviewed new SQL migration if needed | OAuth, Google APIs, submission core, provider credentials |
| Technical lead — M3A | Google Cloud/OAuth, teacher and student pilot, read sync, developer-associated coursework, attach/submit/read-back, secure credential handling | Personal Task CRUD, visual redesign |
| Team — M3B (after contract review) | Independent clearly labeled mock LMS API and Kyu simulated adapter | Claim Microsoft Graph functionality |
| Technical lead / optional pilot owner — Lecture Companion | Document simulation-only single-publisher transcript broadcasts, consent/access rules, Free-plan budget and review gates; later prototype on a separate branch after MVP acceptance | Leah's CRUD, provider OAuth, and a live Meet recording implementation |
| Mae | Frozen UI visual authority and review of any unavoidable interactive changes | Unreviewed UI redesign |

Create reviewable branches and avoid simultaneous writes to the same store/components. The integration lead owns canonical provider normalization. Leah owns personal task persistence; reconcile shared files through code review.

### IMPORTANT — M2 personal-progress UX amendment (ADR-003)

The approved **student-facing statuses are exactly `To do` and `Done`**, representing the student's own completion tracking for both personal items and supported imported academic items. **There is no `In progress` filter, intermediate completion step, task status badge, or segment in the intended UI.** This explicitly overrides only the personal-progress vocabulary in the previously frozen UX v1.1, not its page layout or provider rules.

- **My Work (S04):** show `All` / `To do` / `Done` filters. Replace the old three-way cycling checkbox with a one-click `todo ↔ done` toggle. Keep source/course filters and independent official submission indicators.
- **Home (S03) / Next Up:** update counts and summary visualization for two states while retaining Mae's visual identity. **Due** must come from due dates, not simply the count of `todo` records. Next Up continues to hide personally completed work.
- **Item Detail (S05) and Personal Task editor (U02):** personal progress is `To do` / `Done` only. New personal tasks default to `todo`. Preserve the original LMS submission panel separately; clicking Done must never trigger, imply, or verify LMS submission.
- **Calendar / Courses / Updates:** show consistent personal completion where relevant without adding an In Progress state. Deadline and date behavior must remain independent of personal completion.
- **Database and clients:** M1's committed three-value CHECK constraint is **legacy only** until a reviewed follow-up migration. Verify existing rows and dependent types, normalize legacy `in_progress` records safely (normally to `todo`), update validators and filters, then constrain accepted new values. No modifications to the historical M1 migration; preserve RLS and ownership tests.
- **Coordination:** Leah owns M2 implementation and checks, with Mae reviewing the narrowly necessary visual/interaction changes. M3A's owner must not simultaneously rewrite the task store or personal-progress UI. The main-branch documentation amendment must be merged/cherry-picked into work branches deliberately.

**M2 acceptance gate:** One click marks a personal task Done, one click reopens it; data survives refresh, cross-screen state remains consistent, distinct students stay isolated by RLS, the UI exposes no In Progress choice, and Done never counts as official Google/Microsoft submission. Keep asynchronous statuses such as uploading/attaching/submitting/verification_pending unchanged.

## 5. Revised milestone schedule and acceptance gates

| Milestone | Working dates | Responsible | Pass condition |
| --- | --- | --- | --- |
| **M0-R — Scope reconciliation** | Nov 8–9 | Technical lead | v1.2 master, ADR-002, Google and simulated-provider test plans committed; existing v1.1 retained |
| **M1 — Supabase/Auth completion** | In parallel, outstanding | Technical lead | Actual delivered signup and recovery email/PKCE tested; M1 checkpoint updated without overstating prior checks |
| **M2 — Persistent personal tasks** | Nov 8–14 (target) | Leah | Signed-in student performs own task CRUD with **To do/Done only**; one-click complete/reopen; refresh and Home/My Work/calendar consistent; legacy state safely handled; another student denied |
| **M3A — Real Google API feasibility** | Nov 8–18 (target) | Technical lead | G0–G6 recorded below; live Google verification claimed only if official read-back passes |
| **M3B — Simulated external LMS** | Nov 12–19 (conditional target) | Reviewed assignment | Separate mock API returns real synthetic records and confirms synthetic submission; Kyu labels provider as simulated |
| **M4 — Regression and safeguards** | Nov 19–23 | Team | Auth/RLS, provider provenance, failure/retry, visual/mobile, rate limit, file cleanup, audit, accessibility checked |
| **M5 — Presentation** | Nov 24–26 | Team | Deployable core student app, only verified live Google claims, mock provider clearly labeled, blockers disclosed |
| **M6 (proposed, optional) — Kyu Lecture Companion** | After M5 or only if spare capacity; no November acceptance gate | Technical lead + Mae review | Separate demo-only lecture session; one synthetic publisher, authorized Supabase Realtime receivers, final prepared/shared summary; explicit simulation labels, no Meet audio claims or new paid services |

Milestone dates are planning targets, not evidence that features have passed.

### M3A gates, in order

1. **G0 — Cloud and OAuth readiness:** Kyu Google Cloud project, enabled Classroom API, exact redirect URIs, permitted teacher/student test users, consent/scopes, no secrets in Git.
2. **G1 — Two real Google identities:** teacher and student can separately authorize the same Cloud project; authorized class with enrolled student exists.
3. **G2 — Real read:** student read of courses/CourseWork succeeds; records mapped with real IDs, provider URLs, provenance and appropriate account ownership.
4. **G3 — Teacher API-created assignment:** authorized teacher uses the same project to publish one sample ASSIGNMENT via CourseWork API; teacher/student see it in real Classroom; association verified.
5. **G4 — Student eligibility:** student sees the associated assignment and own StudentSubmission; non-associated and unsupported work fail closed.
6. **G5 — Attachment:** approved student Drive resource is attached through modifyAttachments and independently checked; file-attachment integration only if supported with approved scopes.
7. **G6 — Official turn-in:** explicit student confirmation, turnIn, independently fetched official TURNED_IN status, original Classroom view verified; receipt references provider submission, not generated random IDs.

**Stop-and-report rule:** If a gate is blocked by OAuth testing restrictions, account eligibility, Drive/attachment permission, project association or API errors, document it. Preserve functional read-only Kyu and Open in Classroom fallback. Do not silently replace the provider API with simulated success.

## 6. Security, test, and submission invariants

- Store third-party tokens with encrypted/restricted **server-only** access and refresh/revoke handling; connected_accounts exposed to RLS clients stores **metadata only**. Never put refresh tokens in the browser or a public schema/table. Teacher test authorization must not leak into student sessions.
- Google OAuth state and PKCE, strict redirect allowlist, signed-in Kyu-user binding, account mismatch checks, CSRF protection, least-privilege incremental scopes and token-expiry handling.
- Persist real provider identifiers per connected account. Reuse canonical academic item ID across all relevant screens. Avoid cross-user/cross-provider collisions and duplicated imports.
- Submission state machine: created → validating → uploading → attached → submitting → verification_pending → verified_submitted; failed/unsupported branches. Handle retry/idempotency, partial attachment, timeout reconciliation and zero fake receipts.
- Official receipt requires genuine Google read-back; mock service success may only be displayed as **simulated provider confirmation**.
- Data minimization and consent: use synthetic assignments, no school production classes or real student records; do not send academic data to AI until privacy approved.
- Test at least two distinct Kyu students for RLS, two Google identities for authorization, positive and negative provider eligibility, expired OAuth and wrong-account handling, refresh, repeated sync, mobile layout and stable error messaging.
- Build/lint/typecheck and relevant contract tests. Do not disguise existing inherited lint failures as new implementation success or failures.

## 7. Git integration and change control

- Keep the original Mae UI branch, M1 feature branch, and v1.1/historical docs intact.
- **Critical documentation-only amendment:** This main-branch decision changes the *next* personal-progress implementation requirements, not existing UI or SQL today. Do not retroactively claim the active feature branches have already removed `in_progress`. Reconcile the change through the M2 implementation/handoff and any affected M3A source contracts.
- Main documentation v1.2 updates do **not** merge M1 or Mae's UI code.
- Codex M3A should begin from the latest reviewed **feat/m1-supabase-foundation** code and bring in this docs-only main update through a reviewed Git merge or cherry-pick. Do not reset or rewrite history.
- Before touching any shared files, inspect Git status and compare M1's frontend with Mae's November 7 **UI-UX-Version-1** branch; coordinate integration instead of overriding her refinements.
- Use an independent **feat/m3a-google-classroom-api** branch for M3A, keep its changes away from Leah's M2 task files. No unrequested PR, merge, deploy, billing changes or remote project mutation.
- Update checklists and a short evidence log for each gate; distinguish code implemented, test passed, externally blocked and future work.

## 8. Official reference links

- [Kyu Lecture Companion — simulated shared-transcript pilot v0.1](../experiments/KYU_LECTURE_COMPANION_SIMULATED_PILOT_v0.1.md) — optional post-MVP research, not implemented.
- [Leah M2 Personal Tasks — professional implementation handoff](../handovers/M2_PERSONAL_TASKS_LEAH_TAGLISH_HANDOFF_v1.0.md) — source-backed starting contract and tests.

- [ADR-003 — mandatory simplified personal completion amendment](../decisions/ADR-003_2026-11-08_SIMPLIFY_PERSONAL_PROGRESS.md) (internal Kyu decision)

- [Google CourseWork create — project association](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/create)
- [Classroom coursework management](https://developers.google.com/workspace/classroom/guides/manage-coursework)
- [Classroom OAuth scopes](https://developers.google.com/workspace/classroom/guides/auth)
- [Student modifyAttachments](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments)
- [Student turnIn](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn)
- [StudentSubmission resource/read-back](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions)
- [Personal Google Classroom class eligibility](https://support.google.com/edu/classroom/answer/6020273)

## 9. Optional post-MVP research — Kyu Lecture Companion (simulation-first)

**Status: PROPOSED / DOCUMENTATION ONLY, November 10, 2026.** Not part of the November 26 required acceptance path. No application code, Supabase schema, Realtime policies, billing, live Google Meet capture or transcription was changed by this amendment.

### Product hypothesis and scope

- Students launch the *official* Google Meet URL in a separate browser tab or window when a teacher legitimately shares one; Kyu shows the companion notes UI on its own authenticated course/lecture route. Kyu does **not** iframe or proxy the actual Meet video or claim to receive Google's live captions. If no verified Meet link is available, do not fabricate one.
- For the first pilot, a designated authorized demonstrator starts **one simulated lecture session**. Prepared Taglish transcript segments (synthetic teaching content) are emitted at believable intervals into **one** class-scoped feed through actual Supabase Realtime. Multiple signed-in, explicitly permitted test students receive the same segments. The data source must visibly say **Simulated transcript — no Google Meet audio captured**.
- After the final segment, show a **prepared summary** labeled simulated. Optionally test a single server-side AI summary from *synthetic* text once appropriate privacy/provider approvals exist. No automatic cloud transcription, recording or hidden API charges. Bookmarks/private annotations belong to individual accounts, not the shared class transcript.
- This is a **separate module** from M3B's simulated Teams-style *LMS provider*. Do not label a lecture-session broadcast as a Microsoft/Google provider sync, or let a transcript imply any official coursework submission.

### Integration and architecture gates

1. **Isolation:** implement on a future dedicated experiment branch from a reviewed, integrated Auth/course baseline; no concurrent edits to Leah's academic task store, Mae's visual system, or M3A's provider handlers. Existing M1 tables represent per-user views, **not shared professor-to-student lecture membership**. Any lecture_sessions / membership / segment / bookmark records need a reviewed additive schema and per-member RLS; do not assume existing courses prove enrollment.
2. **One writer:** authorize exactly one synthetic transcript publisher per session, server-validate start/stop and monotonic segment sequence, persist finalized segments for replay, and support reconnect/catch-up. Broadcast only to an **authenticated, private course/session channel** with explicit per-user membership authorization; a guessed room ID must grant no access.
3. **Free-tier protection:** begin with 2–5 test accounts and short scripted sessions; verify current Supabase Realtime connection, message, throughput and database quotas before a run; set demo/session/event caps, avoid per-word fan-out, and stop rather than upgrading/billing automatically. For planning, a 30-minute demo with one segment every 20 seconds and 5 receivers means roughly 90 published segments and ~450 deliveries, plus protocol/other messages; confirm provider accounting in usage dashboards.
4. **Accuracy and provenance:** the demo proves genuine multi-client delivery and session authorization, **not** genuine transcription or a Meet API integration. Never represent prepared captions as real speech recognition, teacher quotes, or Google-generated notes. Demonstrate one teacher-authorized source → one shared transcript, with individual student notes distinct.
5. **Privacy and institutional gate:** teacher authorization alone is not automatically sufficient permission to record or distribute everyone else's speech. A future real-audio design needs participant notices/appropriate consent, school policy review, retention/deletion controls, access revocation, source auditing and an authorized capture/Meet artifact mechanism. Google Meet's post-meeting transcript APIs cannot be assumed to stream live captions into Kyu.
6. **Acceptance for the simulation only:** two independent authenticated test users see ordered segments near-simultaneously; unauthorized and revoked users are denied; refresh/reconnect catches missed segments without duplicates; Start/Stop is publisher-only; one final prepared summary is correctly marked simulated; private bookmarks are isolated; dark/light/mobile views use the approved Kyu system; no new paid dependency.

### Suggested work order and parallel ownership

- **Leah / M2:** proceed now with authenticated Personal Task CRUD, To do/Done-only migration and cross-screen consistency on her own branch. See the dedicated Taglish handoff; the pilot must not touch her schema or stores.
- **Technical lead / M1:** finish delivered registration and password-recovery PKCE acceptance using the corrected origin without disabling confirmation or bypassing default SMTP limits.
- **Technical lead / M3A:** proceed through G2 real course and coursework *reads* with properly authorized accounts; no live submission claims before G3–G6.
- **Technical lead / optional design packet:** independently write a lecture session data contract, authorization threat model, synthetic transcript fixtures and a no-spend Supabase Free-plan test budget. This is safe to prepare in parallel; defer the runtime implementation until task/provider integration surfaces are stable.
- **Mae / UI:** review any future Lecture Companion panel against the approved composite and appearance themes; no UI branch modifications are authorized by this note.

**Decision gate:** owner acceptance of M1/M2/M3A priorities and explicit authorization of a separate simulated pilot are required before implementation, DB migrations, recording, new external AI providers, or production deployment.
