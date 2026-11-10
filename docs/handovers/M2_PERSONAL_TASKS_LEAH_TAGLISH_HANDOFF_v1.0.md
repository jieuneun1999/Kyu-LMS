# Leah — M2 Personal Tasks CRUD (Taglish technical handoff v1.0)

**As of November 10, 2026 · STATUS: READY TO START; NOT YET IMPLEMENTED.** This is a practical starting guide, not a claim that Leah's work has been merged.

## Quick brief (pwede i-forward)

Leah, pwede ka nang magsimula ng **Personal Tasks CRUD**. May existing Supabase authentication at M1 database foundation na tayo. Hindi mo kailangang hintayin ang Google Classroom sync o ang Lecture Companion. Ang trabaho mo: kapag signed-in ang student, makakagawa siya ng sariling task, mababasa, mae-edit, made-delete, at ma-toggle ang status na **To do ↔ Done**. Dapat saved talaga sa Supabase at consistent sa Home, My Work, calendar, at detail view pagkatapos ng refresh. **Huwag gumawa ng panibagong tasks table.**

## Verified source starting points

- Repository: jieuneun1999/Initial-Centralized-LMS.
- **Start a new feature branch** named feat/m2-personal-tasks from the reviewed M1 backend base: feat/m1-supabase-foundation at **67c8aaeb57dcdbb23d18cb82973492b59795fd8c**. That branch has the Auth helpers, initial DB types and RLS contracts. Inspect your own local status first; do not discard or overwrite any local changes. If the integration lead chooses a newer shared base, compare changes and agree before switching.
- Newer M3A at **cd6e97a75e9f98181cb981fa9b4d61f39ffa0ac9** adds Google OAuth and real-account tests, but **M2 must not rewrite or merge those provider changes by default**.
- Latest known UI branch **UI-UX-Version-1** at **18f4ed28f6cb3e0a07e2124747e1ec4074ceb549** includes separate visual refinements. Review it with Mae and port the *minimum* necessary task behavior; do not replace her layouts or cherry-pick unreviewed broad UI files.
- Authoritative scope: main Master Plan v1.2 + ADR-003 (personal progress = exactly To do/Done). Historical M1 migration is immutable.

## Existing database — use it, do not duplicate it

**public.academic_items** stores the task itself: id, user_id, provider, type, title, description, due_at, etc. A manually created task uses **provider = personal**, **type = personal_task**, and has null course_id, connected_account_id and external_id under the current M1 CHECK constraint. Do not promise a real course association without a separately reviewed schema extension. M1 also permits provider = imported only for appropriate existing personal-task rows; never create fake Google-owned coursework.

**public.personal_task_states** stores student-owned progress and priority: primary key (user_id, item_id), progress, priority (low/normal/high), completed_at and updated_at. The state row must point to an academic_item owned by the same student. For Done, completed_at must be set; for To do, completed_at must be null.

**RLS already exists**: users may insert/update/delete only their own allowable personal/imported task items and write only their own personal_task_states. Public provider-owned course/item rows cannot be edited by student clients. Always derive user_id from the authenticated Supabase identity, never trust an arbitrary user ID from the request.

## Implementation steps (small, reviewable slices)

1. **Baseline:** inspect AGENTS.md, M1_BACKEND.md, relevant Auth helpers (src/lib/supabase/server.ts, src/server/auth/identity.ts), types (src/types/database.ts, src/types/backend.ts), academic UI/store and all latest conflicts. Run existing tests/typecheck before editing. Verify access to the designated Kyu development Supabase project privately; never commit keys.
2. **Schema amendment (ADR-003):** make a **new forward-only M2 migration**, not an edit to 20261107143000_m1_foundation.sql. Check existing progress rows, safely map legacy in_progress to todo (unless reviewed exception), preserve task IDs, and constrain future progress to todo/done. Account for the existing completed_at CHECK, old client compatibility, grants and RLS. Review migration with technical lead before applying it to hosted Supabase; no unapproved remote DB changes.
3. **CRUD:** create task, list own tasks, read detail, update title/description/due date/priority, delete task and associated progress safely. Validate nonblank title (1–300 characters), correct optional date handling and ownership. On create initialize state todo; on Done set completed_at, on Reopen null it. Handle duplicate clicks, rejected writes, loading/empty/error states. Prefer existing server/client and error-response patterns over a second competing task model.
4. **Wire UI carefully:** Add/Edit sheet, My Work list and filters (All / To do / Done), Home counters/Next Up, calendar and detail view use the **same canonical record IDs and saved state**. Reconcile front-end changes with Mae; do not change the visual design tokens. Due counts must depend on dates, not simply todos. Avoid a temporary fake success while the server rejects a write.
5. **Imported/official separation:** a student marking an imported item Done means *personal completion only*. It never invokes Google turnIn, file attachment, official receipts, Microsoft Graph, or a simulated provider's submit endpoint. Preserve provider submission state machine separately.
6. **Tests and acceptance:** two different signed-in Kyu accounts; Student A creates/reads/edits/completes/reopens/deletes; refresh and reopen verify persistence; Student B cannot read/write A's task by guessed UUID; no status in_progress in newly created rows/UI; due and Done counters correct; task deletion behaves safely; typecheck/tests/build and appropriate lint baseline compare. Report real testing vs mocked tests distinctly.

## Boundary / reporting

**Do not touch:** feat/m3a-google-classroom-api, UI-UX-Version-1 branch history, provider credentials, Google read/submit handlers, Lecture Companion, unrelated M1/Auth logic, or global CSS/theme.

**Do not silently push, merge, deploy or apply migrations remotely.** Coordinate branch publication and hosted migration with the technical lead. Share the branch SHA, schema diff, exact affected files, how the UI consumes the persistence service, and tests plus any remaining blockers.

**Ready-to-start verdict:** Yes, the core M1 code/schema is enough for Leah to begin her branch. Final live M1 email PKCE tests are open but do not block authenticated CRUD implementation with approved test sessions; the new status migration and integration with Mae's latest UI still need review.
