# QCU Academic Hub

**Initial Centralized LMS** is the repository for **QCU Academic Hub**, a proposed student-focused academic companion for Quezon City University. It aims to organize accessible assignments, activities, deadlines, announcements, and academic resources across supported sources while leaving actual course submissions and grading in the original LMS.

> **Status:** Frozen UX and implementation specifications committed; visual direction exploration is next. No deployed application, working school integration, or live AI access is claimed.

## Student experience

Four primary destinations: **Home · My Work · Courses · Updates**. Global utilities: contextual AI Assistant, Search, and Settings & Connections. Supporting flows include Sign In, Connect Sources, academic item detail, course workspace and personal-task editing.

The core student loop is **Connect or enter information → Review next tasks → Open details → Organize personal progress → Open original LMS if needed**.

## Read these before starting

- [Documentation index and precedence](docs/README.md)
- [Frozen Screen Structure and UX Flow Contract v1.0](docs/product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md)
- [Frozen Implementation Plan v1.0](docs/product/QCU_Academic_Hub_Implementation_Plan_v1.0.md)
- [Frozen Linear-First Visual Reference Baseline v1.0](docs/design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md)
- [Brand Direction Lite + UI Design System Lite v0.1 (working proposal)](docs/design/QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md)
- [Visual Direction Handoff v1.0](docs/design/VISUAL_DIRECTION_HANDOFF_v1.0.md)
- [Third-Party Reuse Ledger](docs/licenses/THIRD_PARTY_REUSE.md)

## Approved technical direction

- Next.js App Router + TypeScript, Tailwind CSS + shadcn/ui
- Supabase Auth + PostgreSQL with per-user RLS
- Read-only official LMS REST adapters; **Google Classroom is the first feasibility target**, not a promised integration
- Server-side **DeepSeek via OpenRouter**, conditional on privacy/provider suitability; synthetic data only until approved
- Vercel + Supabase hosting target; validated manual/CSV fallback if provider access is blocked

## Milestones (November 26 class presentation target)

| Milestone | Planned dates, 2026 | Gate |
|---|---|---|
| M0 | Oct 24–28 | Architecture, permissions feasibility and reuse decisions |
| M1 | Oct 29–Nov 4 | Login, protected app shell, schema and navigation |
| M2 | Nov 5–11 | Fully functional student academic workflow using persistent data |
| M3 | Nov 12–18 | Conditional read-only LMS integration and source-grounded assistant |
| M4 | Nov 19–23 | Security, UX QA, stabilization |
| M5 | Nov 24–26 | Release candidate, documentation and presentation |

The implementation plan has detailed tasks and acceptance criteria.

## Development and design rules

- Never change the four primary destinations or cross-screen behavior without a documented UX scope decision.
- The same academic item must carry the same identity and consistent status on Home, Work, Courses, Updates, Search and AI.
- Personal **Done** does **not** mean LMS **Submitted**. Source links open the original provider; the hub does not submit.
- Never show sample/mock data as real synchronized data, or expose private student records to an unapproved AI provider.
- Prefer audited MIT upstream libraries, record actual reuse in the ledger, and work milestone-by-milestone in reviewed branches.
- **Linear-first Quiet Academic is the approved visual baseline; no individual image references have been approved yet.** Begin with S03 Home mobile + desktop to validate and finalize precise design tokens, then propagate approved patterns across the other frozen screens.
