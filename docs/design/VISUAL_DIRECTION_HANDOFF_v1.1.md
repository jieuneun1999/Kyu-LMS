# QCU Academic Hub — Visual Direction & Screen Reference Handoff v1.1

**Status:** ACTIVE DESIGN HANDOFF, implementing v1.1 submission-capable student MVP  
**Date:** October 26, 2026  
**Visual authority:** [Frozen Linear-first Visual Baseline v1.0](./QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) — still frozen and approved  
**Working brand/component tokens:** [Brand and UI System Lite v0.1](./QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md) — provisional measurements  
**Submission component authority:** [Submission Design Addendum v1.1](./QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md)  
**Active UX:** [Frozen Screen Structure v1.1](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md)

## Non-negotiable design authority

Linear-first, Quiet Academic: compact light sidebar, neutral application canvas, calm primary task list, consistent source metadata, low borders, restrained Campus Blue, clear typography and understated action states. Never copy Linear assets. MyStudyLife excluded. No permanent AI column, marketing-like gradients, KPI tiles, five-tab mobile nav, oversized academic mascots or big status decorations.

**This handoff does not change route structure.** Exactly four top-level destinations remain Home (S03), My Work (S04), Courses (S06), Updates (S08).

## v1.1 adjustments

1. **Visible supported providers:** Google Classroom and Microsoft Teams. Canvas is outside the November target and should not be shown as an active connected account, available submit destination, or included in canonical samples.
2. **Professors remain in originating platforms.** Do not design general professor-side authoring, grading or content administration inside the Hub. A minimal Google Classroom add-on teacher iframe is a necessary technical integration surface, not a new Hub tab/dashboard.
3. **Direct submit is per-item and conditional.** S05 displays a native submission UI ONLY for officially eligible items with correct identity and OAuth; otherwise one truthful Open in LMS fallback.
4. **Provider-verified success differs from local progress.** Uploaded ≠ Attached ≠ Officially Submitted; local Done ≠ LMS Submitted.
5. **Google Draft add-on and Teams Entra consent are pilot gates**, not blanket school-wide deployment promises. Label demos and stale source data.

## Shared screen reference dataset (demo fixture v1.1)

**Reference date:** Saturday, October 24, 2026, for screenshot continuity (not a claim about today's real date). **Student:** Alex. **Workspace:** Demo workspace.

| ID | Title | Course | Source | Due | Personal |
|---|---|---|---|---|---|
| demo-net-101 | Static Routing Activity | NET101 | Microsoft Teams · Demo source | Oct 26, 2026 | To do |
| demo-im-201 | SQL Database Exercise | Information Management | Google Classroom · Demo source | Oct 28, 2026 | In progress |
| demo-dsa-301 | Stacks and Queues Assessment | DSA | Microsoft Teams · Demo source | Oct 30, 2026 | To do |

**Latest Updates:** NET101 — New routing instructions posted — Oct 24; Information Management — SQL practice files available — Oct 23.

This is entirely **synthetic**. It is not real Teams or Classroom synchronization. Only use a hypothetical eligible Google add-on item in a specially labeled S05 `Google Add-on Test` state, never imply the above generic demo task is already submission-authorized.

## Reference production order and minimum states

1. **S03 Home Desktop 1440×900** and **Mobile 390×844**: paired screenshots, one design language, identical demo fixture. Large, readable Next Up list, compact This Week week strip with deadline markers, short Latest Updates feed.
2. Review S03 pair for content quality, information density, typography, tokens, navigation and original product personality. **Do not freeze exact colors/type until both are approved.**
3. **S05 Academic Item Detail** desktop and mobile: default instructions, Google eligible upload/confirm/receipt; Google non-associated fallback; Teams consent-pending fallback; Teams eligible and verified; file partial upload/verification pending.
4. **S04 My Work** list/calendar, with personal progress independent from official submission.
5. U02 Personal Task editor; S06 Courses; S07 Course workspace; S08 Updates; S02 Connect Sources; S10 Settings; U01 Search; S09 AI; S01 Sign In.
6. State coverage: loading, empty, disconnected, stale, error, access denied, local-only, Demo vs actual connected.

## Reusable component contract

- Header / sidebar / four mobile tabs: consistent; AI is contextual.
- `AcademicItemRow`: canonical course/source/due/personal state; optional separate verified provider submission marker.
- `ThisWeekStrip`: dates + urgency markers, not duplicate task list.
- `ProviderIdentity` and `SyncFreshness`: calm, neutral, truthful.
- `SubmissionCapabilityNotice`: inline reason and genuine provider link.
- `SubmissionPanel`: lightweight dropzone, attachment list, progress, explicit provider CTA.
- `SubmissionConfirmation`: includes provider identity and selected file(s), cancel action; never auto-submits.
- `VerifiedReceipt`: official state, timestamp, provider reference/link; no success without read-back.

## Image quality gate

Reject references that:
- Invent Canvas integrations, fake connected providers, universal submit for unassociated Google coursework, admin-facing tabs, or professor grading.
- Label a selected file or local Done as submitted.
- Have truncated text, tiny metadata, inconsistent course names and dates, massive cards, duplicated Next Up/This Week tasks, or an unbalanced empty desktop.
- Change fonts/color/component language between mobile and desktop.
- Hide origin/verification/demo context.

## Implementation handoff

Use the frozen UX v1.1 contract for behavior, Master Plan v1.1 for engineering, this handoff and submission addendum for design. Never infer API availability from an image. File a documented approval request for route, data-permission or provider changes. Archive prior [Visual Handoff v1.0](./VISUAL_DIRECTION_HANDOFF_v1.0.md) as historical initial exploration. 
