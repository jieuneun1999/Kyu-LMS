# Google Classroom — Draft Add-on Test & Submission Pilot v1.1

**Status:** APPROVED PILOT PLAN, not a working integration or publication claim  
**Related:** [Master Plan v1.1](../product/QCU_Academic_Hub_Implementation_Plan_v1.1.md), [UX v1.1](../product/QCU_Academic_Hub_Frozen_Screen_Structure_v1.1.md)

## Goal

Demonstrate **one real student submission to teacher-authored Google Classroom coursework** from QCU Academic Hub using a **QCU Hub add-on attachment** associated with the same Google developer project. Professors create/grade work inside Google Classroom. No separate QCU teacher dashboard and no Google Workspace Marketplace public listing for the November pilot.

## Explicit prerequisites (no silent assumptions)

- One eligible Google Workspace for Education **Teaching & Learning or Plus** teacher test identity, one authorized test student, suitable teacher-managed test class. Personal Gmail alone is not an eligible embedded add-on teacher test setup.
- Teacher/test domain permits Draft tester install (or private developer-domain install, governed by applicable configuration).
- Google Cloud project with Classroom API, Drive API and Workspace Marketplace SDK configuration; HTTPS add-on endpoints; correct OAuth consent screen, scopes, app identity and registered test users.
- A **professor attaches the QCU Hub add-on** to an ordinary Classroom `ASSIGNMENT`; store `courseId`, `courseWorkId`, `attachmentId`, developer project/environment.
- School IT policy may disallow installation even if an eligible teacher license exists.
- **Draft testing means no public Marketplace listing review**, but does **not** waive license, authorization, publisher configuration or institutional install restrictions. Do not imply that draft accounts have universal rights.
- Optional separately approved Google developer demo-domain path may be requested in parallel, but has provisioning uncertainty and is **not** a prerequisite to coding.

## Developer setup order

1. Scaffold minimal add-on teacher/discovery/student views under `/classroom-addon/*` with strict iframe/session security.
2. Register developer project and OAuth client; set permitted local/proxy/Vercel preview HTTPS redirect URIs; keep tokens on server.
3. Configure add-on listing for intended testing audience and **save as Draft**, add test users; do not publish for general use.
4. Develop with mock Classroom context and mocked course/assignment/status API responses; unit-test all capability branches before touching real accounts.
5. In eligible test class: teacher associates add-on attachment to a specific assignment and verifies it's visible.
6. Student signs in to Hub, authorizes minimal Google OAuth scopes, confirms correct account/student/assignment.
7. Student selects file; upload via permitted Google Drive workflow. Server modifies student's assignment attachment using `studentSubmissions.modifyAttachments` (assignment type must be `ASSIGNMENT`).
8. On explicit user confirmation, call `studentSubmissions.turnIn`.
9. Independently read back `studentSubmissions.get`; require `TURNED_IN`. Store minimal audit metadata in Supabase; do not permanently duplicate file.
10. Negative case: professor's assignment has **no** our add-on association → `Open in Google Classroom`, **never** fake native submit.

## Smallest acceptance demonstration

Teacher-created Classroom assignment, add-on association, authorized student account, file attached, actual API turn-in, official `TURNED_IN` readback and matching QCU Hub status. Record evidence with anonymized IDs and no private student file contents.

## Testing before eligible accounts exist

Mock connector API and OAuth outcomes; screenshot/record clearly as **simulated, not end-to-end verified**. You can build Next.js iframe UI, capability checks, state machine, normalized storage, retry logic and integration contract tests locally. Real google embed and submission cannot be proven on mock accounts.

## Stop conditions

Unsupported work type, wrong student, no association, revoked Google consent, license unavailable, school blocks draft installs, teacher refuses pilot, Drive file scope unresolved, HTTP timeout whose outcome is unknown. Preserve working app without native submit; default to source deep-link.

## Source docs

- https://developers.google.com/workspace/classroom/add-ons/get-started/developer-journey
- https://developers.google.com/workspace/classroom/add-ons/get-started/add-on-listing
- https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments
- https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn
