# Kyu — Documentation Index

**Active execution authority:** [Kyu Master Implementation Plan v1.2](product/Kyu_Master_Implementation_Plan_v1.2.md) and [ADR-002](decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md), accepted November 8, 2026.
**Presentation target:** November 26, 2026.
**Core application:** Supabase/Auth + Next.js student workspace with **Home, My Work, Courses, Updates**.
**Current provider development:** real Google Classroom API pilot on personal Google test accounts and a clearly labeled independent simulated Teams-style LMS service. Neither live Google success nor actual Microsoft access is presumed.

**Current execution:** [FINAL-CORE Run Packet](FINAL_CORE_RUN_PACKET.md), [ExecPlan](FINAL_CORE_EXECPLAN.md), [shared Supabase migration and recovery](FINAL_CORE_COURSEBRIDGE_MIGRATION.md), [ADR-009](decisions/ADR-009_SHARED_SUPABASE_COURSEBRIDGE.md), and [current checkpoint](checkpoints/FINAL_CORE_SHARED_SUPABASE.md). These record the November 17 integration work without replacing the preserved milestone evidence below.

> Student personal progress uses **To do / Done**. Official Classroom status comes from provider readback. See [current state](../state.md) for the verified milestone.

## Read these first — binding documents

1. [Frozen Screen Structure v1.1](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md) — authoritative for screens, journeys and official-vs-personal states **except personal-progress statuses, superseded by ADR-003**.
2. [Kyu Master Implementation Plan v1.2](product/Kyu_Master_Implementation_Plan_v1.2.md) — active milestones, provider execution, ownership and security gates; controls changed sections of v1.1.
3. [ADR-002 — Google API personal-account pilot and simulated LMS](decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) — explicit technical decision and limitations.
4. **[ADR-003 — To do / Done simplification](decisions/ADR-003_2026-11-08_SIMPLIFY_PERSONAL_PROGRESS.md) — mandatory exception for the next M2 personal-progress implementation.**
5. [Implementation Plan v1.1](product/QCU_Academic_Hub_Implementation_Plan_v1.1.md) and [ADR-001](decisions/ADR-001_MVP_Provider_Submission_Revision_v1.1.md) — retained and still controlling for safe architecture, normalized academic records, per-item capability and official provider verification, unless superseded by v1.2.
6. [Frozen Visual Reference v1.0](design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) and [Submission UX Addendum v1.1](design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md) — Mae's approved visual/UI direction.
7. [Visual Direction Handoff v1.1](design/VISUAL_DIRECTION_HANDOFF_v1.1.md) — design artifacts and reference behavior.
8. [Kyu Appearance Themes Handoff v1.0](design/appearance/KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md) + [ADR-004](decisions/ADR-004_2026-11-09_APPEARANCE_THEME_SYSTEM.md) — **colour authority for appearances:** 7 themes x light/dark, Blueberry Sorbet default, canonical tokens JSON.

## November 10 planning and handoffs

