# Kyu Functional Stabilization Milestones

**Branch:** `Kyu-stabilization`  
**Stabilization Baseline:** `557bcf5e93f84ea84bd2f106f915cecb5d524d4c` (`feat(classroom): checkpoint Kyu connector stabilization`, Nov 28, 2026)  
**Integrated Backend Candidate SHA:** `e381e76ccfda9e012a61ba126f1d2e453ed2defa`  
**Current Milestone Verdict:** `KYU_FUNCTIONAL_STABILIZATION_BLOCKED` *(Local backend/DB/contract/build stabilization COMPLETE and PASS; hosted deployment, Supabase Auth SMTP, Google OAuth live consent/teacher reconnect, Wave 5 Mae UI integration, and live hosted E2E acceptance remain BLOCKED on owner authorization and external credentials.)*

---

## Milestone Dependency Summary

| Milestone | Scope | Swarm Owner(s) | Wave | Merge SHA | Local Verification | Hosted Status |
|---|---|---|---|---|---|---|
| **M-STAB-0** | Worktree isolation (`LMS-kyu-stabilization`), baseline verification (`115` contracts / `47` DB / `tsc`), contract freeze & file ownership matrix | `coordinator` + `h01..h08` | Wave 0 | `557bcf5` | `PASS` | `BASELINE` |
| **M-STAB-1** | DB Wave 1 migration (`20261128100000`: course metadata, `course_topics`, `course_sync_families`, personal-only progress RLS/trigger/`42501`, `kyu_google_sync` family preservation, `LEFT JOIN` snapshot), OAuth incremental/proxy fixes, Auth resend/SMTP reporting, native Classroom resource reader | `h04-db-security`, `h02-auth-oauth`, `h01-connector` | Wave 1 | `fcc3718` | `PASS` (`124` contracts, `53` DB, `6+5` lecture, `tsc`, `eslint`) | `PENDING_DEPLOY` |
| **M-STAB-2** | DB Wave 2 migration (`20261128110000`: `lease_id`/heartbeat, `kyu_sync_claim_due_account` `SKIP LOCKED`, `submitted_at` nullability & `topics.topicId`, canonical PDF `ai_material_sources`, `ai_current_access`, `revoke_google_access`, `course_diagnostics`), unified `syncConnectedAccount`, bounded 1-VM scheduler & systemd units, allowlist-free Classroom PDF discovery & Nemotron 3.5 `2048`d worker | `h04-db-security`, `h03-autosync`, `h05-pdf-entitlement` | Wave 2 | `bce4e8b` | `PASS` (`136` contracts, `55` DB, `6+5` lecture, `tsc`, `eslint`) | `PENDING_DEPLOY` |
| **M-STAB-3** | Allowlist-free Google Classroom free-form AI, 9-state `AiStudyStatus`, `retrieve_lexical` `counts.indexed > 0` gate, live `revokeGoogleAccess`, document bidi sanitization, Gemini->Gemma fallback (`n8n/kyu-ai-assistant.json`, `n8n-answer.ts`) | `h06-ai-retrieval` | Wave 3 | `4e7d34b` | `PASS` (`140` contracts, `55` DB, `6+5` lecture, `tsc`, `eslint`) | `PENDING_DEPLOY` |
| **M-STAB-4** | CourseBridge `20261128120000` student-only self-registration, DB rate limits, atomic optional `joinCode`, `next` OAuth preservation, allowlist-free `simulated_lms` AI entitlement, `m3b-simulated-lms.e2e.mjs` update + SQL assertion repair (`e381e76`) | `h07-coursebridge` + `coordinator` | Wave 4 | `ffd2470` / `e381e76` | `PASS` (`140` Kyu contracts, `55` DB, `30/32` CourseBridge + `2` skipped native-PG; live HTTP E2E `NOT RUN`) | `PENDING_DEPLOY` |
| **M-STAB-5** | Integrated regression, dual production builds (Kyu `33/33` + CourseBridge `30/30`), independent H08 security/negative audit, MAE UI handoff contracts, acceptance docs & checkpoint | `h08-qa-audit` + `coordinator` | Wave 5 | `HEAD` | `PASS` (local builds & deterministic suites) | `BLOCKED` (external gates) |
| **M-STAB-6** | Owner-authorized deploy (Supabase migrations, Azure VM + `kyu-academic-sync.timer`, Cloudflare Pages, n8n workflow import), SMTP & Google OAuth live remediation, Mae UI handoff adoption, live E2E replay | Human Owner + Mae (UI) | Post-Swarm | — | — | `BLOCKED` |

---

## Protected Scope Invariants Preserved

- **Canonical Checkout Isolation:** `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS` remained untouched on `main` (`ee6e2a7`) throughout all waves.
- **Mae Protected UI Boundary:** `0` edits to `src/components/**`, `src/app/(student)/**`, `src/app/(auth)/**`, `src/stores/**`, `src/app/globals.css`, `src/app/layout.tsx`, `src/app/not-found.tsx`, `src/lib/course-pastels.ts`, and `public/kyu/**`.
- **Lecture Companion Boundary:** `0` edits to `src/server/lectures/**` or `lecture_*` / `kyu_lecture_*` schemas and RPCs (`npm run test:lecture`: `6/6` contract + `5/5` DB pass).
- **Zero Unauthorized Infrastructure Mutations:** Zero remote pushes (`git push`), hosted SQL migrations, Azure/Cloudflare deployments, or live OAuth/SMTP mutations were executed.
