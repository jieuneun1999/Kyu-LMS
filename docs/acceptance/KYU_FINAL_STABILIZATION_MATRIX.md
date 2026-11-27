# Kyu Final Stabilization Verification Matrix

**Branch:** `Kyu-stabilization`  
**Stabilization Baseline:** `557bcf5e93f84ea84bd2f106f915cecb5d524d4c`  
**Verified Candidate:** `ffd2470` (Wave 5 suites + builds) -> `e381e76` (E2E SQL assertion fix, verified via `node --check` & `npx eslint`)  
**Principal Verdict:** **`KYU_FUNCTIONAL_STABILIZATION_BLOCKED`**  
*(All local backend contracts, isolated PGlite RLS/RPC suites, Lecture Companion regressions, CourseBridge registration/isolation unit suites, and both production Next.js builds pass. Live hosted deployment, external credentials/SMTP/OAuth gates, Wave 5 Mae UI adoption, native-PostgreSQL optional tests, and live hosted E2E acceptance remain open. Note: `A01–A29` labels were not defined in `557bcf5` or [KYU_DEFENSE_E2E_MATRIX.md](./KYU_DEFENSE_E2E_MATRIX.md), so gates are reported transparently by verified capability below without fabricating ID titles.)*

---

## 1. Local Deterministic Suites & Builds (Observed)

| Gate | Command / Target | Scope / Notes | Result |
|---|---|---|---|
| **Kyu TypeScript** | `npm run typecheck` (`tsc --noEmit`) | `ffd2470` (all TypeScript modules) | **PASS** (exit `0`) |
| **Kyu ESLint** | `npm run lint` (`eslint`) | `ffd2470` (`0` errors, `1` unused-var warning in `tests/database/mai-knowledge.test.mjs:118`); `e381e76` `npx eslint tests/e2e/m3b-simulated-lms.e2e.mjs` (`0` errors) | **PASS** (exit `0`) |
| **Kyu Contracts** | `npm test` (`tests/contracts/*.test.mjs`) | `ffd2470`: `140/140` subtests (`0` fail, `0` skipped) covering OAuth/auth, Google reader/snapshot, scheduler/backoff, Classroom/CourseBridge PDFs, 9-state AI, n8n Gemini->Gemma, document sanitization | **PASS** (`140/140`) |
| **Kyu Isolated DB** | `npm run test:db` (`tests/database/*.test.mjs`, PGlite) | `ffd2470`: `55/55` subtests (`0` fail, `0` skipped) covering `personal-progress-guard`, `google-sync`, `mai-knowledge`, `simulated-lms`, `google-submissions`, `personal-tasks`, `coursebridge-isolation`, `coursebridge-supabase-migration` | **PASS** (`55/55`) |
| **Lecture Companion** | `npm run test:lecture` | `ffd2470`: `6/6` contract + `5/5` DB (`0` fail, `0` skipped) | **PASS** (`11/11`) |
| **Kyu Prod Build** | `npm run build` (`next build --webpack`) | `ffd2470`: `33/33` pages generated, exit `0` | **PASS** (exit `0`) |
| **CourseBridge Checks** | `npm run typecheck`, `npm run lint`, `npm run build` in `coursebridge/` | `ffd2470`: TS `0`, ESLint `0`, Next.js build `30/30` routes `0` | **PASS** (exit `0`) |
| **CourseBridge Tests** | `npm test` in `coursebridge/` | `ffd2470`: `30/32` pass, `0` fail, `2` skipped (`academic-seed.test.mjs` & `postgres.test.mjs` require native PostgreSQL `DATABASE_URL`) | **PARTIAL (`30/32`, `2` skipped)** |
| **Simulated LMS Live E2E** | `tests/e2e/m3b-simulated-lms.e2e.mjs` | SQL assertions repaired at `e381e76` (`node --check` + `eslint` exit `0`); full live run requires live CourseBridge process on `127.0.0.1:3555` + `.env.local` | **`NOT RUN` (live)** |

---

## 2. Independent Negative-Test & Security Matrix (`h08-qa-audit`)

