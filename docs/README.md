# QCU Academic Hub — Documentation Index

## Frozen sources of truth

1. [Frozen Screen Structure v1.0](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md) — **UX authority:** S01–S10 and U01–U02; four primary destinations; shared actions, state, and cross-screen test cases.
2. [Implementation Plan v1.0](product/QCU_Academic_Hub_Implementation_Plan_v1.0.md) — **Engineering authority:** Next.js/Supabase stack, DeepSeek via OpenRouter with privacy gate, read-only LMS integration strategy, database contracts, M0–M5 execution and MIT reuse catalog.

## Frozen visual reference direction

3. [Frozen Visual Reference Baseline v1.0](design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) — **Art direction authority:** Linear-first Quiet Academic minimalism, source-honest task-first composition, excluded MyStudyLife aesthetics; exact design tokens remain pending S03 approval.

## Supporting, editable documents

4. [Brand Direction Lite + UI Design System Lite v0.1](design/QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md) — **Working, non-frozen component and visual-token proposal** derived from the Linear-first baseline; includes latest S03 critique and paired-review acceptance checks.
5. [Visual Direction Handoff v1.0](design/VISUAL_DIRECTION_HANDOFF_v1.0.md) — visual generation order, component consistency, reference-screen checklist, responsive states. Not an approved visual theme or alternate UX freeze.
6. [Third-Party Reuse Ledger](licenses/THIRD_PARTY_REUSE.md) — actual third-party package/copy adoption and license evidence; no packages adopted yet.

## Document precedence

- Screens, button behavior, navigation or labels: **Frozen Screen Structure** prevails.
- Architecture, integrations, AI privacy, or milestones: **Implementation Plan** prevails unless it conflicts with the UX contract.
- Visual style and reference hierarchy: **Frozen Visual Reference Baseline** prevails; use the **working Brand + UI Lite v0.1** for candidate tokens/component recipes and **Visual Direction Handoff** for screen-by-screen production. Neither changes frozen screen behavior.
- Any conflict or change to a frozen decision requires an explicit proposal with affected screens, actions, milestones, and team approval. Do not silently overwrite a baseline.
- A design reference does **not** prove real data synchronization, provider consent, AI access, or official submission.

## Next activity

Create exploratory **S03 Home mobile + desktop** references using the visual handoff. Refine and review them against the frozen visual baseline and working brand/UI-lite proposal first, then freeze exact design tokens in a later design-system document and carry them across S04/S05/U02 and the remaining screens.

## Future structure

Create additional folders only when actual artifacts exist: `design/references/`, `decisions/`, `engineering/`, `qa/`, and application code, tests and migrations. Do not add empty scaffolding as evidence of progress.
