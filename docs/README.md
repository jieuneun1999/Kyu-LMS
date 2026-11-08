# Kyu — Documentation Index

**Active execution authority:** [Kyu Master Implementation Plan v1.2](product/Kyu_Master_Implementation_Plan_v1.2.md) and [ADR-002](decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md), accepted November 8, 2026.
**Presentation target:** November 26, 2026.
**Core application:** Supabase/Auth + Next.js student workspace with **Home, My Work, Courses, Updates**.
**Current provider development:** real Google Classroom API pilot on personal Google test accounts and a clearly labeled independent simulated Teams-style LMS service. Neither live Google success nor actual Microsoft access is presumed.

## Read these first — binding documents

1. [Frozen Screen Structure v1.1](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md) — highest authority for screens, journeys, official-vs-personal states.
2. [Kyu Master Implementation Plan v1.2](product/Kyu_Master_Implementation_Plan_v1.2.md) — active milestones, provider execution, ownership and security gates; controls changed sections of v1.1.
3. [ADR-002 — Google API personal-account pilot and simulated LMS](decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) — explicit technical decision and limitations.
4. [Implementation Plan v1.1](product/QCU_Academic_Hub_Implementation_Plan_v1.1.md) and [ADR-001](decisions/ADR-001_MVP_Provider_Submission_Revision_v1.1.md) — retained and still controlling for safe architecture, normalized academic records, per-item capability and official provider verification, unless superseded by v1.2.
5. [Frozen Visual Reference v1.0](design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) and [Submission UX Addendum v1.1](design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md) — Mae's approved visual/UI direction.
6. [Visual Direction Handoff v1.1](design/VISUAL_DIRECTION_HANDOFF_v1.1.md) — design artifacts and reference behavior.

## Active development test plans

- [M3A: Personal Google Account Classroom API Pilot v1.2](integrations/GOOGLE_CLASSROOM_PERSONAL_ACCOUNT_API_PILOT_v1.2.md) — teacher OAuth, project-created assignment, student OAuth, real sync, attachment and official read-back gates.
- [M3B: Simulated External LMS API v1.2](integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md) — independent mock API and explicitly synthetic receipts.
- [M1 backend reference](M1_BACKEND.md), [M1 execution record](M1_EXECPLAN.md), and [Nov 8 checkpoint](checkpoints/M1_2026-11-08.md) — maintained in the M1 implementation branch, not yet merged into main.
- [M3A execution record](M3A_EXECPLAN.md), [owner-requested checkpoint](checkpoints/M3A_2026-11-08.md), and [Google setup](integrations/M3A_GOOGLE_SETUP.md) — OAuth preparation on the M3A branch, paused before live G0 acceptance. Final build checks remain open.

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

- **UX and visuals:** Frozen Screen Structure v1.1 + frozen visual baseline and approved Mae updates. No redesign.
- **Active provider scope and calendar:** Master v1.2 + ADR-002.
- **Submission and storage security:** Retained master v1.1 where compatible with v1.2; no fake provider outcomes.
- **Core Auth status:** M1 code implemented and tested using synthetic identities, but delivered confirmation/recovery email testing remains open. The M1 branch and newer Mae UI branch must be integrated carefully; neither is automatically merged by this docs update.
- **Leah owns M2:** Personal Tasks CRUD, persistence and cross-screen task progress. M3A must not implement her module.
- **Genuine Google verification ≠ mock service receipt:** Real Google success requires real API read-back of TURNED_IN; Microsoft Teams is **not connected**.
- **Approved architecture ≠ granted OAuth consent ≠ live test success ≠ institutional production rollout.**

## Immediate next action

Begin **M3A G0** Google Cloud/Classroom API/OAuth preparation on a separate branch derived from the latest reviewed M1 foundation, incorporating this main documentation update. Verify live personal Google teacher/student API feasibility gate-by-gate; defer M3B until assigned. Do not change Mae's styling, implement Leah's work or enable unverified Submit.
