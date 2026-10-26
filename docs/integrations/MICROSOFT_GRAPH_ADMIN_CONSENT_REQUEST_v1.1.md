# Microsoft Teams for Education — Graph Access & Admin Consent Request v1.1

**Status:** REQUEST TEMPLATE / PERMISSION DEPENDENCY NOT YET GRANTED  
**Audience:** QCU Microsoft 365 / Entra tenant administrator, faculty test sponsor and student developers  
**Project:** QCU Academic Hub — student-focused academic organizer and provider-native assignment submission pilot  
**Linked:** [Master Plan v1.1](../product/QCU_Academic_Hub_Implementation_Plan_v1.1.md)

## 1. What our app requests

We request permission to register a controlled third-party **Microsoft Entra ID** application and run a **student-delegated Microsoft Graph Education pilot** for permitted Teams Class assignments.

Use case: A QCU student links their school account to QCU Academic Hub, reads their own Education Class assignment, attaches a submitted document to its provider-owned SharePoint submission resource folder and confirms **official submission** through Graph. Teachers continue posting and grading in Teams. The student explicitly authorizes submission in the Hub.

No general inbox/chat access, no faculty grading access, no reading every student's submissions, no application-wide background permissions and no storage of permanent duplicate files in our system.

## 2. Required Microsoft consent

**Essential delegated Microsoft Graph scope for final submission:** `EduAssignments.ReadWrite` — **tenant administrator consent required**. Microsoft lists the least privileged permission for `educationSubmission: submit` as delegated `EduAssignments.ReadWrite`. Student school email/.edu login alone cannot grant it.

Additional scopes **must be itemized after upload API review**, potentially including least-privilege file/SharePoint access according to Graph resource upload steps, and essential sign-in scopes such as `openid`, `profile`, `offline_access`. Do **not** request broad `EduAssignments.ReadWrite.All` or `Files.ReadWrite.All` automatically. Administrator reviews exact scope list before approval.

Ask administrator to confirm: tenant ID, supported account audience, who can create app registration, redirect URIs, delegated permissions, user assignment policy, verified test users, admin consent workflow, permission grant duration and revocation mechanism.

## 3. Pilot test requirements

- A **Teams for Education Class** with student-assigned `educationAssignment` (not regular Teams channel message).
- One consenting teacher/test sponsor and an assigned test student.
- Appropriate resource folder/write behavior and SharePoint/OneDrive access allowed by tenant policy.
- HTTPS QCU Hub preview environment with privacy/security policy, authenticated OAuth redirect and server-only secret storage.
- Data minimization, RLS in Supabase, secrets not stored in browser, test file with no real personal information.
- A test result from official Graph: student submission changes from `working` to `submitted`, confirmed by an independent subsequent read.

## 4. Request package (fill before submission to IT)

| Field | To provide |
|---|---|
| Application name | QCU Academic Hub (student prototype) |
| Entra Application (client) ID | **Pending registration** |
| Tenant ID / authority | **Pending QCU IT confirmation** |
| Redirect URI(s) | **Pending actual HTTPS preview URL** |
| Requester | Student development group / faculty sponsor (names supplied privately) |
| Requested Education delegated permission | `EduAssignments.ReadWrite` |
| Additional precise file scopes | **Pending review of actual upload endpoint requirements** |
| Test class and participants | **To be approved by professor/IT** |
| Data stored in QCU Supabase | Normalized assignment records, student progress, provider references, submission state/timestamps |
| File handling | Provider SharePoint folder; minimal ephemeral transfer; no permanent duplicate by default |
| End of pilot | Revoke consent/tokens; erase test data on agreed timetable |

## 5. Example message to IT (review and customize)

Subject: Request for Microsoft Graph Education API delegated-consent pilot — QCU Academic Hub

Our student project QCU Academic Hub is developing an academic organizer where students can view their own Teams Class assignments and submit eligible files from a centralized interface, while teachers continue using Microsoft Teams for Education.

We are requesting a **limited pilot** of a Microsoft Entra app using the Microsoft Graph Education delegated `EduAssignments.ReadWrite` permission, which requires tenant administrator approval. We will provide the application ID, redirect URI, exact scope list and privacy/security details for review. We are not requesting app-only tenant-wide assignment access, instructor grade editing, or permanent duplication of submitted files.

Could the IT team advise whether we may register this application and grant limited consent to a designated test group and Class assignment under a faculty sponsor? We will verify the official Graph submitted state, log only minimal metadata, and allow revocation after the pilot.

## 6. Denial / unavailable contingency

If the tenant administrator does not grant permission, QCU Hub must NOT claim read/write Graph access or direct Teams submission. Provide a deep link to the original Teams assignment, support manual/CSV workflows, and mark any integration prototype `Demo (synthetic)`. Do not attempt scraping/credential collection or bypass controls.

## 7. Official references

- Microsoft Graph permissions: https://learn.microsoft.com/en-us/graph/permissions-reference
- Microsoft submit API: https://learn.microsoft.com/en-us/graph/api/educationsubmission-submit?view=graph-rest-1.0
- Resource upload: https://learn.microsoft.com/en-us/graph/education-upload-resource-overview
- Setup submission folder: https://learn.microsoft.com/en-us/graph/api/educationsubmission-setupresourcesfolder?view=graph-rest-1.0
