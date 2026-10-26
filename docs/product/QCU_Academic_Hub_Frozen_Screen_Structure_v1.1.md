# QCU Academic Hub — Frozen Screen Structure & UX Flow Contract v1.1

**Status:** APPROVED MVP SCOPE REVISION / FROZEN UX CONTRACT  
**Approved scope direction:** October 26, 2026  
**Target demonstration:** November 26, 2026  
**Supersedes for active implementation:** [v1.0](./QCU_Academic_Hub_Frozen_Screen_Structure_v1.0.md). v1.0 remains preserved as the historical read-only contract.  
**Companion documents:** [Implementation Plan v1.1](./QCU_Academic_Hub_Implementation_Plan_v1.1.md); [Submission UX Design Addendum v1.1](../design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md); [Frozen Visual Baseline v1.0](../design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md).

> **Product contract:** A student-first, centralized academic workspace for QCU that reads authorized assignments, deadlines, announcements, resources and official submission states from **Google Classroom and Microsoft Teams for Education**. Students manage personal work inside QCU Hub and can **submit eligible assignments directly from QCU Hub** using official provider APIs. Professors continue creating, managing and grading coursework in their original LMS. No universal cross-platform Submit promise.

## 0. The v1.1 scope decision

1. **Provider scope:** Google Classroom and Microsoft Teams are the two November **target connectors**. Canvas is **deferred**, absent from primary setup and showcase data. No deployed integration is claimed until tested.
2. **Google Classroom:** prefer **Classroom add-on attached by the professor to existing coursework**, with the add-on project associated with that assignment. Build and test with Marketplace **Draft/testers** where licensing, Google OAuth and school policy permit. **No professor publishing dashboard**; the teacher continues operating in Classroom.
3. **Teams:** prefer Microsoft Graph Education **delegated, student-initiated** submit flow against class assignments. Tenant **administrator consent for `EduAssignments.ReadWrite` is a hard gate**, including for read operations that require admin-approved Education scopes. The student's `.edu` login alone does not grant this permission.
4. **Fallback:** if a provider, assignment, account, role, type or permissions do not support in-hub submission, show **Open in Google Classroom/Teams** and synchronize status when authorized. Never render an enabled native Submit that cannot work.
5. **No fake integration:** Draft/test-domain submission is an **integration pilot**, not institution-wide QCU authorization, production rollout or marketplace publication. Explicitly label synthetic local demonstrations.
6. **Files and system of record:** Original Google Drive/Classroom or Microsoft Teams/SharePoint retains official submissions and file copies. QCU Hub stores normalized academic records, personal progress, account mappings, attempt audit metadata and verified provider status. It does **not** permanently retain submitted PDF/DOCX by default.
7. **AI restrictions:** Academic assistant is contextual and read/source-grounded only; **cannot submit, upload, confirm, undo or grade** autonomously.

### Release gates versus approved architecture

**Approved to build:** both provider adapters, Classroom Draft add-on module, Graph consent request, upload/submit/verify UI, manual/CSV fallback and four-screen student core.

**Only label a live feature as working if:** a test user has authenticated, a real provider assignment is eligible, the provider has accepted the operation, and an independent read-back confirms official submission status. Without those conditions, use **Not available / Open in LMS / Demo** truthfully.

**Google blocker:** eligible add-on teacher accounts, a valid add-on association on the coursework, permitted installation, authorized student OAuth. Google Workspace Marketplace public approval is not required for a properly configured Draft tester development run, but draft status does not waive Workspace or OAuth restrictions.

**Teams blocker:** school tenant admin approval for the required Graph delegated scopes and appropriate test Class assignments.

## 1. Frozen information architecture

Exactly **four top-level destinations**; submission is an **action in detail**, not a fifth tab.

| ID | Destination | Core purpose |
|---|---|---|
| S03 | Home | Next Up, This Week, Latest Updates |
| S04 | My Work | All items, personal state, filters, list/calendar toggle |
| S06 | Courses | Course directory |
| S08 | Updates | Announcements and relevant academic changes |

Supporting screens/utilities retained: **S01 Sign In; S02 Connect Sources; S05 Academic Item Detail; S07 Course Workspace; S09 AI Assistant; S10 Settings & Connections; U01 Search; U02 Add/Edit Personal Task.**

Desktop retains quiet left sidebar; mobile exactly four bottom tabs. AI opens contextually (drawer on ample desktop, full-screen mobile). Settings are in account/utility access. Preserve back/scroll/filter/selection context. No instructor gradebook, faculty workspace, messaging, chatbot-on-home, extra tabs, native grading, or LMS replacement.

