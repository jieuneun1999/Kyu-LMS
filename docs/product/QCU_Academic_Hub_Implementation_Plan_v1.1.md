# QCU Academic Hub — Master Implementation Plan v1.1

**Status:** APPROVED TARGET ARCHITECTURE / VERSIONED MVP SCOPE  
**Decision date:** October 26, 2026 · **Presentation target:** November 26, 2026  
**Active product contract:** [Frozen Screen Structure v1.1](./QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md)  
**Historical reference:** [Implementation Plan v1.0](./QCU_Academic_Hub_Implementation_Plan_v1.0.md) — archived read-only scope, not an alternative current plan  
**Art direction:** [Frozen Visual Reference Baseline v1.0](../design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md); [Submission Design Addendum v1.1](../design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md)

> **North star:** Professors stay in **Google Classroom** and **Microsoft Teams for Education**; students centralize their academic work in **QCU Academic Hub**. Official in-hub submission is enabled **per eligible assignment**, backed by the original LMS API and a verified provider state. No universal direct-submit claim.

## 1. MVP success contract and explicit gates

### Must work independently of external approvals (November application core)

- Supabase Auth, private student workspace, row-level security and protected routes.
- Four destinations: **Home, My Work, Courses, Updates**; supporting sign-in/onboarding, item detail, course workspace, AI entry, settings, search, add/edit personal tasks.
- Durable normalized records, user-owned manual tasks, course/deadline/calendar views, import/fallback, provenance, permissions/connection/last-sync states and canonical cross-screen item identity.
- Submission UI infrastructure: per-item capability check; attachments; confirm; operation history; pending/error/retry; verified receipt presentation; Open in Original LMS fallback. Without a working provider this is **not** a live submission claim.
- Functional tests for all states and offline/unauthorized scenarios. Source-grounded read-only AI is conditional on privacy-approved providers; deterministic search must always work.

### Provider-specific integration acceptance

**Google Classroom target:** Developer project + Classroom Add-on registered and saved as **Marketplace Draft** for approved testers, with eligible teacher license and permitted installation. A cooperating professor creates an assignment **in Classroom** and attaches our QCU add-on. Student OAuth is authorized, Drive attachment is added, official `turnIn` succeeds and a subsequent official Classroom read returns `TURNED_IN`. This is a **controlled integration pilot**. Public Marketplace publication is **not** in the November gate. A Draft alone is not proof the add-on works.

**Microsoft Teams target:** Microsoft Entra app registration, school tenant admin consent for delegated `EduAssignments.ReadWrite` (plus minimal resource upload scopes as proven necessary), a teacher-created Teams Education Class assignment, student delegated OAuth, Graph/SharePoint upload+attach, Graph `submit`, and read-back confirming status `submitted`. No admin approval means **blocked**, not fake success. School `.edu` account by itself is insufficient.

**Presentation claims:** If either gate is not passed, demo that path using **clearly labeled synthetic/demo state only**, with a live Open in LMS fallback where authorized. The app core must not depend on either institution granting API consent.

**Out of November MVP:** Canvas, a professor gradebook or authoring dashboard, Google universal third-party turn-in, production-wide Google Marketplace distribution, app-only teacher receipt storage, AI writes, unofficial browser automation, n8n on the submission critical path.

### Why not Google CourseWork-created assignments?

The adopted Google path is **professor-authored Classroom coursework plus a QCU Hub add-on attachment**. Having professors create coursework via our own teacher portal is **not** the adopted Option 1 and is not required by the updated product. That different API workflow is excluded unless separately approved.

## 2. Technology decisions (carry forward v1.0)

