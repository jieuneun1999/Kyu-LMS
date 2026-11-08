# M3A — Personal Google Account Classroom API Pilot v1.2

**Status:** Approved **test plan**, not an achieved integration.
**Target:** Real Google Classroom API proof of concept in Kyu using an authorized personal Google teacher account and personal Google student account.
**Authority:** [Master Plan v1.2](../product/Kyu_Master_Implementation_Plan_v1.2.md); [ADR-002](../decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md).

## Why this path

Ordinary Google accounts can create a Classroom class, but **Classroom Add-ons are a different product path** from the core Classroom REST API. Our November developer-created coursework pilot does not use the add-on. Under Google's documented project-association rule, an authorized teacher creates the **assignment through the same Google Cloud project** that the student then uses for allowed submission operations.

A professor-created assignment made manually in the normal Classroom UI is usually **readable, not automatically writable** through this project. Do not assert universal submission. The future institutionally eligible teacher-attached add-on remains documented separately in the v1.1 add-on plan.

## Ownership and prerequisites

- Technical lead owns this pilot. Do not modify Leah's Personal Tasks CRUD, services, schema extensions, or Zustand persistence. Preserve Mae's exact design.
- Read M1_BACKEND, M1_EXECPLAN, the Nov 8 M1 checkpoint, ADR-002, active v1.2 master, and frozen UX/visual docs.
- Supabase Auth remains the sole Kyu sign-in. Separate Google connection uses one teacher and one student **Google OAuth** identity; an email mismatch is valid when the linked provider user ID matches the authorized user.
- Use a Kyu-owned Google Cloud project with enabled Classroom API, web OAuth client and exact development callback. Configure Google Auth Platform OAuth consent, eligible external testing and explicit **test-user allowlist**. Google may impose testing, unverified-app and refresh-token limits. Check current documentation.
- Request least privilege, independently per role. Teacher coursework creation uses the documented **classroom.coursework.students** scope; student read may use **classroom.courses.readonly** and **classroom.coursework.me.readonly**; student turn-in uses **classroom.coursework.me**; add Drive file scopes only when the actual attachment flow requires them. Confirm effective scopes against the selected endpoints.
- Never expose OAuth client secrets, refresh tokens, auth codes, state secrets, or service-role keys to a browser, logs or GitHub. Use secure server-only credential storage separate from publicly readable connected-account metadata.

## Execution gates

### G0 — Environment and OAuth

Configure APIs, exact redirect URI, consent screen and testing users. Verify callback and authenticated Kyu user-binding. Teacher and student should be able to authorize their respective Google accounts without creating new Supabase users. State, CSRF, token expiry, refresh and disconnect paths require safe handling. No Google password sharing.

### G1 — Test classroom and roles

Create a real test class using the authorized teacher personal account. Enroll the student's personal account. Confirm teacher/student roles, course ID and the classes accessible to each user.

### G2 — Read-only Classroom sync

With the student authorization, call actual courses.list, courses.courseWork.list/get and optionally StudentSubmission list/get where authorized. Inspect pagination, published visibility, normalized due dates, authoritative links, provider IDs and account ownership. Display in existing student UI **without changing Mae's styling or touching personal tasks**. Store sync provenance and freshness; never mark unsynced demo records as live.

### G3 — Teacher-generated real assignment

Using a tightly bounded developer-only teacher OAuth action/script, invoke courses.courseWork.create with a minimal PUBLISHED ASSIGNMENT in the test class. This is the specific test-only teacher function; do **not** build a faculty application/dashboard. Verify CourseWork.associatedWithDeveloper is true for Kyu's OAuth project and the assignment appears in Google Classroom for the test student. Record exact IDs in restricted test evidence.

### G4 — Student capability

Retrieve the student's own StudentSubmission, check class membership, account, assigned status, assignment type, permitted status, authorization scope and developer association. Gate the S05 Submit control accordingly. Non-associated teacher-created assignments must show Open in Classroom fallback. For ambiguous status, fail closed.

### G5 — Student file attachment

Only if the actual API/scopes permit: upload or create one harmless test file using a consented Drive workflow, then call studentSubmissions.modifyAttachments as the student. Ensure the file is visible to the intended Classroom submission and verify attachment read-back. Validate safe MIME/size rules and errors. Do not stage real academic submissions or duplicate permanent files in Supabase.

### G6 — Explicit turn-in and provider verification

After explicit user confirmation, call studentSubmissions.turnIn as the student. Independently GET the student's submission and require official **TURNED_IN**. Verify through the actual Classroom UI if possible. Persist only the relevant official provider submission ID, state and verification timestamp. The UI must not show an official receipt based solely on a 2xx response, an attachment, a timer, or local record.

## API success boundaries

- **Real Google verified** requires G6 and provider read-back.
- **Read-only real Google** requires G2 but does not imply in-hub submission.
- **API-created coursework** requires G3 and does not authorize modifying arbitrary existing teacher-created coursework.
- **Classroom add-on** was not exercised and cannot be claimed.
- **Blocked** means specific Google consent/API/account restriction observed, with exact error codes redacted of secrets.
- Cleanly revoke test connections and delete only test-owned fixtures when the owner approves cleanup.

## Negative test matrix

Wrong Google account, wrong class, unassigned student, manual Classroom UI-created work, other work type, submission already turned in, missing OAuth scopes, expired/revoked token, missing developer association, Drive file not visible, duplicate click/idempotency, API timeout before readback, refreshed dashboard, permission errors, and invalid redirect/state. A failed or unsupported case must never display Google verified success.

## Evidence and documentation

Record a gate-by-gate checklist: setup complete, live API call performed, result/status, sample IDs with sensitive fields masked, screenshots only of authorized synthetic class, date, and test-owner role. Never commit credentials, signed URLs, private file contents or actual student PII. Document any delayed account verification or OAuth approval instead of bypassing consent.

## Official sources

- https://support.google.com/edu/classroom/answer/6020273
- https://developers.google.com/workspace/classroom/guides/get-started
- https://developers.google.com/workspace/classroom/guides/auth
- https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/create
- https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments
- https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn
- https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/get
