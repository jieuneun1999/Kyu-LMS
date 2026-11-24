# Kyu final demo data rollback

November 24, 2026 · Proposed recovery procedure

The ignored Phase A inventory captures baseline metadata, exact course and assignment IDs, authorized index references and counts. The two enrollment relationships, Ethics class and archived assignment, and three source eligibility changes have separate scoped, hash-verified before files. Broader Classroom and duplicate-course changes still require their own provider recovery readback. Recovery files remain owner-controlled and outside Git.

## Snapshot and restore rehearsal

1. Freeze the exact approved provider and record manifest. Capture the affected Kyu courses, provider items, non-credential connection references, personal task associations and states, receipts, attempt/resource metadata, and any affected event records. Capture the CourseBridge classes, enrollments, assignments, materials, version rows, submission and attachment metadata. Preserve Google Classroom teacher export or readback of exact classroom, publication, attachment and membership identifiers.
2. Capture current AI source and access records, model pointers, PDF hashes and revision/job metadata. Preserve private object versions and confirm both provider-native download paths. Capture associated lecture scope, membership and recording references without exporting transcript text into the shared evidence. Record checksums and scoped row counts. Rehearse exact safe recovery on isolated data and compare counts/foreign keys.
3. Keep all physical blobs and previous model spaces available. Store a recovery manifest with the verified source package, active Cloudflare deployment IDs, Azure build IDs and private settings backup location. Protect any credential-bearing configuration with the existing server-only storage boundary.

## Reversible actions and dependencies

CourseBridge class deletion would cascade to enrollments, assignments, materials, announcements and activity. Assignment deletion would cascade to submissions. Kyu course deletion could cascade to lecture memberships, Google discovery rows and personal-task associations. A source deletion could remove indexing jobs, access rows and active-space pointers. Archives and verified exclusions preserve the records and provide the preferred recovery path.

Hosted baseline before consolidation has six lectures, three active memberships, twelve recordings, eighteen transcript segments, two summaries, one note and one bookmark. The two approved students' lecture grants are on Google Classroom Discrete Mathematics. Keep the same course and scope IDs and recheck those relationships after sync. No class currently proposed for CourseBridge archival had either student's active Kyu lecture grant in the scoped query.

If an enrollment was added to the wrong provider course, confirm that it has no resulting student work and use the same provider's supported roster control to remove the exact erroneous relationship. Restore a renamed class by its original ID and title. Restore archived records via the provider's supported restore action and resync both accounts. Restore exact AI source eligibility, compare the original hash and existing model pointer, and queue only missing verified versions. Recheck the old and new access boundary before switching a public build back.

Revert a deployed pair only using the reviewed immutable Pages and Azure artifacts for that pair. A stale local database is not a recovery target. Keep student-generated changes made since baseline and restore only the reviewed operation's affected state. No production rollback or destructive action was exercised.

The three applied AI exclusions changed only the suppression flag on exact source IDs and revisions. If reversal is approved, recheck each PDF hash and restore that flag from its protected snapshot. Existing model pointers and vectors can be reused. Preserve the audit trail for any later uploaded revision.
