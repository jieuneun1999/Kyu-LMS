# Google Classroom resource contract for Kyu

November 28, 2026. This is the connector contract for Mae’s UI. The Classroom screenshots document creation and publishing workflows. In Kyu, a Classwork item appears according to its provider resource type.

| Google Classroom | Provider resource and identity | Kyu surface |
| --- | --- | --- |
| Class | `courses`, provider course ID | Courses, with the verified provider name and section. Teacher membership and owner ID are separate metadata. Recording permissions still come from the existing grant. |
| Assignment or quiz assignment | `courseWork`, course ID + work ID | Assigned work. A Forms attachment alone does not establish that Google considers it a quiz. |
| Short-answer or multiple-choice question | `courseWork`, course ID + work ID, with its actual work type | Assigned activity with provider submission readback. |
| Material | `courseWorkMaterials`, course ID + material ID | Course Materials. Published PDFs can enter the knowledge pipeline when the user has access. |
| Announcement | `announcements`, course ID + announcement ID | Home updates and course announcements. Preserve the original announcement text, with a derived short display summary when needed. |
| Topic | `topics`, course ID + topic ID | Grouping for associated coursework and materials. |
| Reuse post | Resulting provider resource and new provider ID | Same destination as the resulting resource type. |

Preserve the current account entitlement, state, topic, timestamps, due date where applicable, attachments, and deep link. Use explicit provider resource families in new persistence keys. Keep existing coursework IDs stable. Exclude drafts and deleted resources from the active workspace. Reconcile missing resources only after a complete, authorized read of their family. Keep the previous copy visible as stale during a partial fetch.

## Submission and layout handoff

- `googleSubmissionState` is the raw observed state. `providerCompletion` classifies it as `todo`, `done`, or `unknown`. `submittedAt` is the actual turn-in transition when Google supplies valid history. `lastVerifiedAt` is the time Kyu verified the state.
- `TURNED_IN` is done. `RETURNED` needs evidence of a turn-in after the last reclaim to count as done. `RECLAIMED_BY_STUDENT`, `CREATED`, and `NEW` are to do. An unknown state stays unverified. An unavailable submitted date should read as unavailable.
- `personalProgress` and `completedAt` are personal checklist fields. The intended Google Coursework mutation restriction requires both API and database enforcement. Legacy rejection and submission semantics for CourseBridge remain scoped separately.
- For native work Kyu cannot submit, open the assignment in Classroom, then use provider readback. Google limits direct edits to the project associated with the coursework. Keep `Next up` for deadlines and scheduled lectures. Show announcements as updates.
- Use the section as a section label and use a verified course-code mapping when one exists. Keep the enrollment code private. Existing persistence still derives `code` from `section`, which the resource reconciliation slice must address without disturbing other providers.

The local change provides owner membership metadata and submission evidence. The resource-family persistence, code-display change, Date submitted rendering, and personal-progress mutation guard remain open.

[Google Coursework model](https://developers.google.com/workspace/classroom/guides/manage-coursework) · [Submission history](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.courseWork.studentSubmissions) · [Topic access](https://developers.google.com/workspace/classroom/reference/rest/v1/courses.topics/list)
