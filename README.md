# QCU Academic Hub

**Initial Centralized LMS** is the development repository for **QCU Academic Hub**, a proposed student-focused academic companion for Quezon City University. It unifies accessible assignments, activities, deadlines, announcements and resources from supported LMS accounts; students manage personal progress and may submit **eligible** assignments from within the Hub using official provider APIs.

> **Current state (October 26, 2026):** MVP architecture and frozen UX contracts revised to **v1.1**. The repository documents targeted integrations, **not** proof of school consent, public Marketplace approval, a deployed backend or successful live submission. Presentation target: **November 26, 2026**.

## November v1.1 product scope

- **Student app:** Home, My Work, Courses, Updates; Search, contextual AI, Settings & Connections, personal task editing, detail and course views.
- **Target LMS providers:** Google Classroom and Microsoft Teams for Education. **Canvas deferred.**
- **Professor workflows unchanged:** professors publish and grade inside their original LMS. Google professors attach the QCU Hub add-on to eligible Classroom assignments during the pilot; Teams teachers continue using Teams Assignments.
- **Submission capability:** Students can upload/submit through Hub **only for provider-verified eligible assignments**. Other assignments use an explicit **Open in Original LMS** fallback; no fake universal Submit button.
- **Google pilot:** Classroom add-on saved as **Draft** for allowed teacher/student testers, student OAuth, Drive file attachment, Classroom `turnIn`, and official `TURNED_IN` read-back. Public Marketplace publication is not part of November's minimum pilot.
- **Teams pilot:** Microsoft Graph Education submission, dependent on QCU Entra tenant administrator consent for delegated `EduAssignments.ReadWrite` plus appropriate file scopes, and real Education Class assignments. A `.edu` account is not sufficient.
- **Storage:** Supabase PostgreSQL stores actual academic/user data and submission attempt metadata. Submitted documents stay in original Google Drive/Classroom or Microsoft SharePoint/Teams wherever the sanctioned flow supports it; no permanent duplicate PDFs by default.
- **No n8n critical-path submit automation, additional submission microservice, separate professor dashboard or AI-initiated submission.**

## Active documentation — start here

- [Documentation index and precedence](docs/README.md)
- [Frozen Screen Structure & UX Flow v1.1](docs/product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md)
- [Master Implementation Plan v1.1](docs/product/QCU_Academic_Hub_Implementation_Plan_v1.1.md)
- [ADR-001: MVP provider scope and submissions](docs/decisions/ADR-001_MVP_Provider_Submission_Revision_v1.1.md)
- [Frozen Linear-first Visual Reference Baseline v1.0](docs/design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md) (still art-direction authority)
- [Submission Design Addendum v1.1](docs/design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md)
- [Active Visual Direction Handoff v1.1](docs/design/VISUAL_DIRECTION_HANDOFF_v1.1.md)
- [Brand Direction + UI Design System Lite v0.1](docs/design/QCU_Academic_Hub_Brand_Direction_and_Design_System_Lite_v0.1.md) (working tokens)
- [Google Classroom Draft Add-on Pilot](docs/integrations/GOOGLE_CLASSROOM_ADDON_DRAFT_TEST_PLAN_v1.1.md)
- [Teams Graph Admin Consent Request](docs/integrations/MICROSOFT_GRAPH_ADMIN_CONSENT_REQUEST_v1.1.md)
- [Third-Party Reuse Ledger](docs/licenses/THIRD_PARTY_REUSE.md)

**Historical v1.0 screen and implementation plans are retained for traceability but superseded.** Don't implement the read-only-only v1.0 boundary when building v1.1. The **Linear-first Quiet Academic** visual baseline itself remains approved and unchanged.

## Technical stack

- Next.js App Router + TypeScript; Tailwind CSS + shadcn/ui.
- Supabase Auth and PostgreSQL with per-user RLS.
- Google Classroom API + Google Drive + embedded Classroom Add-on with Draft testing.
- Microsoft Graph Education API, Microsoft delegated OAuth, provider SharePoint submission resources.
- Typed server-side submission capability, upload/attach/submit/verify adapters; state machine + idempotent error recovery.
- Server-side DeepSeek through OpenRouter **only if student-data privacy controls are approved**; safe deterministic search otherwise.
- Vercel + Supabase target; mock/contract tests and actual provider read-back acceptance.

## Delivery plan

| Milestone | Dates in 2026 | Release gate |
|---|---|---|
| M0 | Oct 24–28 | v1.1 scopes, initial Google teacher/test eligibility, Teams IT consent request, API contract tests |
| M1 | Oct 29–Nov 4 | Auth, RLS, shell, account connections, submission state infrastructure |
| M2 | Nov 5–11 | Core student UX, normalized records, manual fallback, submission UI |
| M3 | Nov 12–18 | Eligible Classroom Draft pilot and conditional Teams Graph integration, privacy-gated AI |
| M4 | Nov 19–23 | Security, upload failure/reconciliation, responsive UI, provider evidence |
| M5 | Nov 24–26 | Honest product demo: only live integrations that passed provider-verified acceptance |

## Engineering rules

- Preserve **four** primary destinations and canonical academic-item identity across all screens.
- **Personal Done ≠ Officially Submitted.** An uploaded/attached file ≠ submitted. Official state needs provider read-back.
- Do not claim Google can submit arbitrary existing teacher-created coursework without add-on/developer association. Do not claim Teams Graph can write using a student `.edu` account without tenant admin consent.
- Keep source access, freshness, OAuth/permission and testing environment explicit; never present mock results as real.
- Protect student records, OAuth credentials and file transfers; no permanent duplicate document retention by default.
- Review actual third-party license/adoption in reuse ledger; implement milestone-by-milestone in reviewed branches.
