# Checkpoint — FINAL-CORE-CF-READY

## Identity and authority

- Date: November 18, 2026, 01:48 Asia/Manila. Owner explicitly requested pause and a pending-task list.
- Workspace: `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS`; branch `codex/final-core-cloudflare-free-local`.
- Baseline/HEAD: `0bccde5e0d4253fc5898cb652d92303e912c77c8`. Current work is uncommitted. No new push or main merge.
- GUARDED envelope: [CF packet](../FINAL_CORE_CF_RUN_PACKET.md). One Sol writer; Terra 6.1 medium for browser operations and independent read-only review, no nested delegation/worktrees.
- Method: complete dedicated reads of installed Pstack 1.21.0 poteto-mode and figure-it-out; canonical Manual/Workflow/Routing/Craft sections, TypeScript guidance and source/authority retrieval recorded in [ExecPlan](../FINAL_CORE_EXECPLAN.md). No separate project verification skill was identified; existing executable scripts/tests are the contract.

## Current state

**PAUSED — partial implementation, not accepted as complete.** Do not continue testing, reconnect, sync, inference or implementation until the owner resumes. All Terra browser work stopped. No reconnect or sync was started before pause. All three fresh browser QA sessions recorded local scoped logout and the visible scratch task was deleted; no diagnostic browser process remains.

## Verified truth

- SECURITY-0 exact session and refresh token removed with UUID/owner/creation guards. Catalog inventory: two inbound cascades and no custom triggers. Independent Terra readback confirmed zero incident rows and unchanged unrelated session count 71 / identity fingerprint `f10ef9ae0ac8c1ccdc4ef78cb1449fa7`. No claim of immediate JWT invalidation.
- Five diagnostic regressions passed, including actual QA HTTP harness failed-input output. The original ignored browser harness was executed with a synthetic invalid URL: exit 1, empty stdout, fixed BROWSER_FAILED stderr. Seven historical browser probes suppress arbitrary console/error values. CourseBridge generic unexpected error logging now uses a fixed literal; its new regression is written but not yet run.
- Three disposable PGlite checks passed for exact deletion/cascades/idempotency and owner/timestamp mismatch rollback. No hosted migration replay.
- Optional build-time asset origin validation passed its focused test. Hybrid standalone production build passed compilation and TypeScript: `.next-cf`, build `FQ8H7SXbylSvfHtQeW3O9`. Initial attempt against `.next` hit Windows EBUSY from the old running standalone; separate `.next-cf` output corrected that packaging conflict. Inspect `.next` before relying on the old standard build again.
- Browser-only package: 80 current assets, 82 files including Pages headers/404, 1,827,563 bytes total, largest 241,720 bytes. Local HTTP proof verified all 80 hashes, immutable caching, 304, no credentials CORS, no cookies, denied private paths, exact Host and private/no-store application responses. No Functions/Worker invocation is used by this static-only design.
- Existing two-user personal task HTTP/Auth/RLS suite passed 10 checks, including create/edit/complete/reopen/delete, idempotency, cross-origin denial, cross-user denial and unchanged provider receipt IDs. Receipt: `docs/evidence/local/final-core/cf-personal-http.log`.
- Terra headed Edge recorded 548 asset responses from port 3446 with zero asset failures, zero hydration errors/page exceptions. Initial route/theme/viewport matrix passed 31/32; not full visual acceptance. Actual visible create/edit/delete passed; Home→My Work navigation and mobile focus trap passed. One main Learn request returned HTTP success. These partial observations do not prove the complete AI suite.
- Fresh pause health check: Kyu 3444 HTTP 200, CourseBridge 3555 HTTP 200/backend supabase, n8n readiness 5678 HTTP 200/status ok. Opening the n8n editor is not required for its service to run. Provider webhook/model success is a separate gate.
- Owner files preserved at prior hashes: AGENTS.md `76699ead7b3e70f66a2bdbd518577595718669857343a8d0db54ff0d479b7d3a`; .claude/launch.json `911d45141bfaac1fd993f8be763c5ea0b6a73ccb192ee926e660bb09ca687bed`.

