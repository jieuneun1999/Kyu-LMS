# Kyu current state

## Active milestone

**M-STAB-6 real-account local acceptance (Nov 28): `DEMO_READY_WITH_EXTERNAL_BLOCKERS`.** The local candidate ran against hosted Supabase with real accounts. Classroom sync, teacher posting from Kyu, student turn-in from Kyu, teachers-only course knowledge, 60-second sync for active users and the DeepSeek assistant passed. Hosted migrations through `20261128160000` are applied. CourseBridge acceptance and the Azure rollout remain open. See the [acceptance and Codex handoff](docs/acceptance/KYU_M_STAB_6_LOCAL_ACCEPTANCE.md) and [checkpoint](checkpoints/checkpoint-KYU-M-STAB-6.md).

**Mae UI and stabilization integration (Nov 28).** The isolated integration joins Mae’s layout with the verified backend. Both builds, both regression suites, native migrations and the local browser walkthrough passed. Kyu runs on loopback port 3496 and CourseBridge on 3556. Same-data visual comparison and live provider acceptance remain open. Hosted rollout is deferred. See the [integration report](docs/acceptance/KYU_MAE_STABILIZATION_INTEGRATION.md) and [checkpoint](checkpoints/checkpoint-KYU-MAE-STABILIZATION-INTEGRATION.md).

**Independent stabilization verification (Nov 28) — `KYU_BACKEND_VERIFIED_WITH_EXTERNAL_BLOCKERS`.** The isolated Codex branch is based on the remote stabilization tip `8951195`. Fresh Kyu regressions and build, native PostgreSQL migration rehearsals, both CourseBridge native tests, and the repaired 10-case CourseBridge HTTP suite passed. Student 2's existing public Classroom account completed sync and returned real Learn, Practice and Plan responses for Discrete Mathematics. Hosted candidate rollout and Mae's new UI bindings remain open. Briautomates was preserved. See the [verification ledger](docs/acceptance/KYU_CODEX_INDEPENDENT_VERIFICATION.md) and [session checkpoint](checkpoints/checkpoint-KYU-CODEX-INDEPENDENT-VERIFICATION.md).

**Kyu backend & provider stabilization mass swarm (Nov 28): `KYU_FUNCTIONAL_STABILIZATION_BLOCKED` (local verified at `e381e76`; hosted rollout & live gates open).** Isolated worktree `LMS-kyu-stabilization` (`Kyu-stabilization`, baseline `557bcf5`) integrated Waves 1–4 across Google Classroom resources/topics/announcements/materials, personal-only progress enforcement (`42501`/`403`), auth resend/SMTP error honesty & reverse-proxy OAuth fixes, unified sync service + 1-VM `SKIP LOCKED` scheduler, allowlist-free canonical `2048`d PDF indexing & single-account revocation, 9-state Classroom/CourseBridge free-form AI + Gemini->Gemma fallback, and CourseBridge student-only self-registration. Local deterministic suites and both Next.js builds pass (`140/140` contracts, `55/55` DB, `6/6 + 5/5` lecture, `30/32` CourseBridge with `2` skipped native-PG tests); hosted migrations, SMTP `535` fix, Google OAuth live consent/teacher reconnect, Mae Wave 5 UI handoffs, n8n import, and live E2E replay require owner execution. [Mass swarm checkpoint](checkpoints/checkpoint-KYU-MASS-SWARM-STABILIZATION.md) | [Final matrix](docs/acceptance/KYU_FINAL_STABILIZATION_MATRIX.md) | [UI handoff contract](docs/acceptance/KYU_BACKEND_INTEGRATION_CONTRACT.md)

**Classroom connector stabilization (Nov 28): `GOOGLE_CLASSROOM_INTEGRATION_BLOCKED`.** Local role discovery, one-time optional Classroom consent, submission history, and partial sync freshness are implemented. Provider-backed PDF eligibility, native ownership, complete resource sync, fresh onboarding, and public AI acceptance remain open. [Checkpoint](checkpoints/checkpoint-KYU-GCLASS-CONNECTOR-STABILIZATION.md)

