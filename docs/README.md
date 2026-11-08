# QCU Academic Hub — Documentation Index

**Active MVP:** v1.1, approved October 26, 2026 · **Presentation target:** November 26, 2026.

> **Scope summary:** Student-first centralized academic workspace; **Google Classroom + Microsoft Teams** are November target providers. Provider-native upload/submit/verify is enabled only for authorized/eligible assignments. Google uses a Classroom **Draft add-on pilot**; Teams uses **Graph Education with tenant admin consent**. Canvas deferred. No universal submission promise. Historical v1.0 UX/engineering docs are superseded by v1.1 but deliberately preserved.

## Read these first — active sources of truth

1. [Frozen Screen Structure & UX Flow v1.1](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md) — **highest UX authority:** four destinations, S01–S10/U01–U02, provider-dependent S05 submissions, official-vs-local state and edge cases.
2. [Master Implementation Plan v1.1](product/QCU_Academic_Hub_Implementation_Plan_v1.1.md) — **engineering authority:** Next.js/Supabase stack, data contract, Google/Teams adapters, permissions, submission safety and M0–M5.
3. [ADR-001: Provider Scope & Student Submissions](decisions/ADR-001_MVP_Provider_Submission_Revision_v1.1.md) — formally documents the read-only → eligible-submission change and why Canvas was deferred.
4. [Frozen Visual Reference Baseline v1.0](design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) — **art-direction authority remains frozen:** Linear-first Quiet Academic.
5. [Submission UX Design Addendum v1.1](design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md) — S05 upload, confirm, error, verified receipt, fallback and status components; complements the unchanged visual baseline.
6. [Visual Reference Handoff v1.1](design/VISUAL_DIRECTION_HANDOFF_v1.1.md) — **active reference generation order** and consistent Google/Teams demo fixture, without Canvas.
7. [Brand Direction + UI System Lite v0.1](design/QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md) — candidate visual/component tokens, not production-frozen; v1.1 submission addendum takes precedence for new UI.
8. [Kyu Appearance Themes Handoff v1.0](design/appearance/KYU_APPEARANCE_THEMES_HANDOFF_v1.0.md) + [ADR-004](decisions/ADR-004_2026-11-09_APPEARANCE_THEME_SYSTEM.md) — **colour authority for appearances:** 7 themes x light/dark, Blueberry Sorbet default, canonical tokens JSON.

## Provider implementation checklists

- [Google Classroom Add-on Draft Test Plan v1.1](integrations/GOOGLE_CLASSROOM_ADDON_DRAFT_TEST_PLAN_v1.1.md) — teacher-attached add-on, permitted student OAuth, Drive attachment, Classroom turnIn and official read-back. Draft/testing ≠ production Marketplace publication.
- [Microsoft Graph Admin Consent Request v1.1](integrations/MICROSOFT_GRAPH_ADMIN_CONSENT_REQUEST_v1.1.md) — school tenant admin's approval of delegated `EduAssignments.ReadWrite`, file-upload permissions and teacher/student test scenario. Not granted yet.

## Supporting references and retained history

- [Third-Party Reuse Ledger](licenses/THIRD_PARTY_REUSE.md) — adopted packages/copies and license audit; use v1.0 plan's MIT reuse catalog for candidates, not authorization to deploy.
- [Historical Screen Structure v1.0](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md) — original read-only contract; superseded for active scope.
- [Historical Implementation Plan v1.0](product/QCU_Academic_Hub_Implementation_Plan_v1.0.md) — original read-only plan; superseded for active scope.
- [Historical Visual Handoff v1.0](design/VISUAL_DIRECTION_HANDOFF_v1.0.md) — pre-submission screenshot workflow; superseded by v1.1.
- **Frozen visual v1.0 is not superseded**; its stable art direction stays approved.

## Precedence and live-demo claims

- Screen navigation, interactions, local-vs-provider states: **UX v1.1**.
- Architecture, OAuth, integrations, data and milestone gates: **Master Plan v1.1** + ADR-001.
- Core look/feel: **Frozen Visual Baseline v1.0**; latest v1.1 design addendum governs submission components.
- Candidate colors/dimensions in UI Lite v0.1 are **not** a final token freeze.
- Historical v1.0 UX or technical statements excluding submission **do not apply to v1.1**.
- **Approved scope ≠ access granted ≠ production launch ≠ successfully tested integration.** Test real provider submissions and read back official states before claiming they work; label mock/Draft/test conditions.

## Next engineering action

Run the earliest thin vertical-slice test: Google Draft add-on with eligible test teacher/student and assignment attachment; in parallel submit Graph consent request to QCU IT. Implement the student app and manual/CSV workflows independently of external approval. Do not add Canvas, n8n on submit path, or instructor gradebook for November.

Create folders only for real artifacts, not empty scaffolding. Use reviewed branches/milestones for implementation.