| Layer | Decision | Notes |
|---|---|---|
| App shell | Next.js App Router + TypeScript | Single modular app for student UI and embedded add-on routes |
| UI | Tailwind CSS + shadcn/ui | Linear-first Quiet Academic system |
| Identity | Supabase Auth + provider OAuth linking | Separate Hub account from connected LMS account identities |
| Persistence | Supabase PostgreSQL with per-user RLS | Real content + metadata; server-only token-secret storage |
| Google | Classroom REST API, Drive API, Classroom Add-on | Draft/tester project; student-delegated submit |
| Microsoft | Graph Education API + SharePoint/Drive endpoints | Student-delegated submit; **Entra tenant admin consent** |
| Submission core | Typed Next.js server services + provider-specific adapters | Safe orchestration, state machine, capability check, verification |
| Hosting | Vercel + Supabase | HTTPS add-on iframe entrypoints; account for request/file limits |
| Tests | Vitest, Testing Library, provider mock/contract tests, E2E integration gates | Real read-back required to call provider live |
| AI | DeepSeek through server-side OpenRouter, **privacy-gated** | Never expose real student data before policy approval |
| Background tasks | Safe scheduled sync where justified; no required n8n | No new distributed stack for MVP |

Implement adapters in the same Next.js codebase first. A separate microservice is premature and multiplies OAuth/session/secrets/observability complexity.

### Suggested module layout

```text
src/
  app/
    (student)/{home,work,courses,updates}/
    classroom-addon/{discovery,teacher-view,student-view,student-work-review}/
    api/{auth,connections,sync,submissions}/
  server/
    auth/
    academic/
    integrations/
      google-classroom/
      microsoft-education/
    submissions/{capabilities,orchestrator,verification,upload,errors}/
    ai/
  components/{academic,submissions,connections}/
  lib/{validation,permissions,provider-types}/
supabase/{migrations,policies,seed}/
tests/{unit,integration,e2e,contracts}/
docs/{product,design,integrations,licenses}/
```

Routes are implementation sketches; actual deployed routes must preserve the v1.1 screen contract.

## 3. Provider capability interface and safety

```ts
type SubmissionCapability = {
  provider: "google_classroom" | "microsoft_teams";
  canSubmit: boolean;
  reason:
    | "available" | "not_connected" | "needs_admin_consent"
    | "needs_addon_attachment" | "wrong_account" | "not_assigned"
    | "closed" | "unsupported_type" | "unsupported" | "unknown";
  acceptedMimeTypes: string[]; // obtained from real provider/config
  maxBytes: number | null;       // null = unspecified; do not invent limit
  originalLmsUrl: string | null;
};
type SubmitResult =
  | { status: "verification_pending"; attemptId: string }
  | { status: "verified_submitted"; attemptId: string; providerSubmissionId: string; verifiedAt: string }
  | { status: "failed"; attemptId: string; safeErrorCode: string };
```

Provider adapter methods (server-only): `connect`, `syncCourses`, `syncItems`, `syncSubmissionStates`, `getCapability(user,item)`, `startOrResumeAttempt`, `uploadResource`, `attachResource`, `submit`, `getOfficialSubmission`.

**Submission state machine:** `created → validating → uploading → attached → submitting → verification_pending → verified_submitted` OR `failed`/`unsupported`. A successful upload/attachment is **not** official submission. An HTTP response without a verified read-back may remain `verification_pending`.

Security: server-authorize authenticated user on every call; ensure LMS linked account equals assigned student; validate assignment ID and provider ownership; request least privilege; MIME/content/extension/size validation; virus/security control appropriate to risk; rate limit; anti-CSRF; server-only secrets; encrypted/restricted OAuth credentials with refresh management; safe audit logs excluding file bytes and tokens; account-specific RLS; clean temp files; never let AI call submit. Do not request broad application-wide Graph privileges to bypass student permissions.

**Idempotency and failure:** use an operation idempotency key and a per-student/per-item lock, persist provider resource references across retries, check official submission state before retrying `submit`, handle session expiry and partial attachment. A timeout must not claim failure or success until reconciled.

**Uploads:** prefer direct/provider-backed upload or server streams with minimal buffering. Be aware Vercel/serverless request size/time limits; for larger files use an authorized short-lived upload/session approach. If ephemeral staging is necessary, use a private, short-TTL bucket and scheduled purge, never a permanent QCU-owned copy. Original provider remains file-of-record.

## 4. Google Classroom implementation contract — add-on path