## 2. Shared academic and submission vocabulary

- **Academic item:** assignment, activity, announcement, resource, or personal/manual task.
- **Personal task progress:** `To do` / `In progress` / `Done` (QCU-managed only).
- **Official submission:** `Not submitted` / `Submitted` / `Returned` / `Unknown` (only with authoritative provider response). Never infer from personal Done.
- **Transfer attempt:** `selected` / `validating` / `uploading` / `attaching` / `submitting` / `verification_pending` / `verified_submitted` / `failed` / `unsupported`. This is an operation state, **not** official submission state.
- **Submission capability:** `available`, `unsupported`, `needs_connection`, `needs_admin_consent`, `needs_addon_attachment`, `wrong_account`, `not_assigned`, `closed`, `unsupported_type`, `unknown`.
- **Source:** Google Classroom, Microsoft Teams, Personal task, Imported file. No Canvas in November target data or active connection picker.
- **Data freshness:** exact `Last synced` timestamp, stale/reconnect marker, or `Not synced`, never imaginary Live.
- **Labels:** `Submit to Google Classroom` or `Submit to Microsoft Teams` ONLY when enabled; otherwise `Open in Google Classroom` / `Open in Microsoft Teams`; `View submission status`; `Mark done` only for personal state.

## 3. Screen-by-screen v1.1 contracts

### S01 Sign In
Secure identity entry; return to intended screen when safe. Supabase application sign-in is separate from linking Google/Microsoft provider accounts. Never imply school SSO unless integrated.

### S02 Connect Sources / Setup
Two actionable providers: **Google Classroom** and **Microsoft Teams for Education**. Describe OAuth scopes and permissions honestly; show `Connected`, `Read-only`, `Submission enabled (eligible items)`, `Requires organization approval`, `Not connected`, or `Connection error` according to verified capability, never a blanket provider-wide `Can submit` badge. Allow Skip/manual entry.

### S03 Home
Compact global utilities + restrained greeting; prominent **Next Up** item list; compact **This Week** date/deadline overview (not duplicated full tasks); **Latest Updates** quiet feed. Submission status metadata may appear in task rows but upload controls **do not belong on Home**. Task → S05; week → S04 calendar; update → S05 appropriate variant; course → S07.

### S04 My Work
Task list/calendar with source, due date and personal progress. Official submission status displayed as an independent field when known, never collapsed into `Done`. Filter and highlight eligible and pending work. Item → S05.

### S05 Academic Item Detail — main change
Must show: title, source/course, instructions, due date, source URL where available, personal progress, separately identified official submission state and last verified time when known.

**Eligible provider assignment**:
1. Capability checked on server for this user + provider + item + assignment/submission type + current permissions.
2. Student selects a permitted file; validate type, size, ownership, scope and assignment state; communicate limits from actual provider.
3. Show file list and *explicit* `Submit to [provider]` action and irreversible-action confirmation.
4. Show transfer and verification progress; prevent duplicate clicks; permit safe resume/polling on unknown outcome.
5. Only after provider read-back confirms a submitted state show **Officially submitted**, provider timestamp, safe receipt/reference and Open in LMS.
6. If upload succeeded but final submit failed, clearly distinguish **Attached, not submitted** from **Submitted** and offer safe recovery.

**Ineligible / unapproved**: no enabled native Submit; show informative reason and **Open in [provider]**, retaining instructions and personal management.

**Manual tasks / non-assignment items**: no external Submit; allow local progress only.

**Unsupported classes**: restricted/returned/closed, wrong student, disconnected, unsupported file type, missing add-on association, consent denied; all get actionable, truthful states.

**Safety:** official actions require authenticated user intent; no AI-triggered submission, no silent retake/resubmit, no automatic grade changes.

### U02 Add/Edit Personal Task
Same local-only overlay/sheet; edits propagate through all surfaces. Local file upload as a pseudo LMS submission is **not** part of this utility.

### S06 Courses / S07 Course Workspace
Two-provider academic data plus personal/imported data; normalized course identities. The same item leads to S05; provider badge does not imply integration health.

### S08 Updates
Announcements, relevant activity, and optionally official submitted/returned events **only when provider verified**. Dedupe and propagate read state. A timeout alone never becomes a success notification.

### S09 AI Assistant
On-demand; source-grounded answers over records the student can access. The assistant can link to S05 and describe status but may not run provider write/submit operations.

