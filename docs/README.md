# QCU Academic Hub — Documentation Index

## Frozen sources of truth

1. [Frozen Screen Structure v1.0](product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md) — **UX authority:** S01–S10 and U01–U02; four primary destinations; shared actions, state, and cross-screen test cases.
2. [Implementation Plan v1.0](product/QCU_Academic_Hub_Implementation_Plan_v1.0.md) — **Engineering authority:** Next.js/Supabase stack, DeepSeek via OpenRouter with privacy gate, read-only LMS integration strategy, database contracts, M0–M5 execution and MIT reuse catalog.

## Supporting, editable documents

3. [Visual Direction Handoff v1.0](design/VISUAL_DIRECTION_HANDOFF_v1.0.md) — visual generation order, component consistency, reference-screen checklist, responsive states. Not an approved visual theme or alternate UX freeze.
4. [Third-Party Reuse Ledger](licenses/THIRD_PARTY_REUSE.md) — actual third-party package/copy adoption and license evidence; no packages adopted yet.

## Document precedence

- Screens, button behavior, navigation or labels: **Frozen Screen Structure** prevails.
- Architecture, integrations, AI privacy, or milestones: **Implementation Plan** prevails unless it conflicts with the UX contract.
- Image generation, screen variants and design review: use **Visual Direction Handoff**, without inventing new functionality.
- Any conflict or change to a frozen decision requires an explicit proposal with affected screens, actions, milestones, and team approval. Do not silently overwrite a baseline.
- A design reference does **not** prove real data synchronization, provider consent, AI access, or official submission.

## Next activity

Create exploratory **S03 Home mobile + desktop** references using the visual handoff. Review them first, then freeze design tokens in a later design-system document and carry them across S04/S05/U02 and the remaining screens.

## Future structure

Create additional folders only when actual artifacts exist: `design/references/`, `decisions/`, `engineering/`, `qa/`, and application code, tests and migrations. Do not add empty scaffolding as evidence of progress.
