# M2 — Personal Tasks CRUD and UI/Backend Integration Handoff v1.0

**Date:** November 10, 2026  
**Status:** READY TO IMPLEMENT — acceptance pending  
**Execution owner:** Leah (M2)  
**Review owners:** Technical lead (database/security/integration), Mae (UI fidelity)  
**Repository:** `jieuneun1999/Initial-Centralized-LMS`  
**Scope:** Authenticated user-owned personal task CRUD and persistent personal completion across the existing student UI. No Google provider sync or official submission implementation.

## 1. Objective and precise current state

Implement real, Supabase-backed personal task persistence **within the approved Kyu UI**. Students create, view, edit, delete, complete and reopen their own tasks, and see consistent data in Home, My Work, Calendar, Next Up and Item Detail after refresh. Do not create a parallel task database or rebuild the UI.

Evidence from inspected remote heads:
- **Backend M1:** `feat/m1-supabase-foundation` at `67c8aaeb57dcdbb23d18cb82973492b59795fd8c`. Supabase email/password auth, cookie-backed sessions, server identity helpers, eleven-table schema, RLS and safe API response conventions exist.
- **Backend M3A:** `feat/m3a-google-classroom-api` at `cd6e97a75e9f98181cb981fa9b4d61f39ffa0ac9`. Real student Google OAuth connection lifecycle and private-storage migration were tested. **G2 real Classroom course/CourseWork reads are not yet implemented**, and frontend course/assignment data remain demo. No live provider submission.
- **Current Mae UI:** `UI-UX-Version-1` at `18f4ed28f6cb3e0a07e2124747e1ec4074ceb549`. The current client `PersonalProgress` type, Add Task selector and My Work toggle already use **`todo | done`**. However, `src/stores/academic-store.ts` seeds `DEMO_ITEMS` and only mutates memory; `personal-task-sheet.tsx` creates a `task-${Date.now()}` client-only row via `useAcademicStore.setState`. There is no M2 persistent CRUD integration.
- **Product authority:** `main` Master Plan v1.2 and ADR-003 require exactly To do/Done. Older audit descriptions of a three-state UI are historical; do not regress the updated frontend.

**Readiness verdict:** M1's authenticated database contract is adequate to **start** M2. Final signup/recovery PKCE acceptance and M3A G2 live sync are separate workstreams and do not block implementing authenticated personal-task CRUD with approved test identities.

## 2. Branching and integration strategy

1. Inspect the developer's local Git state, existing local edits, remotes and branch heads. Protect all uncommitted work. Do not reset, clean, force-push, rebase shared work, or overwrite unrelated changes.
2. Create a dedicated **`feat/m2-personal-tasks`** branch from a **reviewed M1-backed base**. The conservative implementation base is M1 `67c8aae`, which already has auth/schema. If a reviewed integration branch containing the current UI and M1 exists when development starts, prefer that unified base after owner/maintainer agreement. **Do not assume `main` includes application M1 code**; it currently holds coordination docs.
3. Before UI integration, explicitly compare the selected base against Mae's current `UI-UX-Version-1` tip `18f4ed2`. Review exact files and preserve newer mobile responsive behavior, animations, folder-color customizer, seven appearance themes and approved Composite layout. Avoid blanket checkout/copy of old UI components. Mae reviews any necessary interaction changes.
4. Bring in ADR-003's two-state requirement deliberately from `main`. Do not broadly merge M3A, replace provider logic, or change either existing branch history.
5. Deliver reviewable slices (schema → server API → client adapter → current UI integration → two-user acceptance). Communicate database changes before applying hosted migrations. Publishing a branch, merging, remotely applying SQL and deploying require explicit owner approval.

## 3. Backend contract: use M1 tables

**`public.academic_items` — canonical task row**
- Existing fields: `id` UUID, `user_id` UUID, `provider`, `type`, `title`, `description`, `due_at`, optional `course_id`, metadata/timestamps.
- For a new user-created task: `provider='personal'`, `type='personal_task'`, `connected_account_id=NULL`, `external_id=NULL`, `course_id=NULL` under the present M1 CHECK constraint. A real course selection is **not currently representable** for a manual task in this schema. Coordinate a separate additive design/migration if the optional course selector must persist a relationship; otherwise transparently disable/defer that choice for persistent tasks, after Mae approves the smallest UI adjustment. Do not store fake course IDs in a provider-owned column.
- Enforce trimmed title length 1–300, optional description, explicit `due_at` timezone convention and server-side input validation. Use a stable database UUID as the canonical item ID.

**`public.personal_task_states` — per-user progress row**
- Primary key `(user_id,item_id)` and owner-linked FK; `progress`, `priority`, `completed_at`, `updated_at`.
- Only `todo` and `done` are valid new personal statuses. On completion set `completed_at`; reopening must clear it. Priority is `low | normal | high`.
- Legacy M1 `progress` constraint also accepts `in_progress`. Use a **new forward-only M2 migration**, never edit `20261107143000_m1_foundation.sql`: inspect existing rows and dependencies, map legacy `in_progress` to `todo` when approved, update constraint, generated types, service validators, tests, and old-client compatibility. The newer UI already uses two states.
- Owner data access runs through the existing authenticated user-bound Supabase client and RLS. Derive identity from server-verified auth, not a caller-controlled user ID. Avoid a service-role credential in the browser or public task API.