### S10 Settings & Connections
Two provider accounts with scope-grant detail, per-provider last sync, refresh/reconnect, admin approval status, available submission capability conditions, disconnect/revoke, and deletion guidance. No Canvas active setup.

### U01 Global Search
Search eligible user academic records; results open S05 or S07; preserve provenance and verified status. Search is not a submission command.

## 4. Essential journeys and state propagation

`S01 → S02 → S03 → S05 → [provider capability check] → upload/attach → explicit Submit → verification → S05 confirmed status → S03/S04/S07/S08 refreshed`.

**Classroom pathway**: professor creates assignment in **Classroom**; attaches **QCU Hub Draft add-on** on supported coursework; student separately authorizes Google OAuth; QCU backend uploads Drive file using student's allowed scope, calls `studentSubmissions.modifyAttachments`, then `turnIn`, then reads back current `StudentSubmission` state. Only project-associated coursework/add-on attachments qualify. No automatic ability to turn in an arbitrary professor-posted assignment.

**Teams pathway**: professor creates Teams Class assignment; school administrator grants the requisite delegated Graph permission; QCU backend obtains the student's submission, prepares/upload file to the appropriate SharePoint submission resource folder, attaches resource, calls Graph `submit`, and reads back `submitted` state. No blanket MS Teams access just from an .edu account.

**Fallback journey**: S05 `Open in LMS` → provider's authentic submission UI → refresh/read official status if consent permits; otherwise `Unknown` and invite manual check.

**Cross-screen invariants**:
- Canonical course/item/provider IDs, due dates, source freshness, submission states.
- Official LMS Submitted ≠ QCU personal Done.
- Last verified provider data can be stale; show freshness.
- A file appearing in Drive/SharePoint ≠ officially submitted.
- Idempotency/operation locks across retries; never blindly repeat an uncertain `submit`.
- Distinguish Draft add-on test users, developer-domain sandbox, and actual QCU users.
- Handle disconnected, stale, unauthorized, partial upload, partial attachment, queue/pending and errors accurately.

## 5. Responsive and visual requirements

Frozen aesthetic authority remains [Linear-first Quiet Academic baseline v1.0](../design/QCU_Academic_Hub_Frozen_Visual_Reference_Baseline_v1.0.md). This change adds no dashboard modules or top-level destinations. S05 gains an understated submission section, compact attachment row, focused confirmation, transfer progress and verified receipt. Mobile file selection and confirmation must be accessible; minimum touch target and contrast standards apply. Visual detail in [Submission Design Addendum v1.1](../design/QCU_Academic_Hub_Submission_Design_Addendum_v1.1.md).

## 6. Acceptance cases (must test with real provider for live claims)

| Case | Expected result |
|---|---|
| Google Classroom associated add-on + permitted student + ASSIGNMENT | Attach eligible Drive file; `turnIn`; read `TURNED_IN`; show verified receipt |
| Google coursework without developer association | Native Submit disabled; Open in Classroom |
| Teams with delegated, admin-consented Graph + valid class | Resource folder/upload/attach/`submit`; read `submitted` |
| Teams without admin consent | No fake connected success; request approval and Open in Teams |
| Upload succeeds; submission fails | No official success; recover without duplicate upload |
| Provider response ambiguous/timeout | Verify provider first; never falsely assert success or blindly retry |
| Personal task marked Done | QCU local progress changes; provider status unchanged |
| Provider reports Returned | UI shows Returned, even if personal task Done |
| Academic item reached from Search/AI/Home/Courses | Identical ID, due date, provider and status; back restores context |
| No provider access, test data only | Manual tasks/core app work; demos clearly labeled |
| Mobile and desktop | Identical semantics, correct 4 destinations, responsive accessible controls |

## 7. Exclusions and change control

**Still excluded:** Canvas in this November target; general teacher assignment creation dashboards; universal submission to all Classroom coursework; automatic grading; official instructor editing; LMS replacement; unauthorized access; browser scraping for submission; n8n on critical submit path; file retention as duplicate authoritative store; AI-initiated submission.

**Decisions requiring new review:** public Google Marketplace publication, school-wide rollout, additional OAuth scopes, Canvas integration, teacher workspace/gradebook, local-only teacher receipt workflow, permanent document storage, AI write actions, or changing the four primary destinations.

**Version rule:** v1.1 is the active UX freeze. v1.0 is retained in Git history and file storage as the previous scope. Features labelled conditional stay conditional until an actual end-to-end verified provider test passes.
