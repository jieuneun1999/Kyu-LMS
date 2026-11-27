# Google Classroom field mapping

The independent checkout is based on `8951195`. `tests/contracts/google-read.test.mjs` and `tests/contracts/google-academic-data.test.mjs` run the real reader and workspace projection against controlled provider responses. `tests/database/google-sync.test.mjs` executes the sync migrations and reconciliation on a disposable PostgreSQL-compatible engine. Native observations are recorded in [Classroom E2E](KYU_GCLASS_NATIVE_RESOURCE_E2E.md).

| Provider resource | Backend field trace and observed contract |
| --- | --- |
| Course | Provider ID and owner ID are persisted separately from Kyu's course and instructor IDs. Name, section, description heading, description, room, state and safe URL are mapped. Join codes are outside the snapshot. Course membership and verified Teaching access have separate checks. |
| Assignment | Published `ASSIGNMENT` maps to an academic item. Title, instructions, course, topic, points, due instant, source URL and teacher attachment metadata are retained. Missing due data stays empty. |
| Quiz assignment | The API reader accepts `ASSIGNMENT` and preserves a Forms attachment. Native quiz creation and its grading options require a provider example to confirm field fidelity. |
| Question | Short-answer and multiple-choice retain question type, prompt, due date and topic. Multiple-choice options are projected from the provider payload. |
| Material | `courseWorkMaterials` maps to the additive `classroomMaterials` feed. Native post ID, title, instructions, topic, timestamps, attachments and safe provider link retain their own resource identity. |
| Announcement | The announcements endpoint and family status are independent of coursework. Published text, course, timestamp, attachments and URL project to course updates. |
| Topic and reuse | Topic IDs resolve within their course. A reused object follows the published resource type and provider identity returned on the destination course. A native reuse example is still required. |
| Submission | The student's receipt is stored separately from teacher attachments. The latest authoritative turn-in transition after any reclaim supplies the submitted timestamp. A returned or unknown state uses the provider evidence available. Due date, submitted time and last verification time remain distinct. |

The read contracts exercised pagination, duplicate rejection, failed submission reads, partial provider failures and unsafe URLs. The database tests confirmed that a failed family read preserves prior evidence. The approved UI continues to require the [Mae handoff](KYU_MAE_INTEGRATION_HANDOFF.md) for display of newly added fields.