## Live processes retained for owner access

- Kyu public local origin `http://127.0.0.1:3444`, fixed proxy PID 34400 → standalone 3445 PID 23948.
- Immutable asset origin 3446 PID 28108. Keep it running with the current CDN-prefixed build.
- CourseBridge 3555 PID 16084; n8n 5678 PID 31660. Recheck ownership before any later process action.
- Proxy currently has the isolated `/__static-proof` experiment enabled. Its cached bundle predates the recovery fixes; **do not run that proof until rebuilding and restarting only the owned proxy**. Main student UI is the actual full-stack application, not the experiment.

## Pending work, in resume order

1. Resolve the observed Bria CourseBridge reconnect state through normal approved synthetic PKCE, manual sync and independent receipt readback. Current simulated-submission probe returned 409. Then finish teacher assignment/PDF/feedback/deadline/disconnect/reconnect/storage/restart acceptance without touching the owner-reserved unconnected fixture.
2. Use a fresh actual AI answer's citation, not just a historical hardcoded ID, to investigate PDF access/rendering. Legacy citation probe returned 404. Finish Learn/Practice/Plan/context/refusal/isolation/timeout/retry with real NVIDIA/Gemini, explicitly separate controlled tests. Avoid exceeding the existing per-user rate budget.
3. Finish desktop 1440×900/mobile 390×844 both themes, first desktop-light detail retry, upload/receipt sheet and painted PDF, sign-in/refresh/account switch/logout, loading/error/keyboard states; reconcile network404 and unknown console categories without raw diagnostic output.
4. Rebuild and exercise static-client B proof after its newly added serialized actions, persisted idempotent recovery, owner binding and public-key validation. Verify reload/crash cleanup. Root authored these fixes; runtime/re-review pending. It is an isolated feasibility probe, not Mae's replacement UI.
5. Complete A/B/C architecture evidence. A has actual local hybrid proof, but asset-server outage/recovery and authenticated Server Actions remain to verify. C has only prior Windows 500 evidence; two bounded Ubuntu-only WSL probes timed out, no Linux runtime established. No Docker opened. Worker harness was changed to port 3448 and fixed diagnostic classification, not rerun. Assess existing Linux feasibility without global/admin changes or billable resources.
6. Re-review publish-tree restrictions and recovery fixes. Run full current-source contracts/database/type/lint/build/CourseBridge/native PostgreSQL/provider/security regressions, artifact secret scan (including `.next-cf`, Pages and B output), and bounded review-context packet. New package rejects unexpected paths/symlinks; immutable collision and rollback need complete acceptance. No full-suite pass is claimed for this working tree.
7. Finish required architecture/free-tier/local E2E/Azure deployment-plan documents, runnable future Linux process/proxy package, measured RAM/disk/CPU estimates, exact public origin/callback checklist, rollback and 19-row final acceptance matrix. Official Cloudflare/Next/OpenNext/Azure/n8n references were retrieved, but final capacity/deployment readiness is unaccepted.

## Boundaries and recovery

No Azure resources, billing changes, Docker, public Cloudflare deployment, hosted migrations, callback-console changes, provider credential export/regeneration, Git save or external messages in this milestone. Existing shared Supabase remains authoritative; preserve snapshots, ledgers, grants and receipts. Do not restore stale PGlite. Source changes are retained for review. No product redesign was made. Safe service availability is retained; pausing does not authorize shutting down unrelated local services.

## Exact next action

Wait for owner CONTINUE. Then read this checkpoint, the CF envelope and ExecPlan, reconcile Git/ports and current browser evidence, and resume the Bria reconnect gate before claiming provider/PDF acceptance.

