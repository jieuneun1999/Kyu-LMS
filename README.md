# Kyu — Centralized Academic Information and Task Management

**Kyu** (previously QCU Academic Hub) is a student-focused application that organizes coursework, deadlines, updates and personal progress from supported learning platforms in one interface.

**Active development plan:** [Kyu Master Implementation Plan v1.2](docs/product/Kyu_Master_Implementation_Plan_v1.2.md), approved November 8, 2026. **Presentation target:** November 26, 2026.

> **IMPORTANT — NEXT BACKEND/UI IMPLEMENTATION:** Student **personal progress must be simplified to `To do` / `Done` only**, with a one-click complete/reopen action. **No `In progress` filter, option, status badge, or Home segment** once M2 integration is implemented. [ADR-003](docs/decisions/ADR-003_2026-11-08_SIMPLIFY_PERSONAL_PROGRESS.md) is authoritative over the older frozen UX wording for this single behavior. **Code is unchanged today; Mae's UI branch and M1 branch are protected from this docs-only update.**

## November integration scope

- **Actual Google Classroom API pilot:** personal Google test teacher and student, independently authorized with Google OAuth. Teacher creates an assignment through Kyu's Google Cloud developer project; a student may submit through Kyu only for eligible developer-associated coursework, with a real Google Classroom TURNED_IN read-back required for an official receipt. **Not** a Google Workspace for Education Add-on test, and not universal Classroom submission.
- **Simulated Teams-style LMS:** our own independent test service with synthetic courses/assignments/submissions and an HTTP API. It must be explicitly labeled **Simulated LMS**. This is **not Microsoft Teams or Microsoft Graph integration**, and cannot issue official Microsoft receipts.
- **Future institutional paths:** Google teacher-attached Add-on and Microsoft Graph Education (both conditional on licenses, test environment and institutional permissions).

## App architecture

- Next.js App Router, React, TypeScript, Tailwind, Zustand; approved four-tab student frontend **Home, My Work, Courses, Updates**, plus Sign In, Connections, Item Detail, Settings, Search and task editor.
- Supabase Auth (email/password) is Kyu's primary identity. Google OAuth is a **separate account connection** for Classroom API authorization.
- Supabase PostgreSQL + row-level security for normalized student-owned records and authenticated task progress; server-only third-party credentials.
- Shared provider adapter contracts; per-item submission capability and fail-closed behavior. **Personal task Done is never equivalent to official LMS Submitted.**
- **Approved simplification:** The next M2 implementation uses `todo`/`done` only. Existing M1 SQL still accepts legacy `in_progress` until a separately reviewed migration, with RLS tests and data handling. Upload/verification progress remains separate and unchanged.
- Preserved **Linear-first Quiet Academic** UI and Mae's approved frontend refinements. No unrelated redesign.

## Working branch status — November 8, 2026

- **main:** current documentation and active v1.2 provider execution plan. It does not contain the Next.js application.
- **UI-UX-Version-1:** Mae's frontend; November 7 refinements are newer than the M1 starting point.
- **feat/m1-supabase-foundation:** Supabase email/password Auth, protected Next.js routes, eleven-table SQL/RLS foundation, basic contracts and demo submission safety. Prior implementation tests passed, but **real signup/recovery email delivery remains unverified**, so M1 is not fully accepted.

This documentation update is **not a merge or deployment** of the application code.

## Milestone responsibilities

| Milestone | Responsibility | Acceptance |
| --- | --- | --- |
| M0-R | Technical lead: document v1.2 provider decision | Updated authoritative plan and test contracts |
| M1 | Technical lead: complete email/Auth acceptance | Delivered registration and recovery links tested |
| M2 | Leah: Personal Tasks CRUD, persistence and two-state completion | One-click To do/Done across My Work/Home/calendar, safe legacy migration, private data |
| M3A | Technical lead: real Google Classroom API pilot | Google OAuth, real course/assignment and, if authorized, TURNED_IN read-back |
| M3B | Assigned after review: simulated external LMS | Independent API and clearly synthetic verification |
| M4 | Team: QA and integration | Regression, RLS, privacy, error states, responsive design |
| M5 | Team: presentation | Honest demonstration, live and simulated operations labeled |

Full schedule and gates are in the active [master plan](docs/product/Kyu_Master_Implementation_Plan_v1.2.md).

## Documentation and instruction precedence

Start at [docs/README.md](docs/README.md).

- [Frozen Screen Structure v1.1](docs/product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md) remains the UX contract **except for the three-state personal progress superseded by ADR-003**.
- [Frozen Visual Reference v1.0](docs/design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) and [Submission Design Addendum v1.1](docs/design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md) remain the visual authority.
- [ADR-002](docs/decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) controls provider execution; **[ADR-003](docs/decisions/ADR-003_2026-11-08_SIMPLIFY_PERSONAL_PROGRESS.md) controls mandatory two-state personal completion**; Master v1.2 governs both.
- [Master v1.1](docs/product/QCU_Academic_Hub_Implementation_Plan_v1.1.md) and [ADR-001](docs/decisions/ADR-001_MVP_Provider_Submission_Revision_v1.1.md) are retained for history and compatible engineering/security contracts.

**No live provider success is claimed until an official API operation is executed and independently verified.** Demo or synthetic records are always labeled as such.