- [Kyu Lecture Companion — simulated shared-transcript pilot v0.1](experiments/KYU_LECTURE_COMPANION_SIMULATED_PILOT_v0.1.md) — **proposed future experiment, not implemented**: one synthetic source, real private Realtime fan-out, many permitted viewers, one prepared summary; no Meet audio, transcription API, or paid requirement.
- [Leah's M2 Personal Tasks implementation handoff](handovers/M2_PERSONAL_TASKS_LEAH_TAGLISH_HANDOFF_v1.0.md) — safe branch starting point, M1 schema/RLS, To do/Done migration, tests and coordination boundaries.
- [Latest backend checkpoint in M3A branch](https://github.com/jieuneun1999/Initial-Centralized-LMS/blob/feat/m3a-google-classroom-api/docs/checkpoints/M3A_2026-11-10_GITHUB_SAVE.md) — student Google OAuth lifecycle tested and narrow private migration verified; G2 course reads and full M1 delivered-link acceptance remain open. This checkpoint is on the **M3A branch**, not merged into main.

## November 12 — M3B handoff (branch `feat/m3b-coursebridge-simulated-lms`)

- [M3B CourseBridge simulated LMS handoff v1.0](handovers/M3B_COURSEBRIDGE_SIMULATED_LMS_HANDOFF_v1.0.md) — end-to-end plan: independent CourseBridge service, OAuth-lite connection, Kyu `simulated_lms` adapter, gates B0–B7.
- [CourseBridge API v1 (OpenAPI)](integrations/COURSEBRIDGE_API_v1.openapi.yaml) and [ADR-007 (PROPOSED)](decisions/ADR-007_2026-11-12_SIMULATED_LMS_PROVIDER_IDENTITY.md).
- [CourseBridge prototype design reference](design/coursebridge/README.md).

## November 18 — Lecture Companion design (branch `design/lecture-companion-prototype`)

- [Lecture Companion Claude Design prototype](design/lecture-companion/README.md) — six desktop/mobile frames (Course Lectures, Lecture Companion, Google Meet settings card) plus a Codex handoff board. Design reference only.

## Active development test plans

- [M3A: Personal Google Account Classroom API Pilot v1.2](integrations/GOOGLE_CLASSROOM_PERSONAL_ACCOUNT_API_PILOT_v1.2.md) — teacher OAuth, project-created assignment, student OAuth, real sync, attachment and official read-back gates.
- [M3B: Simulated External LMS API v1.2](integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md) — independent mock API and explicitly synthetic receipts.
- [M1 backend reference](M1_BACKEND.md), [M1 execution record](M1_EXECPLAN.md), and [Nov 8 checkpoint](checkpoints/M1_2026-11-08.md) — maintained in the M1 implementation branch, not yet merged into main.

## Future institutional provider references (NOT November pilot prerequisites)

- [Google Classroom Add-on Draft Test Plan v1.1](integrations/GOOGLE_CLASSROOM_ADDON_DRAFT_TEST_PLAN_v1.1.md) — future eligible teacher-attached add-on, institution permission and license required.
- [Microsoft Graph Admin Consent v1.1](integrations/MICROSOFT_GRAPH_ADMIN_CONSENT_REQUEST_v1.1.md) — future real Microsoft tenant approval and Education Class submissions.

## Other retained references

- [Brand Direction + Design System Lite v0.1](design/QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md)
- [Third-Party Reuse Ledger](licenses/THIRD_PARTY_REUSE.md)
- [Historical Screen Structure v1.0](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md)
- [Historical Implementation Plan v1.0](product/QCU_Academic_Hub_Implementation_Plan_v1.0.md)
- [Historical Visual Handoff v1.0](design/VISUAL_DIRECTION_HANDOFF_v1.0.md)

## Precedence, evidence and team boundaries

- **UX and visuals:** Frozen Screen Structure v1.1 + frozen visual baseline and approved Mae updates, **with ADR-003's two-state personal-progress amendment taking precedence only on that feature**. No broad redesign.
- **Active provider scope and calendar:** Master v1.2 + ADR-002.
- **Submission and storage security:** Retained master v1.1 where compatible with v1.2; no fake provider outcomes.
- **Core Auth status:** M1 code implemented and tested using synthetic identities, but delivered confirmation/recovery email testing remains open. The M1 branch and newer Mae UI branch must be integrated carefully; neither is automatically merged by this docs update.
- **Leah owns M2:** Personal Tasks CRUD, persistence, **To do/Done only**, one-click task completion/reopen, Home/My Work/calendar consistency and reviewed legacy migration. M3A must not implement her module.
- **Genuine Google verification ≠ mock service receipt:** Real Google success requires real API read-back of TURNED_IN; Microsoft Teams is **not connected**.
- **Approved architecture ≠ granted OAuth consent ≠ live test success ≠ institutional production rollout.**

## Current integration

See [current state](../state.md), the [integration record](M3A_EXECPLAN.md), and the [Classroom submission runbook](integrations/M3A_GOOGLE_SUBMISSION_PILOT.md) for the combined UI and backend.