**Kyu mascot and sign-in (Nov 27).** The sticker mascot, the approved Card sign-in choreography and Mae's `refinement/ui-ux-polish` UI pass ship together. Classroom and Teams sign-in buttons are removed. [Mascot checkpoint](checkpoints/checkpoint-KYU-MASCOT-SIGNIN.md)

**CourseBridge performance (Nov 27).** The optimized build is live on Azure and Cloudflare Pages. In the same-Azure-host comparison, median student dashboard response time fell from 4.09 s to 1.70 s. Student and teacher class detail improved by 27% and 30%. [Performance checkpoint](checkpoints/checkpoint-COURSEBRIDGE-PERFORMANCE.md)

**Hosted final demo data consolidation (Nov 24): HOSTED_DEMO_DATA_PARTIAL.** The My Work status fix and exact test-item exclusions are live on Cloudflare Pages and Azure. Both public workspaces exclude the audited test courses and items. A sees nine current courses and B sees seven. Both retrieved the approved Ethics and Purposive Communication PDFs. Classroom roster and replacement verification remain open. [Active checkpoint](checkpoints/checkpoint-KYU-FINAL-DEMO-DATA.md)

**Public Azure transcription (Nov 24).** The service restarted with transcription enabled, without an expiry. Existing caps are 15 minutes and $0.03 per session. [Runtime readback](docs/acceptance/KYU_HOSTED_RELEASE_CONSISTENCY.md#separate-transcription-setting)

**Defense readiness (Nov 24): `DEFENSE_DEMO_BLOCKED`.** Automatic Classroom PDF indexing and the course tutor passed on the deployed app. A Gemini stall fix is live. The Lecture Companion, Meet, two-student and CourseBridge submission checks need one owner-assisted session. See the [defense report](docs/acceptance/KYU_DEFENSE_FINAL_REPORT.md).

The [tutor and embedding rollout](checkpoints/checkpoint-KYU-AZURE-STAGING.md#tutor-and-embedding-rollout--november-23-2026) moved private Azure staging to Nemotron 3.5 Embed 1B. All 16 eligible PDF indexes use the new model. Course study replies retain internal grounding and render without PDF citations. The fresh CourseBridge assignment passed scheduled indexing and gave the correct teaching reply. A fresh Google Classroom assignment remains unverified. The generation relay retries one transient server error within its deadline, and the free provider can still return 503.

The 4 GiB Azure private staging rollout is tracked in the [Azure staging checkpoint](checkpoints/checkpoint-KYU-AZURE-STAGING.md). Use the [deployment runbook](deploy/azure-staging/README.md) for the private preview and VM shutdown.

The native PDF indexing rollout uses the same Azure timer and n8n workflow for approved Classroom Materials and CourseBridge PDFs. On private Azure staging, all seven supplied workbooks matched their indexed downloads. Learn returned cited answers for both providers, Practice cited OOP, and Plan returned a live response. The course header and clickable Classroom PDF rows are deployed. The [PDF rollout record](checkpoints/checkpoint-KYU-AZURE-STAGING.md#native-pdf-indexing-rollout--november-23-2026) records the outstanding rendered Edge check.

The [My Work check](checkpoints/checkpoint-KYU-AZURE-STAGING.md#my-work-current-assignment-check--november-23-2026) records five current CourseBridge checklist rows for the approved student. The archived Ethics QA assignment and both existing confirmed submissions remain saved. Personal checklist and provider receipt statuses remain independent.

Private Azure staging saved two clips from the instructor's physical microphone and returned the same transcript to both enrolled students. The last clip at the deadline did not save, and the temporary capture window expired. **Reusable lectures with recording history are implemented and verified in an isolated Azure QA run and rolled out to private Azure staging.** Hosted migration `20261124100000` preserved all lecture history as 5 legacy recordings. The `f366751-azure-stage-20261123-ui-polish` release ran with transcription disabled. The owner's physical test saved a final clip reserved after the deadline. The UI polish adds Home sync, a merged recording panel, skeleton loading and mobile fixes. See the [recordings checkpoint](checkpoints/checkpoint-KYU-LECTURE-RECORDINGS.md). Each lecture keeps its Meet link and holds dated recordings with their own transcripts, resume and lecture-wide limits. The final-clip settlement race is fixed. See the [execution record](docs/KYU_LECTURE_RECORDINGS.md) and the [rollout checkpoint](checkpoints/checkpoint-KYU-AZURE-STAGING.md#lecture-recording-history--november-23-2026). A student-view recheck after the polish release remains.

**Stage 3 Lecture Companion is `STAGE3_PARTIAL_WITH_BLOCKERS`.** The review branch combines the saved Stage 3 baseline with the verified teacher sync fix. The [review checkpoint](checkpoints/checkpoint-STAGE3-LECTURE-REVIEW.md) records the branch, tested paths, and next live check. The [prior main checkpoint](checkpoints/checkpoint-STAGE3-MAIN-SAVE.md) records the earlier local save.

The final demo acceptance run verified the Stage 3 hosted migration and the original seven-course baseline. Both approved students synced the private Ethics and Purposive Communication QA courses from CourseBridge. Each QA PDF has 13 active NVIDIA vectors at 2,048 dimensions. The [Azure staging checkpoint](checkpoints/checkpoint-KYU-AZURE-STAGING.md) records the subsequent cloud acceptance and public HTTPS boundary.

The Stage 3 migration is recorded in hosted Kyu Supabase with eight RLS-protected lecture tables and three Realtime policies. The teacher’s Google Classroom connection was restored, and the first Kyu instructor grant is active for Discrete Mathematics.

The approved student enrolled in Discrete Mathematics, Object-Oriented Programming and Technopreneurship in Google Classroom. Kyu synced all three into the shared Supabase workspace. CourseBridge supplies Networking Fundamentals, Information Management, Data Structures and Algorithms, and Project Management. The former Google Classroom pilot is excluded from the local student workspaces. The private local receipt records seven distinct Meet links.

The regular local workspace at `http://127.0.0.1:3444/courses` shows the seven-course split for Briautomates. CourseBridge was renewed and synced on November 19. All seven Kyu Learn prompts returned an answer citing the matching approved PDF, including OOP on retry. Hosted Supabase verified one active PDF with 15 NVIDIA vectors per course. The isolated lecture test passed with a 4.77-second OpenRouter transcription, a Gemini summary and a cited lecture chat reply. Terra verified the signed-in teacher joined and left the Discrete Mathematics Meet. See the [retest checkpoint](docs/checkpoints/STAGE3_LECTURE_OWNER_ACTION.md#november-19-end-to-end-retest).

Signup offers Student or Teacher with Student as the default. Teacher requests show verification guidance. A verified course grant opens Teaching and the course’s lecture controls. Terra verified the Teacher account label, Teaching page and Add Lecture in Edge. See the [teacher setup record](docs/checkpoints/STAGE3_LECTURE_OWNER_ACTION.md#teacher-signup-and-scoped-teaching-access).

The hosted Discrete Mathematics pilot passed real OpenRouter upload transcription and a cited Gemini summary. Student 2 connected Classroom, joined Discrete Mathematics and received the exact Kyu lecture grant. Both students received a private Realtime event and read the same saved transcript and summary. Notes and bookmarks remained private. The rebuilt local app passed teacher Classroom sync and kept the existing teaching course current. The [closeout record](docs/checkpoints/STAGE3_LECTURE_OWNER_ACTION.md#two-student-access-and-teacher-sync) covers this pilot. The [Azure staging checkpoint](checkpoints/checkpoint-KYU-AZURE-STAGING.md) covers the later Meet and physical microphone sessions.

### Stage 2 design and implementation baseline

The Stage 2 design baseline passed sandbox acceptance on November 18, 2026. The [Stage 3 plan](docs/STAGE3_LECTURE_INTEGRATION_PLAN.md) records its source commit. Stage 3 uses that course and lecture layout with persisted sessions and verified access.

### Previous Stage 1 baseline (`4a8f76d`)

**Stage 1 is `LOCAL_STAGE1_BLOCKED`.** The isolated production candidate `KGyMxSi7mfzMsJkJBVV0H` runs at port 3460 on `codex/final-stage1-closeout`, based on `98a40b4`. Home responsiveness, core Auth and task flows, local Google contracts, the seven-course catalogue and indexes, and current asset delivery were verified. The normal-origin cutover, PDF controls, full browser submission walkthrough, loopback-only n8n and Linux execution remain open. See the [Stage 1 acceptance matrix](docs/FINAL_STAGE1_ACCEPTANCE.md), [local evidence](docs/FINAL_STAGE1_LOCAL_E2E.md), and [checkpoint](docs/checkpoints/FINAL_STAGE1_COMPLETE.md). The older checkpoints below retain their historical scope.

**Finalized subject catalogue verified locally on November 18, 2026.** The [interactive preview](http://127.0.0.1:3450/courses) returned exactly seven subject courses for the approved workspace. Each has its own indexed PDF from the owner's supplied lesson pack. Fresh Learn, citation, cross-course isolation, Plan and headed Edge checks passed. Three CourseBridge QA classes are archived and the old Google pilot is excluded from this workspace. The previous proxy remains on port 3444 after automatic approval blocked replacing it. See the [catalogue checkpoint](docs/checkpoints/FINAL_CORE_SUBJECT_CATALOGUE.md).

**FINAL-CORE-CF-READY local core paths verified on November 18, 2026. Full acceptance is still open.** The checkpoint is prepared for the owner-authorized `main` save from baseline `0bccde5e`. The cleaned standalone build serves port 3444 with legacy sample UI removed. The separate hybrid candidate on 3445 verified all 80 current assets from 3446. CourseBridge reconnected and its PDF receipt/feedback replay passed. n8n reached readiness 200 and the real assistant suite passed. A fresh citation painted in Edge at desktop and mobile sizes. The [local acceptance matrix](docs/FINAL_CORE_LOCAL_E2E.md) records the remaining visual, Google HTTPS, static feasibility and Linux checks, plus the rejected proxy replacement. See the [checkpoint](docs/checkpoints/FINAL_CORE_CF_READY.md), [run packet](docs/FINAL_CORE_CF_RUN_PACKET.md) and [execution record](docs/FINAL_CORE_EXECPLAN.md).

**FINAL-CORE slice 1 is `RELEASE_BLOCKED` for public use.** The owner authorized saving this progress to main on November 18, 2026. Implementation began on `codex/final-core-integration-release` from `6db5ce7`. CourseBridge now uses the existing hosted Supabase through a separate schema, restricted PostgreSQL login and two private buckets. Verified all 15 imported table fingerprints, 20 file hashes, hosted role and Storage isolation, and a real Kyu PDF submission, teacher feedback and same-item deadline resync. Original Kyu data was preserved before the explicit acceptance writes. Both Next.js 16.4.6 standalone apps passed local runtime verification with NVIDIA/Gemini through the existing n8n workflow. The Windows-built Workers candidate returned 500 in local `workerd`. The [hosting runbook](docs/FINAL_CORE_HOSTING.md), [ExecPlan](docs/FINAL_CORE_EXECPLAN.md), [integration checkpoint](docs/checkpoints/FINAL_CORE_SHARED_SUPABASE.md) and [main-save checkpoint](checkpoints/checkpoint-FINAL-CORE-MAIN-SAVE.md) hold the proof and remaining gates. Public HTTPS, valid production Google OAuth and delivered email, and scoped cleanup of the affected temporary QA session remain open.

## Saved M-AI baseline

**M-AI live assistant checks passed on November 15; full milestone remains `VERIFYING`.** The actual Kyu drawer returned real Gemini Learn, Practice and feedback answers grounded in the seven approved PDFs in Kyu AI Demo. Hosted readback found 105 real NVIDIA vectors at 2,048 dimensions. All seven visible answer/scope cases passed, every numeric citation had a source link, signed-in PDF access returned 200 and anonymous access returned 401. A useful cited answer was left open in Edge at that time. The immediate PDF viewer capture was gray, so visual page rendering remains unproven. See the [acceptance record](docs/checkpoints/M_AI_GEMINI_FINAL_ACCEPTANCE.md) and [main-save checkpoint](checkpoints/checkpoint-M-AI-MAIN-SAVE.md). Current services and browser state were not rechecked for the November 17 Git save.

The owner authorized committing and pushing this progress to main on November 17, preserving the source from `codex/mai-nvidia-rag` at baseline `035ebc05` and its scoped working changes. The containing commit identifies the saved source; local/remote readback confirms publication. One final n8n workflow was active at acceptance, serving loopback-only authenticated embeddings and answers. Superseded Kyu probes were archived. Both real webhooks passed and denied missing or incorrect tokens. A live hybrid retrieval evaluation found the expected support page first for all 21 synthetic corpus questions. The acceptance source passed 75 contracts, 31 database tests, typecheck, lint and production build.

Kyu uses `nvidia/nemotron-3-embed-1b` for passage and query embeddings; the local relay uses the existing native NVIDIA credential in n8n. Supabase stores the vectors. Gemini `gemini-3.5-flash-lite` generates course-grounded answers through the same workflow. Gemma fallback remains unproven after provider failures. The scoped prompt handles study explanations, practice and feedback, refuses unrelated or administrative actions, and abstains when lesson evidence is missing. Plan reads saved deadlines directly. The interactive local synthetic pilot permits typed questions; real private academic inference remains outside scope.

The [M-AI execution plan](docs/M_AI_EXECPLAN.md) and [NVIDIA checkpoint](checkpoints/checkpoint-M-AI-NVIDIA.md) record proof and remaining gates. Use the [owner acceptance guide](docs/checkpoints/M_AI_OWNER_ACCEPTANCE.md) for the local and hosted sequences.

## Accepted M3A baseline

**M3A G3–G6 is `DEMO_READY` for private Google Classroom DOCX and PDF submissions.** The canonical checkout is `LMS`. The integration for `main` combines the latest `UI-UX-Version-1` visual pass with verified student authentication, personal tasks, Google Classroom sync, and eligible submission.

The My Work follow-up was verified on five newly published, dated labs in the existing private class. All five have a Google-verified turn-in and matching attachment. Personal To do and Done persisted independently. The owner chose to keep the existing tasks visible. See the [publication checkpoint](docs/checkpoints/M3A_MY_WORK_2026-11-11.md) for the follow-up source, evidence, and recovery steps.

Live Classroom work uses Mae’s assignment detail, right-side submission panel, review and receipt, and mobile sheet. Connected courses use the same folder hero, tabs, and materials rail as the design branch. The live replay returned `TURNED_IN` with exactly one matching DOCX. The original ordinary assignment still routes submission to Classroom.

See the [integration record](docs/M3A_EXECPLAN.md), [live evidence checkpoint](docs/checkpoints/M3A_G3_G6_2026-11-11_CLOUD_ACCESS.md), and [pilot runbook](docs/integrations/M3A_GOOGLE_SUBMISSION_PILOT.md). The write pilot stays limited to the approved development account and class. The former linked checkout is archived outside the active Projects folder.

On November 13, a second student connected with read-only Google Classroom access after joining the private pilot class and being added to Kyu Dev's OAuth test users. Manual sync imported eight coursework items, and the dates for Labs 1–3 matched Classroom. The [read-sync checkpoint](checkpoints/checkpoint-M3A-SECOND-STUDENT-READ-SYNC.md) records the exact Lab 1 deadline and the repeatable test path.

## M3B CourseBridge simulated LMS — November 12

PR #1 merged the implementation into `main` at `4bc2e53`:
- `coursebridge/`: the separate Teams-style simulated LMS on port 3555 (PGlite + RLS, OAuth-lite PKCE).
- The Kyu `simulated_lms` provider: migration, adapter, routes, Settings card, materials rail, Updates and the submission panel.

**Status: DEMO_READY against hosted Kyu Supabase**, with CourseBridge running locally (decision D3).
- On 2026-11-12 the owner applied migration `20261112120000_m3b_simulated_lms_provider.sql` (SHA-256 `da64bfbc…6e8e82`) to the `Kyu` project. It is recorded under that version.
- Walked in the browser against hosted, with database readbacks:
  - Connect as the CourseBridge demo student.
  - Sync: 5 classes, 7 assignments, 8 materials, 5 announcements.
  - Two turn-ins through Mae's submission panel, each ending in "Simulation confirmed" with `official_state='unknown'`.
  - Teacher return with feedback, and a deadline edit that updated the same item with no duplicate.
- Fixed during the walk-through:
  - Simulated items now use Mae's `SubmissionPanel`, not a replacement panel.
  - CourseBridge UI writes no longer fail the same-origin check at `127.0.0.1`.
- Final local Kyu checks: typecheck, lint, build, 57/57 contracts and 29/29 `test:db`. The real HTTP E2E passed 8/8 after the atomic retry fix.

Evidence: [evidence/m3b/README.md](evidence/m3b/README.md) (hosted acceptance and screenshots), [ExecPlan](docs/M3B_EXECPLAN.md), [checkpoint](checkpoints/checkpoint-M3B.md).

Still open:
- Mae's visual sign-off.
- The disconnect flow on hosted. It is covered locally by the E2E.
- A hosted CourseBridge project, which needs owner approval.

The owner authorized landing PR #1 after the visible test. On November 12, the owner completed CourseBridge consent in regular Edge and the Kyu UI confirmed reconnection as Alex Reyes. A manual sync read five classes and 20 items. The Network Topology Report PDF showed Simulation confirmed with a verified receipt. The isolated HTTP suite also passed. QA student B remains available for a fresh connection using the [manual acceptance guide](docs/checkpoints/M3B_OWNER_MANUAL_ACCEPTANCE.md). The [file-level audit](evidence/m3b/finalization-audit.md) records the changes and remaining checks.

## GitHub save instruction

The owner authorized the scoped commit and push on November 11. [GitHub-save checkpoint](docs/checkpoints/M3A_G2_2026-11-11_GITHUB_SAVE.md) records the accepted source and the unimplemented submission boundary. This entry supersedes pre-save publication-status statements below. The containing commit and post-push Git readback identify the saved revision; no PR, merge, deployment, or new submission work is authorized by this save.

## Current accepted milestone — November 11

- **M3A G2 ACCEPTED / DEMO_READY.** Actual teacher publication, student enrollment, Kyu connection/manual sync, teacher edit/resync and disconnect/reconnect recovery passed. Canonical identity, one provider record, personal Done and original M2 data were preserved. A real course-associated study task also survived resync.
- Workspace C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-M2; existing feat/m3a-google-classroom-sync, HEAD57ab27f1b8eade77939e095a5c238ea6633a2909 with uncommitted implementation. No commit, push, merge or deployment.
- Current source197 inputs/SHA2568889fd1347e100525bef511eed8d82c1cb91a4f90aa96267174fab7c83faf0fb:45 contracts,17 DB tests, typecheck, lint, production build and private-value checks passed.21 local auth/HTTP/callback-log checks passed; actual two-user RLS/HTTP and concurrent sync tests passed after recovery.366 development/production browser artifacts scanned with no private-value findings.
- [Live acceptance](docs/M3A_G2_LIVE_ACCEPTANCE_2026-11-11.md), [accepted checkpoint](docs/checkpoints/M3A_G2_2026-11-11_ACCEPTED.md), [ExecPlan](docs/M3A_EXECPLAN.md), [active packet](docs/M3A_G2_RUN_PACKET.md).
- Hosted G2 migration/ledger already applied and verified under exact owner approval. Never replay it. Read-only connection and final succeeded sync independently confirmed; latest recorded last_sync_at2026-11-11T01:29:13.310365Z. Item2e85d032-baf0-4374-aa28-4f08e561900d remains Done/version2; study task169b03fb-813b-4774-b1ac-3c0bb91d5c94 remains high-priority To do/version3 with the real course association. Original M2 task unchanged.
- Exact Terra6.1Medium verified desktop and actual390×844 mobile light/dark, focused keyboard path, and1440×900 Settings/detail viewport without horizontal overflow. Captures are inline; file export is not claimed. Exact-size dark detail capture was during transition; settled dark detail was inspected separately. The browser was restored to light My Work, actual1912×885 viewport, All3/To do1/Done2.
- Runtime: owned Webpack dev server3444/session13071; standard pnpm dev selects the verified fallback. No dependencies/lockfile changed. Reviewed integration source is byte-identical; only next.config.ts and local dev command changed after review, with full current-source verification. Engineering instructions restored.
- Next action: owner can inspect the live accepted workspace. A subsequent explicit Git-save instruction can publish the scoped source/checkpoint; main, Leah, G3–G6 and deployment remain outside this slice.

## Earlier saved context

- Active milestone: M3A G1 connection UI + G2 real read sync. Status LOCAL IMPLEMENTATION VERIFIED / LIVE ACCEPTANCE BLOCKED; G2 not accepted, not RELEASE_READY.
- Workspace C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-M2; existing feat/m3a-google-classroom-sync at57ab27f1b8eade77939e095a5c238ea6633a2909 with uncommitted G2 changes. Main, Mae UI baseline and Leah branch preserved. No new commit/push/deploy.
- Authority: [packet](docs/M3A_G2_RUN_PACKET.md), [ExecPlan](docs/M3A_EXECPLAN.md), [ADR-005](docs/decisions/ADR-005_2026-11-10_GOOGLE_READ_SYNC.md), [acceptance](docs/M3A_G2_ACCEPTANCE.md), [current checkpoint](docs/checkpoints/M3A_G2_2026-11-11_HOSTED.md).
- Final source197inputs SHA256c29cc90d686cb040bb9da51ce1de3a21ee1a47344a9fcc6e73178beadf7b5bb3.45contracts/17disposableDBtests/TypeScript/lint0errors0warnings/build/private-value scan passed. Independent spec/security source review passed. This is local proof, not live G2 acceptance.
- Actual HTTP/Supabase: six academic endpoints deny anonymous/wrong owner; cross-site mutations rejected; own workspace matches real existing M2 tasks.21M1HTTP/callback-log checks passed. Existing-grant actual Google course read returned0courses/0items; no published teacher assignment or enrollment proven.
- Hosted schema: owner-approved20261110150000_m3a_google_read_sync.sql and one ledger entry applied November11 via existing CLI Management API; exact SQL hash/readback/permissions/RLS and retained1task/1state verified. Five migrations now. Fresh two-account HTTP returns providerReady/syncAvailabletrue; no provider-content student writes or progress reset.
- GUI exactTerra6.1Medium fresh CU-G2-02/03 discovery reports browsers[] and explicit Local browser use is disabled in Work settings. No native bypass; this is runtime evidence, not proof of displayed owner settings. Actual settings/OAuth/teacher-student coursework/resync/mobile/light-dark acceptance remains NOT_PROVEN.
- Runtime: one owned Next dev server on127.0.0.1:3444, session81793; actual HTTP200 after compile. No blind restart. Private config, QA credentials and raw evidence remain ignored.
- Next: owner restores current-session browser permission, then exactTerra6.1Medium retries directCU and executes named teacher/student publish-sync-edit-resync acceptance on unchanged source. Migration gate is closed successfully; do not reapply. Hold commit/push until actual acceptance as requested.
- M1/M2 history and remaining owner acceptance: [M2 acceptance](docs/M2_ACCEPTANCE.md), [saved checkpoint](docs/checkpoints/M2_2026-11-10_COMMIT.md). Prior realistic-workflow/deletion/email acceptance is not silently closed by G2 checks.
