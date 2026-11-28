# CourseBridge Stabilization & Student Self-Service Onboarding

**Date:** November 28, 2026  
**Worker Commit:** `ad67b00` (`h07-coursebridge`) merged at `ffd2470`, E2E SQL assertion repair at `e381e76`  
**Schema Constraint Preserved:** Zero objects placed outside the `coursebridge` schema (`tests/database/coursebridge-isolation.test.mjs` and `coursebridge-supabase-migration.test.mjs` pass).

---

## 1. Student-Only Self-Service Registration (`coursebridge/`)

- **Migration & Schema Parity:** `coursebridge/supabase/migrations/20261128120000_student_self_registration.sql` (matched in `coursebridge/src/server/schema.sql`):
  - Grants `insert (email, password_hash, role, display_name)` on `coursebridge.cb_people` to `cb_runtime` with RLS policy `cbp_register_student_runtime` (`with check (role = 'student')`), preventing runtime teacher escalation at the DB boundary.
  - Adds `coursebridge.cb_auth_rate_limits` (`cb_runtime`-only, RLS enabled/forced, revoked from `public`, `anon`, `authenticated`, `cb_app`) for serverless-safe registration throttling.
- **Transactional Service & Endpoint:**
  - `registerStudent()` (`coursebridge/src/server/auth.ts`) validates `displayName` (`1..120`), normalized email, `password` (`8..128`), optional `joinCode` (`^[A-Z2-9]{6}$`), throttles via `cb_auth_rate_limits` (`429`), hardcodes `role = 'student'`, and runs `cb_people` insert + `cb_join_class(joinCode)` in one atomic transaction (`404 INVALID_JOIN_CODE` rolls back user creation; `23505` duplicate email maps cleanly to `409`).
  - `POST /api/auth/register` enforces same-origin (`sec-fetch-site` + `sameHost`), rejects `role !== undefined && role !== 'student'` (`403 FORBIDDEN`), sets `Cache-Control: no-store`, issues `cb_session`, and returns `201 { role: 'student', enrolledCourseCount }`.
- **OAuth `?next=` Continuation:** `coursebridge/src/server/next-url.ts` (`sanitizeNext` / `withNext`) preserves `/oauth/authorize?...` across `/login` <-> `/register` without open redirects.
- **Demo & Teacher Isolation Preserved:** `briautomates`, `jieunwemix1313`, designated teacher accounts, and cross-student submission isolation remain intact and explicitly asserted in `coursebridge/tests/registration.test.mjs`.

---

## 2. Kyu `simulated_lms` Connector & AI Unlock

- **429 Retry & Lease Decoupling (`h03-autosync`, `h04-db-security`):** `CourseBridgeClient` retries bounded `429`/`5xx` GET/HEAD requests honoring `Retry-After` and fails immediately on `401`; `syncSimulatedLms` supports `leaseId`, `heartbeat`, `trigger`, `syncWatermark`, and `expireConnection: true` on `401 RECONNECT_REQUIRED`.
- **Allowlist-Free CourseBridge Knowledge (`h07-coursebridge`):** `src/server/ai/{knowledge,assistant}.ts`, `src/app/api/ai/chat/route.ts`, and `scripts/ai-ingest.mjs` remove `syntheticOwner`, `syntheticFile`, `syntheticStudyQuestion`, `KYU_COURSEBRIDGE_PDF_COURSE_IDS`, and `KYU_AI_SYNTHETIC_QUESTIONS_JSON` gates while preserving `KYU_AI_KNOWLEDGE_ENABLED`, `ai_current_access`, live `fetchCourseBridgeDocument()` rechecks, and `401 -> 409 PROVIDER_EXPIRED`.

---

## 3. Verification Status

| Suite / Check | Target | Result |
|---|---|---|
| `coursebridge`: `npm run typecheck` | TypeScript (`coursebridge/`) | **PASS** (exit `0`) |
| `coursebridge`: `npm run lint` | ESLint (`coursebridge/`) | **PASS** (exit `0`) |
| `coursebridge`: `npm test` | Contract, RLS, storage-auth, `registration.test.mjs` | **PARTIAL (`30/32` pass, `0` fail, `2` skipped)** — `academic-seed.test.mjs` & `postgres.test.mjs` skipped (require native PostgreSQL `target` / `DATABASE_URL`) |
| `coursebridge`: `npm run build` | Next.js `16.4.6` production build | **PASS** (`30/30` static/dynamic routes compiled cleanly) |
| Kyu DB + Contract tests (`simulated_lms` & `coursebridge-*`) | `tests/database/{simulated-lms,coursebridge-isolation,coursebridge-supabase-migration,personal-progress-guard}.test.mjs` + contracts | **PASS** (included in `55/55` DB and `140/140` contracts) |
| Full E2E script (`tests/e2e/m3b-simulated-lms.e2e.mjs`) | Subtests `1..8` against live CourseBridge + PGlite | **`NOT RUN`** (static lint + `node --check` pass after `e381e76` SQL assertion repair; live execution requires running CourseBridge server on `127.0.0.1:3555` + `.env.local`) |
| Hosted CourseBridge migration `20261128120000` & deploy | Supabase `coursebridge` schema + Azure/Cloudflare | **`BLOCKED`** (awaiting explicit owner authorization) |