### Permissions and legitimacy

- Professors create and grade assignments in Google Classroom; no general professor UI added to QCU Hub.
- The professor must **attach our project's Classroom add-on** to the specific supported assignment. Without a project association the app cannot use the general-purpose `modifyAttachments` or `turnIn` on arbitrary existing coursework.
- Eligible Google Workspace for Education add-on users, Marketplace installation permissions, student OAuth and scope review remain mandatory. Student write scope: `https://www.googleapis.com/auth/classroom.coursework.me`; additional read scopes only as needed; Drive file scopes must be designed around the selected upload model and consent.
- Google Marketplace **Draft testing** with specified test users is the desired development mode. The developer project needs Marketplace/OAuth configuration and app review rules still apply before **public** publishing. Don't conflate Draft deployment with public approval.
- Personal Gmail may develop code but is not equivalent to an eligible Education Plus teacher/class environment. Prefer permitted professor-managed test class or separately provisioned developer demo domain. Local mocks before any real eligible test access.
- Add-on is an **HTTPS iframe web app** with teacher/student views and any required student-work-review entry. Build alongside the student app; validate embedding headers/CSP/cookie/session/OAuth behavior without loosening security.

### Target end-to-end request flow

1. Teacher opens existing Classroom class assignment and attaches our add-on; project records `courseId`, `courseWorkId`, `attachmentId` through authorized add-on context.
2. Student connects Google account and syncs coursework; app verifies identity, assignment work type and association.
3. Student uploads allowed file; Google Drive API stores under appropriate student-authorized Drive workflow.
4. Student authorizes `studentSubmissions.modifyAttachments` using a permitted DriveFile attachment for an `ASSIGNMENT`. Other coursework types must show fallback.
5. On explicit confirmation, call `studentSubmissions.turnIn` with student token.
6. Fetch official `StudentSubmission`; show `TURNED_IN` only after confirmation, record timestamp/ID and provenance.
7. On non-associated assignments, display Open in Classroom and read status if authorized.

**Docs:** https://developers.google.com/workspace/classroom/add-ons/get-started/developer-journey ; https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments ; https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn

**Gate G1:** Real teacher-assigned test student, with eligible add-on, student file attachment and official `TURNED_IN` read-back. **No self-declared success just because add-on screen renders.**

## 5. Microsoft Teams implementation contract — Education Graph

### Required organizational action

School tenant admin must approve the app, redirect URI, security/privacy details and delegated `EduAssignments.ReadWrite` permission (**AdminConsentRequired: Yes**). App-created, student-delegated token cannot skip this. Education Class assignments, not ordinary Teams channel files/chats, are the target. Additional file/SharePoint scopes must be requested narrowly as required by resource upload endpoints.

**Operational checklist:** [Microsoft Graph Admin Consent Request v1.1](../integrations/MICROSOFT_GRAPH_ADMIN_CONSENT_REQUEST_v1.1.md).

### Target end-to-end request flow

1. Configure Entra app registration, redirect URI, supported organizational accounts, minimal delegated scopes and secure OAuth flow.
2. QCU IT administrator grants needed consent in tenant for test users; audit grant and expiry/configuration.
3. Student links school Microsoft account; fetch assigned education classes, assignments and their submissions.
4. Check student identity, eligible assignment and whether student-added resources are supported.
5. Call submission resource folder setup; receive sanctioned Graph/SharePoint location; upload file as permitted; create submission resource reference. Avoid assuming generic Teams chat upload works.
6. On explicit confirmation call `POST /education/classes/{class-id}/assignments/{assignment-id}/submissions/{submission-id}/submit`.
7. Re-read Graph submission state until `submitted`, then record verified receipt.
8. If consent denied/assignment ineligible, use Open in Teams; do not create synthetic confirmation.

**Docs:** https://learn.microsoft.com/en-us/graph/permissions-reference ; https://learn.microsoft.com/en-us/graph/education-upload-resource-overview ; https://learn.microsoft.com/en-us/graph/api/educationsubmission-submit?view=graph-rest-1.0

