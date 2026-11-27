# Classroom Automatic Sync and AI Stabilization

**Date:** November 28, 2026  
**Candidate Commit:** `e381e76ccfda9e012a61ba126f1d2e453ed2defa` (`Kyu-stabilization`)

---

## 1. First Connection, Incremental Consent & Sync Architecture

- **Incremental Scopes (`src/server/integrations/google-classroom/scopes.ts`, `oauth.ts`, `connection.ts`):**
  - Identity (`openid`, `profile`, `email`), student core (`classroom.courses.readonly`, `classroom.coursework.me.readonly`), teacher core (`classroom.coursework.students.readonly` / `classroom.coursework.students`), and optional Classroom/Drive read (`announcements.readonly`, `courseworkmaterials.readonly`, `topics.readonly`, `drive.readonly`) are modeled separately.
  - `authorizationRequest` sets `include_granted_scopes=true` and `login_hint` on linked reconnects; `connection.callback` checks `expected_sub` consistency and merges prior scopes via `mergeGrantedScopes()` so declining Drive never forfeits valid core coursework sync, while surfacing `missingOptionalScopes` and `capabilities`.
- **Unified Sync Service & Bounded Scheduler (`src/server/sync/{service,scheduler}.ts`, `scripts/academic-sync-worker.mjs`):**
  - OAuth callbacks (20s bounded initial sync), manual sync endpoints (`/api/connections/{google,simulated-lms}/sync`), and background polling all execute through `syncConnectedAccount`.
  - Background polling runs via `deploy/azure-staging/kyu-academic-sync.{service,timer}` (`OnUnitInactiveSec=5min`, `MemoryMax=512M`, `NODE_OPTIONS=--max-old-space-size=384`) using `kyu_sync_claim_due_account` (`FOR UPDATE OF a SKIP LOCKED`) with **1 concurrent account per VM**, bounded batch duration (`maxWallMs=240s`), `90s` per-account `AbortSignal`, `lease_id` decoupling (surviving OAuth refresh version bumps), `60s` heartbeats, exponential backoff (`5m..6h` + `Retry-After` honor), and immediate `401 -> expireConnection: true` while preserving existing freshness.
  - `--sync-first` is removed from `deploy/azure-staging/kyu-knowledge-worker.service` and `scripts/ai-ingest.mjs` so academic sync never blocks on or imports PDF parsing or NVIDIA embeddings.

---

## 2. Canonical PDF Entitlement, Single-Account Revocation & 9-State AI Study Contract

- **Provider-Backed Eligibility (Allowlists Removed):**
  - Google Classroom (`KYU_GOOGLE_PDF_OWNER_IDS`, `KYU_GOOGLE_PDF_COURSE_IDS`) and CourseBridge (`KYU_AI_SYNTHETIC_OWNER_IDS`, `KYU_AI_SYNTHETIC_FILE_HASHES`, `KYU_COURSEBRIDGE_PDF_COURSE_IDS`, `KYU_AI_SYNTHETIC_QUESTIONS_JSON`) pilot allowlists are removed from runtime entitlement, ingestion claims (`claim_google`, `claim_coursebridge_pdf`), and free-form study routing.
- **Canonical Reuse & Live Per-Student Recheck (`20261128110000`, `knowledge.ts`, `pdf.ts`, `assistant.ts`):**
  - `discover_google` deduplicates identical `(google_classroom, external_file_id, content_hash)` PDFs onto one canonical `ai_material_sources` row and active `nvidia:nvidia/nemotron-3.5-embed-1b:2048` embedding space without creating duplicate `ai_ingestion_jobs`.
  - `ai_current_access` joins the caller's own `courses` (`not c.stale`) and `ai_google_materials` (`access_state = 'accessible'`, matching hash), supplying the caller's own `(externalCourse, postKind, postId, driveFileId)` for live `checkDocumentSource()` verification.
  - Live failures (`ACCESS_REQUIRED`, `AWAITING_PERMISSION`, `SOURCE_CHANGED`, `UNSUPPORTED`, CourseBridge `401`) invoke `revoke_google_access` / map to `409 PROVIDER_EXPIRED` / `403 MISSING_PERMISSION` / `503 RETRIEVAL_FAILED` for the affected student only, leaving canonical chunks valid for other entitled students.
- **9-State `AiStudyStatus` Contract (`request.ts`, `assistant.ts`, `chat/route.ts`):**
  - Distinguishes `grounded_answer`, `disconnected`, `missing_permission`, `expired`, `no_materials`, `pending_indexing`, `unsupported`, `retrieval_failed`, and `model_unavailable`.
  - Pre-retrieval `course_diagnostics` runs first; `retrieve_lexical` is strictly gated on `counts.indexed > 0` so lexical snippets never mask pending or unindexed PDFs; `isHiddenProviderItem` excludes hidden items; `sanitizeDocumentText` strips zero-width and bidi override characters during extraction.
- **Gemini -> Gemma Fallback (`n8n/kyu-study-google.mjs`, `n8n/kyu-ai-assistant.json`, `n8n-answer.ts`):**
  - Retries Gemini `429`, `404`, `5xx`, `MAX_TOKENS`, `MODEL_CITATION_INVALID`, and Node abort/network errors (`ECONNRESET`, `EAI_AGAIN`, `UND_ERR_BODY_TIMEOUT`) onto `gemma-4-26b-a4b-it` (`executionTimeout: 40`, preserving all 21 nodes, `headerAuth`, `ipWhitelist`, and zero embedded credentials). `n8n-answer.ts` allows at most one bounded retry when `attempt !== "fallback"` and `>= 8000ms` budget remain.

---

## 3. Remaining Live / Hosted Verification Gates (`BLOCKED` pending deployment)

1. Apply hosted Supabase migrations `20261128090000`, `20261128100000`, and `20261128110000`.
2. Deploy updated `scripts/academic-sync-worker.mjs`, `scripts/ai-ingest.mjs`, and `kyu-academic-sync.{service,timer}` on the Azure VM, and run `scripts/ai-ingest.mjs --once --enqueue-embedding-backfill` to migrate any pre-3.5 sources.
3. Re-import `n8n/kyu-ai-assistant.json` into live n8n (`MAnq0u2Xp08IrrXr`).
4. Reconnect `jieunminn@gmail.com` and student accounts with updated scopes (`announcements.readonly`, `courseworkmaterials.readonly`, `topics.readonly`, `drive.readonly`), then verify OOP PDF entitlement and live Gemini->Gemma/Learn/Practice responses end-to-end.
