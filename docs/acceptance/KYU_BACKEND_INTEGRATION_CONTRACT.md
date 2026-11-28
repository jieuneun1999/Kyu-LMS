# Kyu Backend Integration & Mae Protected UI Handoff Contract

**Stabilization Baseline:** `557bcf5` -> `e381e76`  
**Protected UI Rule:** Zero protected Mae UI files (`src/components/**`, `src/app/(student)/**`, `src/app/(auth)/**`, `src/stores/**`, `src/app/globals.css`, `src/app/layout.tsx`, `src/lib/course-pastels.ts`, `public/kyu/**`) were edited by backend agents. Backward-compatible defaults preserve existing rendering; the additive fields and behavior changes below require coordinated UI adoption by Mae.

---

## 1. Backward-Compatible Existing Contracts (Unbroken)

- **`GET /api/connections/google`:** Preserves `canSubmit: false` strictly so Classroom submission panels are never mistakenly exposed.
- **`POST /api/ai/chat`:** Preserves `{ ok, ownerId, data: { content, actions, basis, contextToken? } }` on `200` and `{ ok: false, error: { code, message, status?, details? } }` on `4xx/5xx`, remaining compatible with `src/components/organisms/ai-drawer.tsx`.
- **`taskSnapshot` (`src/features/personal-tasks/client.ts`):** Keeps `store.materials` scoped to `simulated_lms` materials (`/simulated-material`) so `CourseMaterialsCard` never breaks against simulated routes; Google Classroom resource materials are exposed on additive `classroomMaterials`.
- **`GET /api/academic-data`:** Falls back cleanly to legacy SQL columns (`42703` / `PGRST204` / `PGRST202`) if code deploys briefly ahead of hosted migrations, returning empty `freshness: []` and `topics: []`.
- **Historical Data:** Historical rows in `public.personal_task_states` are preserved and continue reading via `LEFT JOIN`.

---

## 2. Mandatory / Recommended Mae UI Handoffs

### Handoff 1 — Personal-Only Checklist Controls (Breaking Behavior Change for Provider Rows)
- **Backend Change:** `POST /api/academic-items/[itemId]/progress` now returns `403 PROVIDER_PROGRESS_READ_ONLY` (`{ ok: false, error: { code: "PROVIDER_PROGRESS_READ_ONLY" } }`) for any item whose `provider !== "personal"` or `type !== "personal_task"`. Database RLS, BEFORE trigger `kyu_enforce_personal_task_states`, and `m3a_set_provider_progress` enforce `42501` at the DB layer as well.
- **Affected UI Files:** `WorkList`, `NextUpSection`, `ItemPersonalProgress`, `src/app/(student)/courses/[courseId]/page.tsx`, `src/app/(student)/work/[itemId]/page.tsx`.
- **Required UI Action:** Hide or disable the interactive personal completion checkbox/toggle on provider coursework (`google_classroom`, `simulated_lms`), displaying provider submission/return status instead (`submissionReceipt` / `simulated`), and keep toggles interactive strictly for `provider === "personal"`.

### Handoff 2 — Google Classroom Materials & Knowledge Lifecycle Labels
- **Backend Change:** `taskSnapshot` exports Google Classroom `courseWorkMaterials` on additive `classroomMaterials` (with `topicId`, `topicName`, `attachments`, `postId`), and `public.kyu_ai_knowledge('lookup')` / `?diagnostics=1` now emit expanded states: `awaiting_permission`, `permission_required`, `pending_indexing`, `retryable_failure`, `superseded`, `inaccessible`, `unsupported`, and `indexed`.
- **Affected UI File:** `src/app/(student)/courses/[courseId]/page.tsx` (`CourseMaterialsCard`, `knowledgeLabels` map at lines 53–78).
- **Required UI Action:** Render `classroomMaterials` separately from `simulated_lms` `materials`, and extend `knowledgeLabels` so `awaiting_permission`, `retryable_failure`, `superseded`, and `inaccessible` display human guidance instead of being filtered out.

### Handoff 3 — Google Connection Capabilities & Incremental Consent
- **Backend Change:** `GET /api/connections/google` adds `capabilities: { courses, studentWork, teacherWork, announcements, materials, topics, driveRead }` and `missingOptionalScopes: string[]` per connection and top level, removing pilot allowlists from `pdfAccessRequired`. `POST /api/connections/google/authorize?mode=read|optional|drive|teacher|submission` performs incremental scope upgrades without discarding valid core grants.
- **Affected UI File:** `src/components/molecules/google-connection-card.tsx`.
- **Required UI Action:** Surface missing optional scope badges (`missingOptionalScopes`) and bind incremental consent actions to `?mode=drive` / `?mode=optional` / `?mode=teacher`.

### Handoff 4 — Registration Confirmation Resend
- **Backend Change:** `src/server/auth/actions.ts` exports `resendConfirmation(_previousState, formData)` with email normalization, honest SMTP (`5xx`) / rate-limit (`429`) messages, and a 60s cooldown.
- **Affected UI File:** `src/components/auth/auth-form.tsx`.
- **Required UI Action:** Wire "Resend confirmation email" on sign-up confirmation / unconfirmed sign-in responses to `resendConfirmation`.

### Handoff 5 — Course Section, Topics, Submission Receipts & CourseBridge Card Copy
- **Backend Change:**
  - `Course` now distinguishes `code` from `section` (never stuffing `section` into `code`), and exposes `classroomRole` (`student | teacher | null`), `lectureRole`, `courseState`, `topics[]`, `resourceFamilies`, plus top-level `freshness[]`.
  - `AcademicItem` exposes `topicId`, `topicName`, `subtype`, `maxPoints`, `attachments[]`, and enriched `submissionReceipt` (`submittedAt`, `late`, `assignedGrade`, `draftGrade`, `alternateLink`).
  - `src/server/integrations/google-classroom/request.ts` includes optional `error.status` (`AiStudyStatus` 9-state union) and `error.details` (`missingScopes`).
- **Affected UI Files:** `CourseCode`, `WorkList`, `LatestUpdates`, `src/components/organisms/ai-drawer.tsx`, `src/components/molecules/simulated-lms-connection-card.tsx`.
- **Required UI Action:** Update `CourseCode` / item badges for `section` / `topics` / `submissionReceipt` grades, render explicit 9-state guidance in `ai-drawer.tsx` when `error.status` / `data.status` is present, and update `simulated-lms-connection-card.tsx` copy from localhost wording to hosted CourseBridge copy with an empty-class `joinCode` hint.