**Gate M1:** Authorized QCU or approved separate education test tenant + student-delegated identity + real Graph Education assignment + file resource + `submitted` read-back. A generic `.edu` identity does **not** establish this.

## 6. PostgreSQL data architecture and row-level security

Retain core v1.0 normalized tables and add submission-specific tables. This database stores real user-owned academic records, **not metadata only**.

| Table | Main fields and purpose |
|---|---|
| `profiles` | `user_id`, name, timezone, onboarding |
| `connected_accounts` | `id`, `user_id`, provider, provider-user-id, `connection_status`, scopes, refresh/secret reference, `last_sync_at`, environment type |
| `courses` | `id`, user, provider, external_course_id, name/code |
| `academic_items` | `id`, user, course, provider, external ID, type, title, instructions/description, due_at, source_url, updated_at |
| `resource_links` | Safe source materials and links |
| `personal_task_states` | User + canonical item ID, To do/In progress/Done, priority, completed_at |
| `activity_events` / `sync_runs` | State and synchronization history |
| `provider_item_capabilities` | User/item/provider/account context, effective submit permission, reason and checked_at; short lived cache |
| `classroom_addon_attachments` | Project/environment/coursework/add-on IDs and status; no sensitive content |
| `submission_attempts` | UUID, user, item, provider, linked account ID, idempotency key, stage, optional file name/type/size, error_code, timestamps |
| `submission_resources` | Attempt ID, provider Drive/SharePoint resource ID, attachment state; no file bytes |
| `provider_submissions` | User/item/provider submission ID, official state, last_verified_at, submitted_at, provider response pointer/audit |

**Constraints:** all user-owned rows scoped to auth.uid() via RLS; foreign keys enforce that an attempt's item and connection belong to same user; external provider IDs unique per provider+account+source; no PII in frontend analytics. Server-side privileged operations must enforce user ownership even if using elevated DB access.

**Status authority:** `provider_submissions` is a **cache of an official state** with verification timestamp. QCU Hub is not the official submission ledger. `personal_task_states.Done` stays independent.

**Privacy:** file bytes are never written to normal database rows or logs. Any private temporary staging has strict expiry, purge, encryption and no public URLs. Retention/deletion policy needed before real student traffic.

## 7. Milestone execution and acceptance — November 2026

| Milestone | Dates | Deliverable and non-negotiable gate |
|---|---|---|
| **M0** | Oct 24–28 | Versioned v1.1 contracts, technical spike plan, professor add-on eligibility check, request QCU Entra admin consent, mock provider contracts. Do not assume permission granted. |
| **M1** | Oct 29–Nov 4 | Auth, Supabase DB/RLS, protected shell + 4 tabs, account link placeholders/flows, safe submission state machine, synthetic contract tests. |
| **M2** | Nov 5–11 | End-to-end personal academic workflows, data import/manual fallback, S03/S04/S05/S06/S07/S08, upload/confirm/fallback UI, consistent verified-vs-personal state. |
| **M3** | Nov 12–18 | Google Draft add-on integration pilot with eligible teacher/student environment, if accessible; Graph education submit implementation with consent **if available**; AI privacy-gated. G1/M1 gates must be documented individually. |
| **M4** | Nov 19–23 | Regression, RLS, rate limits, file safety, timeout/reconciliation, cross-provider states, mobile QA, accessibility, documentation, approval status. |
| **M5** | Nov 24–26 | Present deployable student MVP. Demonstrate only provider features that passed actual end-to-end tests; show explicit pilot/demo blockers otherwise. |

**Critical path adjustment:** do a thin vertical submission feasibility slice early: eligible tester → OAuth → provider assignment → attachment → submit → read-back. Do not defer permission discovery until after pixel polishing.

**Priority if time is short:** ship data-safe student app first; maintain actual source links; prioritize **one demonstrably real official submission** on an authorized provider before adding polish to a second provider; never ship an unverified Submit control.

## 8. Test and acceptance matrix

