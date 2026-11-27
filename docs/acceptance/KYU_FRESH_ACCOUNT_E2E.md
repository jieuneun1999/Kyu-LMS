# Fresh Account Onboarding & Hosted E2E Acceptance

**Date:** November 28, 2026  
**Candidate Commit:** `e381e76ccfda9e012a61ba126f1d2e453ed2defa` (`Kyu-stabilization`)  
**Status:** **Local Contract & Flow Fixes `PASS` / Live Hosted Fresh-Account E2E `BLOCKED`**

---

## 1. Root Causes Resolved in Code (`h02-auth-oauth`, `h05`, `h06`, `h07`)

1. **Silent/Misleading Email Confirmation & Recovery Handling:** `register()` and `recoverPassword()` (`src/server/auth/actions.ts`) now classify rate-limit (`429`) and SMTP delivery (`5xx`) errors explicitly instead of claiming `"check your inbox"`, and export `resendConfirmation()` with email normalization and bounded cooldown.
2. **Public Domain Reverse-Proxy & Redirect Hygiene:** `resolveRedirectOrigin()`, `safeNextPath()` (`src/lib/auth/site-url.ts`), and `requireRequestOrigin()` (`oauth.ts`) honor validated `x-forwarded-proto: https` + matching host headers while blocking open redirects across `/auth/callback` and `/auth/confirm`, and read `NEXT_PUBLIC_SITE_URL` dynamically via bracket access so production bundles do not freeze staging origins.
3. **No Pilot Allowlist Lockout for Newly Registered Students:** Removed `KYU_GOOGLE_PDF_OWNER_IDS`, `KYU_GOOGLE_PDF_COURSE_IDS`, `KYU_AI_SYNTHETIC_QUESTIONS_JSON`, `KYU_AI_SYNTHETIC_OWNER_IDS`, `KYU_AI_SYNTHETIC_FILE_HASHES`, and `KYU_COURSEBRIDGE_PDF_COURSE_IDS` from runtime OAuth consent, `GET /api/connections/google`, `syncGoogleClassroom`, `scripts/ai-ingest.mjs`, `knowledge.ts`, `assistant.ts`, and `chat/route.ts`.
4. **Immediate First-Connection Sync:** Both Google Classroom (`submission` excluded) and CourseBridge OAuth callbacks execute a bounded `20s` initial `oauth_callback` sync via `syncConnectedAccount` while preserving the OAuth grant if initial sync hits a transient error.
5. **CourseBridge Student Self-Service Onboarding:** Added `/register` + `POST /api/auth/register` + `?next=/oauth/authorize?...` preservation so newly registered Kyu users can also self-register a student account in CourseBridge and join a class in one atomic transaction.

---

## 2. Verification Coverage vs Open External Blockers

| Check | Coverage Level | Outcome |
|---|---|---|
| Registration SMTP/rate-limit classification, `resendConfirmation`, `resolveRedirectOrigin`, `safeNextPath` | `tests/contracts/auth.test.mjs` | **Local `PASS`** (`140/140` contract suite) |
| Incremental Google OAuth (`mode=read|optional|drive|teacher`), `x-forwarded-proto: https`, pilot-free `pdfAccessRequired` | `tests/contracts/google-oauth.test.mjs` | **Local `PASS`** |
| Arbitrary new UUID Classroom PDF discovery, canonical reuse, free-form Learn/Practice, and single-student revocation | `tests/contracts/{classroom-pdf,mai-assistant}.test.mjs`, `tests/database/mai-knowledge.test.mjs` | **Local `PASS`** |
| Fresh CourseBridge student self-registration -> OAuth PKCE -> sync -> PDF -> submit -> teacher return -> cross-student isolation | `coursebridge/tests/registration.test.mjs` (PGlite); `tests/e2e/m3b-simulated-lms.e2e.mjs` subtest #8 (HTTP E2E fixed at `e381e76`) | **CourseBridge PGlite `PASS` / Live E2E `NOT RUN`** *(requires running server on `127.0.0.1:3555`)* |
| Live Supabase Auth email delivery (`535` SMTP fix), live Google OAuth test-user/consent publish, live end-to-end browser sign-up -> Classroom + CourseBridge -> PDF AI on public URL | Hosted environment | **`BLOCKED`** *(awaiting owner SMTP credentials, Supabase URL config, Google OAuth publishing/test users, and hosted deploy)* |
