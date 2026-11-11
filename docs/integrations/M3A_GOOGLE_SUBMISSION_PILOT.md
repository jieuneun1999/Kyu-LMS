# Run the private Classroom submission pilot

Use the existing Kyu development project and the private synthetic teacher/student class. The G2 read authorization and existing assignments work with the submission pilot disabled. Keep the activation and account values in ignored local configuration.

## Review the exact external changes

The owner must approve each protected effect before execution.

| Effect | Exact development scope |
| --- | --- |
| Hosted SQL | Apply `20261111120000_m3a_google_submission_pilot.sql` once to Kyu development project `cfabhdbbbwutzgjuplps`, with one ledger entry in the same transaction. Confirm the five previous migration versions and the absence of the new column, table and RPC before applying. |
| Google Cloud and consent | In the existing Kyu OAuth developer project, enable the Drive API if required. Add the teacher loopback redirect `http://127.0.0.1:3445/callback` to the existing development OAuth client. Declare the exact additional scopes below for the existing private test audience. |
| Teacher grant and publication | Use the authorized teacher's account for a transient grant and publish one synthetic assignment in the authorized class using the guarded operator command. |
| Student upload and turn-in | Use the authorized student and one synthetic DOCX in the new assignment. Student confirmation explicitly authorizes Google's turn-in and the transfer of attached Drive file ownership to the teacher. |

The student opt-in uses existing `openid` and `classroom.courses.readonly` plus `https://www.googleapis.com/auth/classroom.coursework.me` and `https://www.googleapis.com/auth/drive.file`. Kyu verifies the returned scope list and Google subject before replacing the grant. A canceled or partial upgrade does not save a replacement grant.

The teacher process uses `openid email`, `classroom.courses.readonly` and `https://www.googleapis.com/auth/classroom.coursework.students`. The email claim must be verified, match the authorized teacher, and the Classroom courses response filtered by `teacherId=me` must contain the exact active class. The process holds its token in memory for the single loopback exchange. It does not use the student's session or token store.

## Prepare the approved pilot

1. Recheck the migration hash and read-only hosted preflight. Apply only the approved wrapper and verify the new ledger entry, column, RLS, RPC permissions and retained records.
2. Configure the existing app's ignored environment. Set `GOOGLE_SUBMISSION_PILOT_ENABLED=true`, `GOOGLE_SUBMISSION_PILOT_OWNER` to the approved student Kyu UUID, `GOOGLE_SUBMISSION_PILOT_SUB` to the matching Google subject and `GOOGLE_SUBMISSION_PILOT_COURSE` to the exact Classroom numeric course ID. Keep these values private. Restart only the owned app instance when needed to load its environment.
3. Set the expected teacher email in `GOOGLE_TEACHER_PILOT_EMAIL` and a stable unique synthetic run marker in `GOOGLE_TEACHER_PILOT_RUN`. Use the existing development Classroom client settings. Start the operator with the following command. The command with no `--publish` checks the authorized identity and class. Add `--publish` only for the separately approved single write. A local intent file prevents reissuing an ambiguous create request. Re-run with the same marker to recover an independently visible published assignment.

```powershell
node --env-file=.env.local --experimental-strip-types --import ./tests/helpers/register-paths.mjs scripts/google-teacher-pilot.mjs
```

4. Open only the local one-use operator URL in the authorized teacher browser. For the publication run, require the operator's separate Google GET to confirm the coursework ID, `PUBLISHED`, `ASSIGNMENT` and developer association. Use the private receipt to compare against the student's Classroom view and Kyu sync.

## Verify student submission

1. In the student's Kyu account, sync the pilot class and compare the original teacher-created assignment with the project-associated one. Only the latter should offer opt-in to the additional permissions. Return to that assignment after consent.
2. Upload the synthetic `Kyu normalization lab sample.docx`. Kyu accepts one DOCX or PDF up to 2 MiB per pilot assignment. Upload confirmation requires matching Drive identity, ownership, size and SHA-256. When checksum metadata is absent, Kyu reads and hashes the bounded Drive content. The file stays in the student's Drive until Google changes its ownership as part of turn-in.
3. Choose **Attach to Classroom** and verify the actual Drive ID on the student's Classroom submission. Then choose **Turn in**, review the file and ownership notice, and explicitly confirm. Require an independent Classroom GET with the same submission/owner IDs and `TURNED_IN`. Verify the Kyu status, the teacher or student Classroom view, and the owner-bound database receipt.
4. Check desktop and mobile light/dark, keyboard flow and personal progress through GPT-6.1 Terra Medium direct Computer Use. Check the original assignment fallback and both accounts' ownership independently.

If Drive upload is interrupted, retry the same file to recover the preallocated ID. After an uncertain Classroom write, use **Check status**. Kyu will not repeat an uncertain POST without a definitive denial. If Google cannot confirm the change, finish or reconcile in the original Classroom assignment. Returned coursework and work past its due time use the Classroom fallback in this pilot. The receipt's submitted timestamp is the first Kyu observation of the current `TURNED_IN` state. Teacher edit, return, and reclaim actions remain in Classroom.

[Coursework creation](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork/create) · [Attachment](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/modifyAttachments) · [Turn-in](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions/turnIn) · [Drive upload and retry](https://developers.google.com/workspace/drive/api/guides/manage-uploads)
