# M3B — CourseBridge Simulated LMS: End-to-End Implementation Handoff v1.0

**Date:** November 12, 2026 (Asia/Manila)
**Status:** READY TO PLAN — no implementation, migration, deployment or hosted change has been made.
**Branch:** `feat/m3b-coursebridge-simulated-lms` (created from `main` at `964e857`)
**Intended executor:** Claude Code (single writer), under [AGENTS.md](../../AGENTS.md)
**Risk mode:** `GUARDED` — new external API contract, auth between two services, additive schema migration.
**Authority, in order:** [Master Plan v1.2 §3 M3B](../product/Kyu_Master_Implementation_Plan_v1.2.md) → [ADR-002](../decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) → [M3B test plan v1.2](../integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md) → [ADR-007 (PROPOSED)](../decisions/ADR-007_2026-11-12_SIMULATED_LMS_PROVIDER_IDENTITY.md) → this handoff.
**Contract:** [CourseBridge API v1 (OpenAPI 3.1)](../integrations/COURSEBRIDGE_API_v1.openapi.yaml)
**Design reference:** [CourseBridge prototype source](../design/coursebridge/CourseBridge_Prototype_v1.dc.html) and its [README](../design/coursebridge/README.md)

> North star for this slice: **a teacher publishes in CourseBridge → CourseBridge REST API → Kyu simulated-provider adapter → Kyu student workspace**, and a student's simulated turn-in travels back the same way and is independently read back. Every surface says *simulated*. Nothing claims Microsoft.

---

## 1. What exists today and what this branch adds

| Area | Verified state on `main` (`964e857`) | This handoff asks for |
| --- | --- | --- |
| Kyu app | Next.js 16 / React 19 / Supabase SSR; Home, My Work, Courses, Updates; M2 personal tasks; M3A Google read sync + private submission pilot (`DEMO_READY`, see [state.md](../../state.md)) | Add a second, clearly simulated provider beside Google without touching M2 task logic or Google verification |
| Provider types | `Provider = "google_classroom" \| "microsoft_teams"` in `src/features/academic-items/types.ts`; SQL CHECKs in M1 allow only those two (plus `personal`/`imported` on items) | Additive provider id `simulated_lms` (ADR-007) |
| M3B | Only the [test plan](../integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md); no code | A real, independent CourseBridge service + Kyu adapter |
| Design | Interactive CourseBridge prototype in Claude Design (browser-only state) | Port that UI to the real CourseBridge service, backed by its API |

The prototype is a **design and interaction reference**, not the implementation. Its local-storage state, metadata-only files and `window.localStorage` persistence are replaced by the service below.

---

## 2. Decisions to settle before code (B0 gate)

Record each answer in ADR-007 (accept or amend it) before B1. Recommended defaults are marked.