Raw receipts/screenshots: ignored `docs/evidence/local/final-core/cf-browser-{matrix,flow,diagnostic}-20261118.json`, `cf-*.png`, `cf-assets-http.json`, `cf-kyu-build.log`. No screenshots are proof of unobserved steps. Independent reviewer identified concrete package/recovery issues; root applied fixes and must obtain a fresh verdict after runtime checks. This checkpoint is a pause record, not the final CF-ready acceptance.

## Resume update

The owner resumed, then added a closeout cleanup requirement. The prior pause status above is historical. [Current acceptance](../FINAL_CORE_LOCAL_E2E.md) records the resumed run.

- Restored the standalone app and hosted CourseBridge, with Kyu proxy 3444, Node 3445, assets 3446 and CourseBridge 3555. Fresh readiness and asset verification passed. The stage initially exceeded the startup budget, so the launcher now stores its owned PID before probing and allows a bounded three-minute wait.
- CourseBridge authorized synthetic reconnect, manual sync and visible receipt passed. Fresh provider replay independently verified PDF hash, teacher roster, returned feedback and stable item after deadline resync. The browser's Kyu session was revoked locally. Its isolated CourseBridge cookie was discarded, with server-side logout unconfirmed for that browser run.
- Auth Server Actions passed invalid password rejection, two identities, refresh and local logout. The Plan path passed and gated anonymous or unavailable-course requests. The n8n service reached port bind but was still returning readiness 503 at the last recorded check. Fresh grounded answers and PDF rendering remain open.
- Static experiment passed its login, API, task recovery, refresh, CourseBridge and logout path. The regular proxy was restarted without the experiment and returns 404 for it. Exact scratch scopes were empty on hosted readback.
- The owner-requested cleanup removed sample mode, built-in mock coursework and fabricated submission branches in source. Eighty-three contract tests passed after cleanup. The first cleaned production build and browser verification are still in progress. Existing live Kyu and CourseBridge use the preceding build until the cleaned candidate is accepted.
- Read [the architecture selection](../FINAL_CORE_CLOUDFLARE_ARCHITECTURE.md), [limits](../FINAL_CORE_FREE_TIER_BUDGET.md) and [future deployment plan](../FINAL_CORE_AZURE_DEPLOYMENT_PLAN.md). Templates are present. Linux WSL probing remains blocked and the current workerd replay failed in the preserved proxy path. There was no public infrastructure provisioning.

## Current local result

The cleaned production builds succeeded after restoring the live knowledge-status labels caught by the first typecheck. Port 3444 serves the cleaned same-origin build `sxjyH9I_yKjXD2GkI0mTO` via Node 3447. Port 3445 serves the cleaned hybrid candidate `Q-0E9JruS_yBYyWSbNI-9`; port 3446 serves its asset tree. Automatic approval rejected the proxy replacement command. The current proxy was preserved and the hybrid was verified directly. CourseBridge 3555 continues to use hosted Supabase. The local experiment is absent from the normal route.

n8n reached HTTP 200 readiness. The actual assistant verification passed live Learn/Practice/Plan, signed feedback, refusal, abstention and private citation authorization on the cleaned fallback. Terra clicked a fresh rendered citation and confirmed PDF page 3 painted on desktop and mobile. The mobile viewer initially scrolls horizontally. Mobile receipt, file, feedback and Escape handling passed. The 390×844 Home watermark overlaps the greeting. The cleanup did not change the Home hero.

All 80 current asset hashes passed. The Pages tree has 97 total files and 2,301,489 bytes including retained rollback files. Fresh 83 Kyu contracts, 35 database tests, 21 CourseBridge tests plus 2 native PostgreSQL cases, TypeScript and focused lint passed. The post-build browser scan found no legacy sample markers or configured private values. See [local acceptance](../FINAL_CORE_LOCAL_E2E.md) for coverage and the exact status of each gate.

The exact next release gate is to complete the remaining visual and public-origin checks on the selected architecture. Preserve the working fallback until the hybrid proxy cutover is available through an authorized operation. Remaining external dependencies include the approved HTTPS Classroom path and Linux host rehearsal. No public deployment or new Git publication was performed.
