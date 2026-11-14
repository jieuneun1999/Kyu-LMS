# Academic fixture reset plan

## Current target and approval

The seven-subject catalogue is for a fresh disposable CourseBridge environment. No hosted deletion target is approved. The production-like Kyu project and its linked students, Google provider grants and verified receipts are retained. The second CourseBridge project has yet to be provisioned.

Before requesting hosted cleanup, identify the project reference and obtain an owner-supplied list of opted-in QA identities. Generate an ignored, dated exact-ID manifest and review its SHA-256, record counts, backup location and expected retained counts with the owner. Names, titles and demo terminology alone are insufficient to classify a record. No deletion follows from this document.

## Inventory and dependencies

| Source | Record groups to reconcile | Candidate eligibility |
| --- | --- | --- |
| CourseBridge legacy local provider | `cb_classes`, `cb_enrollments`, `cb_assignments`, `cb_materials`, `cb_material_versions`, `cb_announcements`, `cb_activity`, `cb_submissions`, `cb_submission_files`, `cb_idempotency` | Inspect the legacy NET101, IM201 and PM101 slugs and E2E-created classes. Identify their owner and all files, versions and receipts before selecting rows. |
| Kyu hosted | `connected_accounts`, `courses`, `academic_items`, `personal_task_states`, provider submission records and derived knowledge | Confirm the exact QA owner and provider source ID for each candidate. Retain personal records unless separately approved. Retain all real Classroom records, verified receipts, credentials and accounts. |

Export rows and an object hash inventory before any retirement. Keep the legacy PGlite directory and copy its file-of-record storage while its process is stopped. Verify count and hash readback from the snapshot. Preserve provider identifiers in any reviewed selective restoration. Archive at the authoritative provider or record an exact suppression rule if an approved sync would otherwise reimport a retired fixture.

The disposable target should show seven subjects with one active class per subject, eligible documents, a small coursework set and an isolated restricted-course test. The real Google Classroom mapping can replace a default CourseBridge enrollment after the Google class is independently verified. The two provider class IDs stay separate.
