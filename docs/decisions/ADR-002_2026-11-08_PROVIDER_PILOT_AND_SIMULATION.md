# ADR-002 — November 2026 Provider Pilot and Simulated LMS Decision

**Status:** ACCEPTED for development and presentation planning by the Kyu technical lead, November 8, 2026.
**Supersedes:** ADR-001's provider execution priorities for the November pilot **only**. ADR-001's student-initiated, per-item eligible submission requirement and provider verification rules remain active.
**Authority:** [Kyu Master Implementation Plan v1.2](../product/Kyu_Master_Implementation_Plan_v1.2.md).

## Context

Kyu (previously QCU Academic Hub) already has an approved student-first, four-tab UI and a Supabase/Next.js M1 implementation branch. The institution uses Google Workspace for Education and Microsoft 365, but no school-controlled add-on licenses, Microsoft Education tenant consent, or authorized test accounts have been confirmed for the development team. Personal Google accounts can create Classroom test classes; Google documents developer-project-associated coursework and student submission methods. Microsoft Graph Education submissions require a suitable education tenant and approved permissions.

The November 26 presentation deadline requires a testable, honest, independently owned integration pilot, without misrepresenting mock functionality as official provider connectivity.

## Decision

1. **Kyu account identity:** Continue using Supabase Auth email/password. Google account authorization is a **separate, explicitly connected OAuth account**, never a replacement for Kyu sign-in. The Google OAuth identity need not have the same email as the Kyu account.
2. **M3A — Live Google Classroom CourseWork API pilot:** Use personal Google test accounts for an authorized teacher and enrolled student. The teacher, through the Kyu-owned Google Cloud project's OAuth client, creates a real Classroom assignment via the official CourseWork API. The student authorizes the same developer project, Kyu reads actual coursework, and only **eligible project-associated ASSIGNMENT** submissions may attach work and call turnIn. A subsequent Google API GET confirming TURNED_IN is the sole basis of a verified Google receipt. This is **not** a Google Classroom Add-on, not universal turn-in, and not proof of institutional approval. Live success is conditional until actually tested.
3. **Institutional Google add-on path preserved, not November prerequisite:** A future eligible Google Workspace for Education teacher can attach Kyu's Classroom Add-on to native teacher-created coursework, subject to license, OAuth, installation and institutional permission. The v1.1 add-on test plan remains a future pilot reference, not M3A acceptance.
4. **M3B — Simulated Teams-like external LMS:** Instead of claiming Microsoft Graph access, create a small independent test LMS API and optional teacher demo interface with synthetic courses, assignments and submissions. Kyu consumes the API through a distinct **simulated provider adapter**. The interface and receipts must unmistakably say **Simulated LMS / demo**, never Microsoft-verified. No Microsoft login, Azure/Entra consent, or Microsoft Graph calls are implied. Official Microsoft Graph remains deferred until authorized.
5. **Protect existing team ownership:** Mae's frozen visual design and November 7 frontend refinements remain authoritative. Leah owns M2 Personal Tasks CRUD and persistence; M3A must not implement or rewrite that module. The M1 Supabase/Auth branch is an input, not evidence M1 email-delivery acceptance has passed.
6. **Maintain provider isolation:** Separate real Google and synthetic LMS records/receipts by provider identity and source mode. Do not insert simulated states into official Google or Microsoft verification caches. Schema changes require additive, reviewed migrations and RLS checks.
7. **No architecture overreach:** Next.js modular monolith with typed provider interfaces; no large professor dashboard, parallel replacement product, n8n submit automation, or new cloud microservice solely to implement Google. A mock service for M3B is permitted specifically because testing external API transport is its purpose.

## Acceptance and reporting

- Google official submission requires a real teacher-authorized CourseWork API create, real student authorization, eligible attachment (if part of the test), real turnIn, and independently fetched StudentSubmission state TURNED_IN. Fail closed on mismatched OAuth project, wrong account, missing scopes, or unsupported coursework.
- A simulated LMS submission may be **verified in the mock service**, but is never a Microsoft or Google verified submission. The demo must show the synthetic provider name/source.
- No permission, user account, API success, token, plan eligibility, or external access is presumed merely because the architecture is documented.
- M1 actual confirmation/recovery-email delivery and PKCE default-template acceptance remain open. M2 work stays with Leah.
- The presentation must clearly identify **Live Google Classroom API**, **Simulated external LMS**, **UI demo**, or **Blocked/Not tested** per demonstrated operation.

## Source authority

- [Google Classroom: Create coursework](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/create)
- [Google Classroom: Modify attachments](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments)
- [Google Classroom: Turn in](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn)
- [Google Classroom: Manage coursework](https://developers.google.com/workspace/classroom/guides/manage-coursework)
- [Google Classroom: Create a class](https://support.google.com/edu/classroom/answer/6020273)
- [Google Classroom: OAuth scopes](https://developers.google.com/workspace/classroom/guides/auth)

## Consequences and change control

This decision revises **the active November provider pilot and milestone schedule**, not the four-tab screen contract, visual direction, academic data ownership, or criteria for real submission. Keep v1.0/v1.1 documents for traceability. Any later claim of universal Google assignment submission, a Microsoft Graph pilot, public Marketplace deployment, or faculty-facing production functionality needs a separately approved decision.