| Security / Integrity Invariant | Verification Source | Result |
|---|---|---|
| **Protected Mae UI & Lecture Companion boundary (`0` unauthorized edits)** | `git diff --name-only 557bcf5..e381e76` (verified `0` edits under `src/components/**`, `src/app/(student)/**`, `src/app/(auth)/**`, `src/stores/**`, `src/server/lectures/**`, or `lecture_*` migrations) | **PASS** |
| **Cross-account isolation & session switching** | `personal-progress-guard.test.mjs`, `google-sync.test.mjs`, `mai-knowledge.test.mjs`, `coursebridge/tests/registration.test.mjs` (`briautomates`/`jieunwemix1313`/fresh students), `X-Kyu-Student` mismatch `401 SESSION_CHANGED` | **PASS** (local) |
| **RLS & privilege separation** | PGlite: `anon`/`authenticated` rejected (`42501`) on `kyu_private.*`, `kyu_google_sync`, `kyu_ai_knowledge`, `kyu_sync_claim_due_account`; `cb_runtime` blocked from `role = 'teacher'`; `cb_app` blocked from `cb_auth_rate_limits`; `enrollmentCode` stripped at reader/SQL/snapshot | **PASS** (local) |
| **`Cache-Control: private, no-store` & secret suppression** | `academicRequest`, `taskRequest`, `auth/callback`, `auth/confirm`, `citations/[itemId]`, CourseBridge `/api/auth/register` (`no-store`), `safe-diagnostics.test.mjs`, `n8n/kyu-ai-assistant.json` `creds: []` | **PASS** (local) |
| **Personal-only progress mutation guard** | `20261128100000` RLS + trigger `kyu_enforce_personal_task_states` + `m3a_set_provider_progress` (`42501`) + `POST /api/academic-items/[itemId]/progress` (`403 PROVIDER_PROGRESS_READ_ONLY`), historical rows preserved | **PASS** (local backend; Wave 5 UI toggle cleanup handed off to Mae) |
| **Partial-sync submission retention & lease decoupling** | `google-read.test.mjs`, `google-sync.test.mjs`, `academic-sync-scheduler.test.mjs` (`submission === undefined` retains receipts, `lease_id` survives OAuth version rotation, `401 -> expireConnection`) | **PASS** (local) |
| **Canonical 2048d PDF reuse & single-account revocation** | `mai-knowledge.test.mjs`, `classroom-pdf.test.mjs` (`discover_google` deduplication, `revoke_google_access` preserves chunks for other students, `retrieve_lexical` gated on `counts.indexed > 0`, bidi sanitization) | **PASS** (local) |

---

## 3. Open External, Deployment & Acceptance Gates (`BLOCKED` / `NOT RUN`)

1. **Hosted Supabase Forward Migrations (Protected Action):** Apply `supabase/migrations/20261128090000_classroom_partial_snapshot_freshness.sql`, `20261128100000_kyu_stabilization_wave1_resources_and_progress.sql`, `20261128110000_kyu_stabilization_wave2_sync_and_entitlement.sql`, and `coursebridge/supabase/migrations/20261128120000_student_self_registration.sql` cleanly in dependency order and verify migration ledger.
2. **Supabase Auth Email & URL Configuration (External Gate):** Fix live SMTP `535` authentication failure, configure `Site URL` and allowed `Redirect URLs` to the public HTTPS origin.
3. **Google Cloud OAuth & Designated Account Reconnect (External Gate):** Add/publish OAuth test users (or complete verification), reconnect `jieunminn@gmail.com` (teacher) and designated student accounts so `announcements.readonly`, `courseworkmaterials.readonly`, `topics.readonly`, and `drive.readonly` grants exist natively and resolve native roster + OOP PDF entitlement.
4. **Azure VM, Worker Units, Backfill & n8n Import (Protected Action):** Deploy integrated Kyu + CourseBridge builds, install/enable `kyu-academic-sync.{service,timer}`, update `kyu-knowledge-worker.service` (`--sync-first` removed), run one-time `scripts/ai-ingest.mjs --once --enqueue-embedding-backfill`, and import updated `n8n/kyu-ai-assistant.json` into live n8n (`MAnq0u2Xp08IrrXr`).
5. **Cloudflare Pages Public Release & Reverse-Proxy Headers (Protected Action):** Deploy compatible Kyu + CourseBridge builds forwarding `Host` and `X-Forwarded-Proto: https` accurately.
6. **Mae Wave 5 Protected UI Adoption:** Integrate the additive backend contracts documented in [KYU_BACKEND_INTEGRATION_CONTRACT.md](./KYU_BACKEND_INTEGRATION_CONTRACT.md) (hide/disable provider checklist toggles, render `classroomMaterials` + expanded `knowledgeLabels`, incremental scope upgrade buttons, `resendConfirmation`, `section`/`topics`/`submissionReceipt` display, 9-state AI drawer error messages, CourseBridge card copy).
7. **Live Hosted E2E & Native-PG Verification:** Execute CourseBridge native-PG tests (`academic-seed.test.mjs`, `postgres.test.mjs`), live `m3b-simulated-lms.e2e.mjs`, fresh-account registration -> Classroom/CourseBridge OAuth -> sync -> PDF AI -> Gemini->Gemma fallback, and live Lecture Companion sanity check.
