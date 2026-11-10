# ADR-003 — Simplify Student Personal Progress to To do / Done

**Status:** ACCEPTED for the next implementation; **documentation-only as of November 8, 2026**.
**Affected workstream:** M2 Personal Tasks backend + tightly scoped existing student UI behaviors, with cross-branch coordination.
**Decision owner:** Kyu technical lead following Mae's concern about the unnecessary In Progress step.
**Authority:** [Active Master Implementation Plan v1.2](../product/Kyu_Master_Implementation_Plan_v1.2.md).
**Narrow override:** [Frozen Screen Structure v1.1](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md) specifically for its `To do / In progress / Done` *personal-progress vocabulary only*. Its navigation, provider rules, visual system and all other screen contracts remain frozen and unchanged.

> **IMPORTANT — FUTURE CODEX / LEAH IMPLEMENTATION:** Student-facing **personal progress is exactly `To do` and `Done`**. **Remove `In progress` everywhere it currently denotes personal task progress.** Do not modify code, migrations, branches or production records merely because this ADR was published. Implement only in the separately approved next M2 task/status integration; coordinate UI changes with Mae.

## Context and source audit

In the November 7 `UI-UX-Version-1` branch, the current manual personal-progress model is `todo | in_progress | done`. Its checkbox-style action cycles `todo → in_progress → done → todo`, requiring two actions to finish a To do item without adding a distinct functional benefit. The label also appears in the My Work filter/badge, Home count and segment, Next Up card, item detail and new personal-task editor. None of this tracks work sessions, measurable completion, uploaded drafts or automatic starting. The separate official provider-submission state remains a necessary and different concept.

Affected **future implementation locations** (for inspection, NOT modified by this ADR):

- `src/features/academic-items/types.ts` — three-value `PersonalProgress` type.
- `src/stores/academic-store.ts` — `updatePersonalProgress` and filters.
- `src/components/organisms/work-list.tsx` — filter pills, counts, badges and three-stage checkbox cycle.
- `src/components/molecules/next-up-card.tsx` — cycle action and visual state.
- `src/app/(student)/home/page.tsx` — To do/In progress/Done counts and segmented summary.
- `src/components/organisms/item-detail-header.tsx` — three-option personal progress selector.
- `src/components/organisms/personal-task-sheet.tsx` — three-option new-task progress selector.
- `src/components/atoms/personal-status.tsx` — three-option badge.
- `src/components/organisms/work-calendar.tsx` and `src/components/organisms/work-sidebar-schedule.tsx` — confirm consistent task display without inventing a separate status.
- M1's `supabase/migrations/20261107143000_m1_foundation.sql` — `personal_task_states.progress` currently allows `todo, in_progress, done`; the migration is **immutable historical evidence**, not to be edited.
- Tests, mock fixtures, typed backend contracts and any newer M3A/Leah files need a scoped dependency search before implementation.

## Decision — personal progress only

1. **Exactly two student-facing personal statuses:** `To do` and `Done` (`todo` / `done` in new backend/client contracts). New personal tasks default to To do. No In Progress filter, selection, badge, progress meter segment or hidden cycling step.
2. **One-click toggle:** To do → Done; Done → To do, including from My Work and Next Up. The action must be accessible and consistent; do not require a second click to mark Done.
3. **Home:** Show accurate outstanding/completed counts and an understandable two-state summary if a progress visualization is retained. `Due` is computed from actual due dates, **not** the number of To do items. Handle zero total tasks without fabricated counts or minimum progress segments.
4. **My Work:** Only `All`, `To do`, `Done` top-level personal-progress filters; keep existing source, course and list/calendar navigation. Item Detail and Personal Task editor use the same simplified choices. New-task status may default To do without a redundant status control if Mae approves that smallest UX change.
5. **Cross-screen and persistence:** Personal completion changes propagate to Home, My Work, Next Up, item details and calendar where applicable. Changes survive refresh and do not leak across users. Deadline, overdue and provider submission statuses remain separate.
6. **No provider write on personal Done:** Marking a Google/imported or simulated-provider assignment Done is a student note only. It must **never** trigger a Classroom `turnIn`, claim a Microsoft submission, fabricate a receipt, or automatically equate Done with Officially Submitted.
7. **Submission stages stay:** This ADR does **not** remove uploading, attaching, submitting, verification_pending or any legitimate asynchronous operation stages. It only removes the **manual student personal** `in_progress` category.

## SQL migration / compatibility plan (implement later, not in this docs change)

- Inspect current Supabase data, RLS, generated database types, and all frontend dependents before migrating.
- Prefer a **new forward-only SQL migration**; do not edit or reapply the existing M1 foundation migration.
- Inspect/reconcile existing `in_progress` rows and normalize any legacy personal progress to `todo` unless a specific existing record warrants an approved exception. Preserve task IDs, due dates, title and independent official submission states.
- Update the CHECK constraint, TypeScript unions, backend request validation, API returns, demo fixtures, and test assertions in one reviewed release sequence. Coordinate old client compatibility and avoid transient broken writes.
- Re-run two-user RLS ownership tests and persistent task CRUD tests. The database may temporarily accept the legacy value until the migration is verified; that does not make it an approved **new** UI state.
- The M1 schema changes are under Leah's M2 implementation scope (technical lead reviews migrations); M3A must not edit the task-store/schema for this UX decision.

## Owner, branch and implementation gate

- **Leah — M2:** task CRUD, persistence, one-click status behavior, status normalization, Home/My Work/calendar synchronization, tests. Scope any frontend adjustment tightly; involve Mae for visual/interaction review.
- **Technical lead — M1/M3A:** owns integration architecture and review, must not preempt Leah's M2 implementation. Future Google/Classroom work must not treat personal progress as provider verification.
- **Mae — frontend:** retain approved layouts, tokens, responsive behavior and newer UI-UX refinements. No broad redesign; review the smallest necessary status-control adjustment.
- **Git branches:** No UI code, SQL migrations or changes to `UI-UX-Version-1`, `feat/m1-supabase-foundation` or `feat/m3a-google-classroom-api` are made by this ADR. This decision lives on `main` and must be deliberately merged/cherry-picked into active development work.
- **Definition of done for M2:** visible To do/Done only; one-click Done/reopen; correct counts by actual state/due date; persistence after refresh; RLS user isolation; zero false official-submission claim; preserved Mae design; reviewed migration and TypeScript/test updates.

## Change control

This is a **targeted product simplification**, not a deletion of personal progress altogether, not a reversal of the Google/Teams pilot decision, and not permission to redesign the UI. The historical v1.1 and M1 artifacts remain readable for traceability. Do not label M2 complete until the implementation and regression tests pass.