| # | Decision | Recommended | Why |
| --- | --- | --- | --- |
| D1 | Kyu provider id | **`simulated_lms`** with `provider_metadata.style = "teams_style"` and UI label **"Teams-style Simulated LMS"** | Master Plan v1.2 and the M3B test plan both say a mocked Microsoft source must not masquerade as `microsoft_teams`. The spec draft suggested `microsoft_teams_simulated`; that name embeds the vendor and invites confusion with real Graph records. If the owner prefers it, change only the string, not the separation rules. |
| D2 | Where CourseBridge runs | **Separate Next.js app in this repo at `coursebridge/`**, own `package.json`, own port (`3555`), started separately from Kyu (`3444`) | Kyu must reach it through real HTTP (test plan acceptance #2). Same repo keeps review and the contract in one place. Do **not** convert the root into a pnpm workspace in this slice. |
| D3 | CourseBridge persistence | **A separate Supabase project** (`coursebridge-demo`) with its own Auth, Postgres and Storage | Hard isolation from Kyu's data and RLS. Creating a hosted project is a protected action: owner approval required. Fallback if not approved: local Supabase (`supabase start`) for development plus a `coursebridge` schema in Kyu's project that is not exposed to the Data API — record the trade-off. |
| D4 | Kyu ↔ CourseBridge auth | **Authorization-code + PKCE**, CourseBridge as provider, Kyu as registered client; opaque bearer tokens, stored hashed in CourseBridge and encrypted server-side in Kyu (`kyu_private`, mirroring `google_connections`) | Exercises the same connected-account lifecycle Google uses, without inventing a second Kyu identity. |
| D5 | Submission files | **Kyu streams the student's file to CourseBridge; CourseBridge stores it in its own private bucket.** Kyu keeps no copy. | Mirrors the Google path (upload to provider, then turn in) and the "no permanent duplicated submission files" invariant. |
| D6 | `source_url` for local dev | Keep `academic_items.source_url` **null** when CourseBridge's base URL is not `https://` (the M1 CHECK requires `^https://`); store the deep link in `provider_metadata.webUrl` | Avoids weakening an existing constraint for a dev convenience. |
| D7 | Materials in Kyu | Sync as `type = 'resource'` items under the course; **downloads deferred** to a follow-up unless time allows | Keeps the slice small; the model already carries what RAG needs (§5.4). |

---

## 3. System shape

```
┌──────────────────────── coursebridge/ (port 3555) ────────────────────────┐
│ Teacher UI ── Student UI           (ported from the prototype)             │
│      │             │                                                       │
│      ▼             ▼                                                       │
│  /api/v1/teacher/*   /api/v1/student/* , /api/v1/courses/* ...            │
│      │             │          ▲   Bearer token (scoped, per student)       │
│      ▼             ▼          │                                            │
│  CourseBridge Supabase: auth, cb_* tables, private "submissions" bucket   │
│  /oauth/authorize  /oauth/token  /oauth/revoke                            │
└───────────────────────────────────────┬────────────────────────────────────┘
                                        │ HTTPS/HTTP (real network call)
┌───────────────────────────── Kyu (port 3444) ──────────────────────────────┐
│ src/server/integrations/simulated-lms/   ← new typed adapter (server-only)  │
│   config · oauth · storage · client · read · sync · submission              │
│ src/app/api/connections/simulated-lms/*  ← connect / callback / sync / ... │
│ src/app/api/academic-items/[itemId]/submission  ← provider-dispatching      │
│ Supabase: courses / academic_items / provider_submissions (provider =       │
│ 'simulated_lms') + kyu_private.simulated_lms_connections                    │
│ UI: S02 Connect, Courses, My Work, S05 submission panel, Updates            │
└─────────────────────────────────────────────────────────────────────────────┘
```

Rules that hold across the shape:
- CourseBridge never calls Kyu. Kyu pulls; CourseBridge is the authority for its own records.
- Kyu never writes CourseBridge teacher data. The only Kyu → CourseBridge write is a student submission (and optional unsubmit).
- No Microsoft hostnames, logos, Graph scopes or "Microsoft verified" strings anywhere in either app.

---

## 4. CourseBridge service (`coursebridge/`)

### 4.1 Data model (CourseBridge Postgres, `public` schema of its own project)

Entity fields follow the prototype and the brief's provider-neutral contract. IDs are UUIDs; the prototype's readable ids (`asg_net_001`) become seed `slug`s for fixtures.

| Table | Columns (essential) | Notes |
| --- | --- | --- |
| `cb_people` | `id` (= auth user id), `role` (`teacher`/`student`), `display_name`, `created_at` | Synthetic identities only. |
| `cb_classes` | `id, title, code` (unique), `section, description, status` (`active`/`archived`), `join_code` (unique, 6 chars), `owner_id, created_at, updated_at` | |
| `cb_enrollments` | `class_id, student_id, status` (`active`/`removed`), `joined_at`; PK (`class_id, student_id`) | Join by code, no approval. |
| `cb_assignments` | `id, class_id, title, description, due_at, state` (`draft`/`published`/`archived`), `max_points` (nullable), `attachment_refs text[]`, `version int`, `created_at, updated_at, updated_by` | Every edit `version = version + 1`; `PATCH` requires `If-Match: <version>` → 409 on mismatch. |
| `cb_materials` | `id, class_id, assignment_id` (nullable), `title, category` (`pdf`/`docx`/`pptx`/`syllabus`/`link`), `description, current_version int, created_at, updated_at` | |
| `cb_material_versions` | `material_id, version, mime_type, file_name, size_bytes, sha256, storage_path` (nullable for links), `source_reference, created_at` | Append-only. This is what future RAG reads (§5.4). |
| `cb_submissions` | `id, assignment_id, student_id, status` (`assigned`/`turned_in`/`returned`), `submitted_at, returned_at, feedback jsonb` (`{text, author_id, at}`), `version int`, `updated_at`; unique (`assignment_id, student_id`) | One live row per student per assignment. |
| `cb_submission_files` | `submission_id, file_name, mime_type, size_bytes, sha256, storage_path, created_at` | Private bucket `submissions/`. |
| `cb_announcements` | `id, class_id, title, body, published_at, updated_at` | |
| `cb_activity` | `id, class_id, actor_id, kind, text, created_at` | Drives the teacher feed. |
| `cb_api_clients` | `client_id, name, redirect_uris text[], created_at` | Seed one client: Kyu local. |
| `cb_oauth_codes` | `code_hash, client_id, student_id, code_challenge, scope, expires_at, used_at` | 60-second TTL, single use. |
| `cb_access_tokens` | `token_hash, client_id, student_id, scope, expires_at, revoked_at, created_at` | Store SHA-256 of the token only. Optional refresh token with the same pattern. |
| `cb_idempotency` | `key, student_id, request_hash, response jsonb, created_at` | For `POST /student/submissions`. |

RLS on every table. Teacher UI uses the teacher's session (teacher may only see classes they own). Student UI uses the student's session (enrolled classes, published work, own submissions). The bearer-token API runs server-side with the service role **after** resolving the token to a `student_id` and filtering every query by that id — write that filter as one helper and test it.

Seed: the prototype's three classes (NET101, IM201, PM101), six synthetic students (Alex Reyes is the Kyu-linked demo student), assignments, materials (metadata rows; upload small synthetic PDF/DOCX/PPTX files for real downloads), announcements and submissions. Due dates are **relative to seed time**, never hard-coded.

### 4.2 API

The full shape, payloads and error codes are in [COURSEBRIDGE_API_v1.openapi.yaml](../integrations/COURSEBRIDGE_API_v1.openapi.yaml). That file is the single source of truth: both sides validate fixtures against it in contract tests.

Student-facing (bearer token, consumed by Kyu):

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/me` | Token owner, scopes, provider identity block |
| GET | `/api/v1/courses` | Active classes the student is enrolled in |
| GET | `/api/v1/courses/{courseId}` | One class |
| GET | `/api/v1/courses/{courseId}/assignments` | **Published** assignments only |
| GET | `/api/v1/assignments/{assignmentId}` | Detail + per-item `capability` (accepted MIME types, max bytes, `canSubmit`, `reason`) |
| GET | `/api/v1/courses/{courseId}/materials` | Materials with current version metadata |
| GET | `/api/v1/materials/{materialId}/content` | Signed redirect or stream of current version (D7: optional this slice) |
| GET | `/api/v1/courses/{courseId}/announcements` | Announcements |
| GET | `/api/v1/student/submissions` | Own submissions, filter `?assignmentId=` |
| GET | `/api/v1/student/submissions/{submissionId}` | Authoritative simulated state (read-back) |
| POST | `/api/v1/student/submissions` | Multipart: `assignmentId` + one `file`; header `Idempotency-Key` required |
| POST | `/api/v1/student/submissions/{submissionId}/unsubmit` | Only while `turned_in` (not after return) |

Teacher (session cookie, used by the CourseBridge UI and the guarded fixture script):
`POST/PATCH /api/v1/teacher/courses`, `POST /api/v1/teacher/assignments`, `PATCH /api/v1/teacher/assignments/{id}` (If-Match), `POST /api/v1/teacher/assignments/{id}/publish|archive|restore`, `GET /api/v1/teacher/assignments/{id}/submissions`, `POST /api/v1/teacher/submissions/{id}/return`, `POST/PATCH/DELETE /api/v1/teacher/materials`, `POST/PATCH /api/v1/teacher/announcements`.

Connection (OAuth-lite): `GET /oauth/authorize` (student signs in to CourseBridge, sees a consent screen naming Kyu and scopes), `POST /oauth/token` (code + `code_verifier`), `POST /oauth/revoke`. Scopes: `coursework.read`, `materials.read`, `submissions.write`.

Behavioural rules:
- Every response carries `"provider": {"id": "coursebridge", "mode": "simulation", "style": "teams_style"}`.
- Draft and archived assignments are invisible to students (404, not 403, to avoid leaking existence).
- Submit fails closed with typed codes: `NOT_ENROLLED`, `NOT_PUBLISHED`, `ALREADY_TURNED_IN` (409), `ALREADY_RETURNED` (409), `UNSUPPORTED_TYPE` (415), `FILE_TOO_LARGE` (413), `IDEMPOTENCY_CONFLICT` (422), `INVALID_TOKEN` (401), `INSUFFICIENT_SCOPE` (403). Late submissions are allowed and flagged `late: true`.
- Same `Idempotency-Key` + same request → original response; same key + different body → 422.
- `GET /student/submissions/{id}` is the only basis for Kyu's "Simulation confirmed" state.
- Dev-only fault injection for acceptance #6: env `COURSEBRIDGE_FAULTS=1` enables headers `x-cb-fault: timeout|500` on student routes. Off by default; never on outside local dev.

### 4.3 CourseBridge UI

Port the prototype's screens to real components in `coursebridge/src/` (Tailwind is already the repo's styling tool). Keep:
- Navigation: Overview, Classes, Assignments, Materials, Announcements; class workspace with tabs; assignment detail with submission table; review drawer with feedback → Return.
- Student view = a real student session (Alex Reyes demo account), not a role toggle. Keep a **dev-only** "switch demo account" control for presentations that signs out and in between the two seeded accounts.
- Light/dark/system theme, the Blueberry Sorbet-derived tokens from the prototype (`--brand: #3F55B5` light; derived dark accent), the persistent "Simulation Environment" label, and "Simulated submission — CourseBridge Demo" on every submission.
- Drawer forms with inline validation, Escape to close, toast confirmations, empty states, stepper on student turn-in, mobile 390×844 with no horizontal scroll.

Replace prototype-only behaviour: local file metadata → real upload to the private bucket; "Metadata only" material buttons → real downloads; localStorage → server data; reset button → a guarded `pnpm --dir coursebridge seed:reset` script (dev only).

---

## 5. Kyu changes (`src/`, `supabase/`)

### 5.1 Additive migration (one new file; never edit earlier migrations)

`supabase/migrations/<timestamp>_m3b_simulated_lms_provider.sql`:
1. Extend every provider CHECK that lists `'google_classroom', 'microsoft_teams'` to also allow `'simulated_lms'`: `connected_accounts`, `courses`, `academic_items` (including the connected-account/external-id CHECK at M1 line ~70), `submission_attempts`, `provider_submissions`. Drop and recreate each constraint by name inside one transaction; inspect current names first (`pg_constraint`).
2. `provider_submissions`: add `simulated_state text` (`assigned`/`turned_in`/`returned`, CHECK only when `provider = 'simulated_lms'`), `simulated_submission_id text`, `simulation_confirmed_at timestamptz`, `simulated_feedback jsonb`. Add a CHECK that `official_state = 'unknown'` whenever `provider = 'simulated_lms'` — the database itself refuses an official receipt for simulated data.
3. `kyu_private.simulated_lms_connections`: per-user encrypted token ciphertext, OAuth state/PKCE verifier hash, version, expiry. Mirror `kyu_private.google_connections`: RLS on, privileges revoked, access only through `security definer` functions.
4. `public.kyu_simulated_lms_sync(p_action, p_user_id, p_account_id, p_args)` mirroring `kyu_google_sync` (begin/finish/fail lease, upsert courses/items, mark missing items `stale`).
5. Extend `m3a_academic_snapshot` (or add `m3b_academic_snapshot` and merge in the route) so `providerItems` returns simulated items alongside Google items. Prefer extending with a provider filter list rather than a parallel snapshot.

Run on a local/disposable database first and add `tests/database/simulated-lms-sync.test.mjs` (PGlite, like the existing database tests). **Applying to the hosted Kyu project is a protected action** — stop and request owner approval with the exact SQL and its hash.

### 5.2 Types and functions Kyu must expose

`src/features/academic-items/types.ts`
```ts
export type Provider = "google_classroom" | "microsoft_teams" | "simulated_lms";
export type ProviderMode = "live" | "simulation";
export interface AcademicItem {
  // …existing fields…
  providerMode?: ProviderMode;        // "simulation" for every simulated_lms record
  simulatedState?: "assigned" | "turned_in" | "returned";
  simulatedFeedback?: { text: string; at: Date } | null;
}
```

`src/features/simulated-lms/contract.ts` (client-safe, no secrets) — generated from or checked against the OpenAPI file:
```ts
export const SIMULATED_LMS = { id: "simulated_lms", label: "Teams-style Simulated LMS", style: "teams_style" } as const;
export interface CbCourse { id: string; title: string; code: string; section: string; description: string; status: "active" | "archived"; updatedAt: string; }
export interface CbAssignment { id: string; courseId: string; title: string; description: string; dueAt: string; state: "published"; maxPoints: number | null; attachmentRefs: string[]; version: number; createdAt: string; updatedAt: string; webUrl: string; }
export interface CbCapability { canSubmit: boolean; reason: "available" | "not_published" | "not_enrolled" | "already_returned" | "unsupported"; acceptedMimeTypes: string[]; maxBytes: number; }
export interface CbMaterial { id: string; courseId: string; assignmentId: string | null; title: string; category: "pdf" | "docx" | "pptx" | "syllabus" | "link"; mimeType: string; sourceReference: string; version: number; sha256: string | null; sizeBytes: number | null; createdAt: string; updatedAt: string; }
export interface CbAnnouncement { id: string; courseId: string; title: string; body: string; publishedAt: string; updatedAt: string; }
export interface CbSubmission { id: string; assignmentId: string; studentId: string; status: "assigned" | "turned_in" | "returned"; late: boolean; submittedAt: string | null; returnedAt: string | null; feedback: { text: string; at: string } | null; attachment: { fileName: string; mimeType: string; sizeBytes: number; sha256: string } | null; version: number; }
```

`src/server/integrations/simulated-lms/` (all `import "server-only"`):

| File | Exports | Mirrors |
| --- | --- | --- |
| `config.ts` | `simulatedLmsConfig()` — base URL, client id, redirect URI, timeouts; throws a typed error when unset so the UI shows "not configured" | `google-classroom/config.ts` |
| `oauth.ts` | `beginSimulatedLmsConnect(ownerId)`, `completeSimulatedLmsConnect(ownerId, code, state)`, `disconnectSimulatedLms(ownerId)` | `google-classroom/oauth.ts`, `connection.ts` |
| `storage.ts` | `SimulatedLmsCredentialStorage` (encrypt/decrypt via existing helper, `kyu_private` RPCs) | `google-classroom/storage.ts` |
| `client.ts` | `class CourseBridgeClient { me(); listCourses(); getCourse(id); listAssignments(courseId); getAssignment(id); listMaterials(courseId); listAnnouncements(courseId); listMySubmissions(q?); getSubmission(id); createSubmission({ assignmentId, file, idempotencyKey }); unsubmit(id) }` — injectable `transport` like `GoogleSubmissionProvider`, 10 s timeouts, `redirect: "error"`, `cache: "no-store"`, strict response validation | `submission-provider.ts` |
| `read.ts` | `SimulatedLmsReader.snapshot()` → normalized courses/items/materials/announcements/submission states | `read.ts` |
| `sync.ts` | `syncSimulatedLms(ownerId)` — lease, snapshot, finish/fail, expire connection on 401 | `sync.ts` |
| `submission.ts` | `simulatedSubmissionCapability(ownerId, itemId)`, `submitToSimulatedLms(ownerId, itemId, file, idempotencyKey)`, `verifySimulatedSubmission(ownerId, itemId)` | `submission.ts` |

Routes (follow the Google route shapes and `academicRequest` wrapper):
- `src/app/api/connections/simulated-lms/route.ts` (status), `authorize/route.ts`, `callback/route.ts`, `disconnect/route.ts`, `sync/route.ts`.
- `src/app/api/academic-items/[itemId]/submission/route.ts`: dispatch by the item's provider. Google behaviour must stay byte-for-byte unchanged; add the simulated branch beside it. Ground in the current file before editing.
- `src/app/api/academic-data/route.ts`: include simulated receipts from `provider_submissions` (`simulated_state`, `simulation_confirmed_at`) alongside Google receipts.

### 5.3 Normalization map (CourseBridge → Kyu)

| CourseBridge | Kyu record | Fields |
| --- | --- | --- |
| Course | `courses` | `provider='simulated_lms'`, `external_course_id=id`, `name=title`, `code`, `provider_metadata={section, style:'teams_style', mode:'simulation', baseUrl}` |
| Published assignment | `academic_items` `type='assignment'` | `external_id=id`, `title`, `description`, `due_at=dueAt`, `source_url` = `webUrl` only if `https://` (D6), `provider_metadata={version, maxPoints, attachmentRefs, webUrl}` |
| Material | `academic_items` `type='resource'` | `external_id=id`, `title`, `provider_metadata={category, mimeType, version, sha256, sizeBytes, sourceReference, assignmentId}` |
| Announcement | `academic_items` `type='announcement'` | `external_id=id`, `title`, `description=body`, `created_at=publishedAt` |
| Submission read-back | `provider_submissions` | `official_state='unknown'` (always), `simulated_state`, `simulated_submission_id`, `simulation_confirmed_at`, `simulated_feedback` |

Invariants (each needs a contract test):
- **Canonical identity:** one Kyu item per (`user_id`, `provider`, `external_id`). A teacher deadline edit changes `due_at` on the same item; repeated syncs never duplicate. This is the Kyu-side proof of the prototype's "edit, don't duplicate" rule.
- **ADR-003 independence:** a simulated turn-in never sets personal `done`; personal Done never submits or implies submission.
- **Provenance:** every simulated item and receipt renders "Teams-style Simulated LMS"; receipts read **"Simulation confirmed"**, never "Submitted to Microsoft Teams" or a Google-verified style.
- Archived or unpublished assignments disappear from Kyu on next sync (`stale`), with existing personal state retained.

### 5.4 Future RAG readiness (do not build RAG here)

Materials already carry `id`, `courseId`, optional `assignmentId`, `category`, `mimeType`, `sourceReference`, `version`, `sha256`, `sizeBytes`, timestamps, and an append-only version table. That is enough for later discovery (list by course), versioning (re-embed when `version` or `sha256` changes), secure download (signed URL per token) and extraction. Do not send material content to any AI service in this slice (Master Plan §6: no academic data to AI until privacy approved).

### 5.5 Kyu UI (Mae reviews any interactive change)

Kyu's frontend is the accepted design (Master Plan §1). Reuse existing components; do not restyle Kyu to look like CourseBridge.
- **S02 Connect Sources:** a "Teams-style Simulated LMS" card with Connect / Sync / Disconnect, and a one-line note: "Synthetic demo provider. Not Microsoft Teams."
- **Courses / My Work / Updates:** provider chip "Simulated LMS" on simulated courses and items; announcements appear in Updates; materials appear in the course materials rail.
- **S05 Item Detail:** existing submission panel. Capability from `getAssignment`; confirmation step; on success show **Simulation confirmed** with the CourseBridge submission id and read-back time. Returned feedback shows as "Returned in CourseBridge (simulated)".
- Light and dark appearances must both pass — the provider chip and receipt use theme tokens, not hard-coded colours.

---

## 6. Work order and gates

Each gate ends with evidence in `evidence/m3b/` and a checkpoint in `docs/checkpoints/` (the repo's existing discipline). Do not start a gate until the previous one is recorded.

| Gate | Scope | Done when |
| --- | --- | --- |
| **B0 — Decisions & baseline** | Confirm D1–D7, accept/amend ADR-007, write `docs/M3B_EXECPLAN.md`, verify `main`/branch baseline | Owner has answered D1–D3; ExecPlan committed |
| **B1 — CourseBridge foundation** | `coursebridge/` app skeleton, Supabase schema + RLS + seed, two demo accounts, health route | Contract tests for RLS (teacher A can't read teacher B; student can't read unpublished) pass; seed reproducible |
| **B2 — CourseBridge teacher & student UI** | Port prototype screens onto the real API | The prototype's 14-step walkthrough passes inside CourseBridge with two real sessions, real file upload, refresh-safe |
| **B3 — Student API + connection** | `/api/v1` student routes, OAuth-lite, idempotency, typed errors | OpenAPI contract tests pass; token for student A cannot read student B; revoked token → 401 |
| **B4 — Kyu migration + read sync** | §5.1 migration (local), types, adapter, connect/sync routes, snapshot | Fresh Kyu student connects, syncs NET101 assignments with real CourseBridge ids; teacher deadline edit → resync updates the same Kyu item |
| **B5 — Submit and read-back** | S05 simulated branch, capability, submit, verify | Kyu turns in a real file; CourseBridge teacher sees it; Kyu shows **Simulation confirmed** only after `GET /student/submissions/{id}` |
| **B6 — Return round-trip** | Teacher returns with feedback; Kyu resync | Kyu shows returned state + feedback, still `official_state='unknown'` |
| **B7 — Negative paths & regression** | Test plan acceptance #6, Google regression, mobile/dark, a11y | All rows in §7 recorded; Google M3A contract tests unchanged and passing |

---

## 7. Acceptance matrix

Maps the [M3B test plan](../integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md) and the CourseBridge brief to concrete proof.

| # | Check | Proof required |
| --- | --- | --- |
| 1 | Teacher creates and publishes a new assignment in CourseBridge | UI run + DB readback |
| 2 | Kyu fetches it over real HTTP with correct provenance | Kyu server log of the request + Kyu item row (`provider='simulated_lms'`, real external id) |
| 3 | Student initiates submission from existing S05 | Screen capture desktop + 390×844 |
| 4 | CourseBridge records it and returns a submission id | API response + `cb_submissions` row + stored file hash matches |
| 5 | Kyu independently reads back and shows **Simulation confirmed** | Separate GET in logs; UI capture; no "Microsoft" string (grep both apps' rendered HTML) |
| 6 | Wrong student, missing assignment, duplicate submit, network error, timeout all fail visibly with no receipt | One test each; `provider_submissions` unchanged on failure |
| 7 | Works with no Microsoft accounts, Graph scopes or credentials | Env/config review; no Microsoft hosts in network log |
| 8 | Teacher edits deadline → Kyu shows new date on the same item, no duplicate | Before/after item id equality |
| 9 | Teacher returns feedback → Kyu shows returned + feedback | Resync capture |
| 10 | Personal Done and simulated submission stay independent | Contract test both directions |
| 11 | Google M3A behaviour unchanged | Existing `tests/contracts/google-*` and `tests/database/google-*` pass unmodified |
| 12 | Both apps: typecheck, lint, build, light + dark, keyboard path, no horizontal overflow at 390 px | Command outputs in `evidence/m3b/` |

Commands (Kyu): `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:db`, `pnpm build`. CourseBridge: the same scripts under `pnpm --dir coursebridge …`. Record exit codes; label anything not run `UNTESTED`.

---

## 8. Boundaries and protected actions

- Do not touch M2 personal-task files (`src/features/personal-tasks/*`, `src/server/personal-tasks/*`, M2 migrations) except to read them.
- Do not change Google verification logic, `google_state`, or Google receipts. Shared files (submission route, academic-data route, academic store) get additive, provider-dispatching changes only, reviewed via `git diff`.
- No Kyu visual redesign; Mae reviews new chips, cards and receipt copy.
- **Owner approval required** (AGENTS.md §7): creating the CourseBridge Supabase project, applying any hosted migration, deploying either app, pushing, opening or merging a PR, generating or displaying real secrets.
- Secrets live in ignored `.env.local` files (`COURSEBRIDGE_*` in Kyu, `SUPABASE_*` in `coursebridge/`). Add `.env.example` files with names only.

---

## 9. Suggested first message to Claude Code

> Read `AGENTS.md`, `state.md`, and `docs/handovers/M3B_COURSEBRIDGE_SIMULATED_LMS_HANDOFF_v1.0.md` on branch `feat/m3b-coursebridge-simulated-lms`. Open the CourseBridge Claude Design artifact for the visual reference. Run gate B0 only: reconcile the baseline, list the decisions D1–D7 with your recommendation, draft `docs/M3B_EXECPLAN.md`, and stop for my answers before writing application code.

---

## 10. Open questions for the owner

1. Approve `simulated_lms` (D1) or keep `microsoft_teams_simulated`?
2. May we create a second free Supabase project for CourseBridge (D3)?
3. Should material downloads ship in this slice or follow it (D7)?
4. Who owns M3B per Master Plan §4 ("Team — M3B, after contract review")? Name the reviewer for the OpenAPI contract.