- Authorized real Google add-on association + student Drive attachment + `TURNED_IN` read-back.
- Existing professor Classroom assignment **without** our add-on: native submit unavailable with working provider link.
- Mock/Draft-only environment appropriately labeled; no mistaken QCU-wide authorization.
- Teams `EduAssignments.ReadWrite` missing: clear blocked state, not fake `Connected/Can submit`.
- Teams authorized test tenant: submission resource upload/attach and official `submitted` read-back.
- Google OAuth expired / student mismatched / unsupported coursework type: safe denial + reconnect/redirect.
- Partial upload + retry, double submit click, concurrent devices, ambiguous response, expired token, stale cached status, lost network, oversized or invalid files.
- Failed attempt never becomes official success; eventually confirmed state propagates consistently across Home, My Work, Courses, Updates, Search.
- RLS negative tests: different student's attempts/resources not readable or writable; unprivileged UI cannot elevate provider scopes.
- User can complete manual tasks with zero provider connections.
- Contextual AI cannot submit; real student records do not go to unapproved AI provider.

## 9. Risk, budget and rollout

| Risk | Consequence | Mitigation |
|---|---|---|
| Google teacher lacks eligible add-on license/installation | Cannot perform embedded real pilot there | Local mocks; optional developer demo-domain test; native Classroom fallback; record explicitly |
| Draft testing/OAuth policy blocks real accounts | Draft screen alone does not prove submission | Controlled eligible test users and least-privilege scopes; do not promise launch |
| QCU denies Graph admin consent | Teams direct submission and some read APIs blocked | Admin request early; manual/import and Open in Teams fallback |
| School deadline too tight | Unverified integrations | Prioritize one complete vertical slice; no fake success |
| Large uploads exceed serverless limits | Failed attachments | Provider-backed resumable/session upload as supported, max-size UX and safe temp cleanup |
| Credentials/data leak | Privacy breach | Encrypted server-only OAuth secrets, RLS, minimization, audit, no logs of bytes/tokens |
| Google OpenRouter/DeepSeek privacy constraints | Cannot expose actual student records to assistant | Synthetic-only AI demo or deterministic local search until approved |
| Misleading product scope | User submits nowhere | Per-item capability + explicit confirmation and official verified receipt |

**Cost:** Keep Vercel + Supabase student tier within actual measured limits. Google/Microsoft school subscriptions are prerequisites controlled by institutions; plan no automatic entitlement based on student email. Storage costs depend on provider, not on permanent duplicated PDFs in QCU DB.

**Launch distinction:** approved **architecture and targets** ≠ tested integration ≠ Google Marketplace public listing ≠ university-approved deployment. Record each gate independently before claiming it.

## 10. Source references

- Google Classroom add-on developer journey: https://developers.google.com/workspace/classroom/add-ons/get-started/developer-journey
- Classroom turn-in: https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn
- Classroom modify attachments: https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments
- Microsoft Graph delegated permissions and admin consent: https://learn.microsoft.com/en-us/graph/permissions-reference
- Microsoft education upload resources: https://learn.microsoft.com/en-us/graph/education-upload-resource-overview
- Microsoft education submission submit: https://learn.microsoft.com/en-us/graph/api/educationsubmission-submit?view=graph-rest-1.0

## 11. Developer handoff and governance

Coding agents **must first read**: UX v1.1 → this plan → visual baseline v1.0 → submission design addendum v1.1 → integration checklists. This **replaces read-only v1.0 scope**, not the underlying engineering discipline or documented MIT reuse policy. See [Third-Party Reuse Ledger](../licenses/THIRD_PARTY_REUSE.md) and prior v1.0 MIT-candidate catalog; adoption still requires audits and license notices.

Before merging an adapter, produce passing mock/contract tests and documentation of actual authority. Before claiming real provider submission, attach test evidence of provider-confirmed state, anonymized and without student secrets.

Reopen with explicit team review for: universal Google submission claims, new professor UI, permanent QCU file storage, Canvas, AI write actions, broad Microsoft app permissions, school-wide production rollout or altering four primary tabs.