**RLS and provider safety**
- M1 permits personal task row writes by the owning authenticated user; provider-owned academic rows are not generally editable by students.
- Personal progress can be separate from official provider submission. Do not fabricate provider-owned records or write official submission/receipt tables. Any personal Done action remains **non-submitting**.
- Review existing `src/lib/supabase/server.ts`, `src/server/auth/identity.ts`, `src/types/database.ts`, `src/types/backend.ts`, `src/server/http.ts`, `supabase/tests/m1_rls.sql` and M1 backend docs before implementing APIs.

## 4. Frontend integration contract: retain Mae's current implementation

- `src/features/academic-items/types.ts`: `PersonalProgress = 'todo' | 'done'` already; keep it that way. Client `AcademicItem` uses `courseId: string` and `Date` fields, while database records have nullable `course_id` and UTC serialized timestamps. Implement a typed, explicit mapper with a stable presentation fallback for uncategorized personal tasks. Never present a UI placeholder as a persisted course foreign key.
- `src/stores/academic-store.ts`: the store presently initializes `items: DEMO_ITEMS` and `updatePersonalProgress` only changes memory. Introduce an authenticated task data layer/service with loading/error states and controlled hydration/upsert/removal. Do not persist demo fixtures into Supabase. Keep real personal rows and simulated external items distinguishable; merge for display without duplicate IDs.
- `src/components/organisms/personal-task-sheet.tsx`: replace `task-${Date.now()}` + direct `setState` with validated create API/action. The dialog currently has title, optional course, due date, status and notes; priority/edit/delete controls may require the smallest approved behavioral UI extension. Avoid closing as successful before a confirmed write. Display actionable errors and prevent duplicate submissions.
- `src/components/organisms/work-list.tsx`: already uses To do/Done and `updatePersonalProgress`, but must call persistent progress mutation with pending/error/retry handling. Existing source/course filters must remain correct.
- `src/components/molecules/next-up-card.tsx`, `src/app/(student)/home/page.tsx`, `src/components/organisms/work-calendar.tsx`, `src/components/organisms/item-detail-header.tsx` and other item views: consume one canonical state, handle a blank/loading user session, update summary counts and due-date calculations after successful mutations and across refresh. Preserve current theme, responsive layout, existing folder presentation and mobile navigation.
- Do not equate demo Google/Microsoft items with records fetched by M3A. Existing `DEMO_ITEMS` provide UI fixtures; their provider labels are **not proof of Google synchronization**.

## 5. Milestone slices and acceptance

**Slice M2-A: persistence service.** Typed create, own-list, own-detail, edit, delete, progress toggle, owner-derived IDs, validation, safe no-store responses and explicit errors. Use existing API conventions or reviewed server actions. Keep provider writes out of this service.

**Slice M2-B: forward schema migration.** Remove `in_progress` from new data with a non-destructive reviewed migration. Preserve composite owner FKs, RLS and old migrations. Decide optional course association with the technical lead before extending schema.

**Slice M2-C: UI wiring.** Integrate with the newest Mae UI through a reviewed strategy. A single data source supplies Home/My Work/calendar/Next Up/detail, and mutations survive reload. Implement edit/delete/priority only where required, with minimal visual impact.

**Slice M2-D: proof.**
1. Two distinct authenticated test users: A creates/edits/completes/reopens/deletes, and B cannot read/update/delete A's item by ID.
2. Refresh, logout/login, multiple route navigation and same-user cross-screen reads retain correct data. No accidental cross-user cache bleed.
3. `todo ↔ done` exactly one action; `completed_at` consistent; zero user-facing `in_progress`. Counts derive from actual tasks/due dates.
4. Forbidden provider-owned task modification and official-submit side effects are rejected; no false receipt. Demo fixtures remain visibly simulated and separate.
5. Tests, typecheck, build and lint comparison pass or report inherited failures separately; migration reviewed and tested in a safe environment. No claims of hosted acceptance from local synthetic tests.

## 6. Out of scope

Google Cloud OAuth, Google Classroom course/CourseWork synchronization, teacher assignment creation, Drive attachments, `turnIn`, Microsoft Graph, simulated provider M3B, Lecture Companion, provider token storage, global UI redesign, appearance CSS rewrites and unsanctioned remote changes.

## 7. Required handback

Provide changed-file manifest, branch and base SHA, migration diff and RLS review, API/service contract, current UI mapping decisions (especially optional course selector), two-account test evidence, TypeScript/lint/build status, remaining blockers, and explicit backend integration conflicts for the technical lead/Mae to resolve.

**Definition of done:** Persistent user-owned personal task CRUD, To do/Done-only completion, correct multi-screen state, proven two-user isolation, unchanged official-submission semantics, and current approved Kyu UI preserved.
