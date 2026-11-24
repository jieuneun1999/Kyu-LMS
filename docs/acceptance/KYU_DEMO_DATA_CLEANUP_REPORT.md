# Kyu final demo data cleanup report

November 24, 2026 · Hosted read-only baseline

| Baseline | Student A | Student B |
| --- | ---: | ---: |
| Current Kyu Classroom courses | 4 | 2 |
| Current Kyu CourseBridge courses | 9 | 4 |
| Stale Kyu CourseBridge courses | 3 | 0 |
| Current Classroom assignment rows | 9 | 9 |
| Current CourseBridge assignment rows | 6 | 5 |
| Stale CourseBridge assignment rows | 5 | 0 |
| Saved provider receipts | 8 | 0 |
| Personal task rows | 1 | 0 |
| Public workspace courses | 9 | 6 |
| Public workspace assignment rows | 9 | 14 |
| Public workspace materials | 14 | 9 |

Public API snapshot counts include data delivered before downstream type, current-work and date rules. Eight Classroom assignments per student belong to the old pilot. The ninth is the Discrete Mathematics QA routing activity. Kyu's provider-submission table held zero Classroom receipts for these accounts. Native pilot submission history requires separate Classroom inspection.

CourseBridge has nine active classes, all owned by the approved CourseBridge teacher. They contain six published assignments, 17 non-deleted materials, three published announcements and five submission records. Its three archived classes hold three published assignment records, nine non-deleted materials, two published announcements and three submissions. Those published records are historical within archived classes. A draft assignment remains in Information Management.

| Classification | Proposed treatment |
| --- | --- |
| Keep | The five relevant published CourseBridge assignments, three subject-related receipts, finalized workbooks, and private student and lecture records. |
| Finalize | Keep the Ethics class identity and review its lesson. Move Purposive Communication after its Classroom replacement and PDF pass for both students. |
| Archive | Old Classroom pilot, active Ethics synthetic assignment and three course duplicates after replacements pass. Keep the three historical CourseBridge classes archived. |
| Retire from active knowledge | QA routing, Indigo walkthrough and archived queue-dispatch PDFs, old demo source spaces, and duplicate course sources after replacement verification. |
| Review | Native Classroom roster and pilot history, supplemental short PDFs, general-education lessons, and code paths that depend on duplicate course mappings. |
| Purge | Zero proposed permanent deletions. |

## Knowledge baseline

The source-space query returned 18 current Nemotron 3.5 2,048-dimensional rows, 23 prior-model rows and 20 source records without an active model-space row. These include historical and duplicate sources. Student access was counted separately using the current course, authorized account, matching revision, and active vector space.

A has authorized current-model workbooks for the three Classroom majors and four CourseBridge majors. B has Discrete Mathematics, Networking and Project Management. Both have the prior Ethics and Purposive Communication lessons. Both also have current access to the Discrete Mathematics QA routing PDF and Ethics Indigo walkthrough. The archived DSA queue-dispatch PDF still has a current-model index and was absent from both students' current DSA access join.

All seven expanded workbook SHA-256 values match the current intended provider's index, with 20–22 chunks per workbook. Both Classroom connection records list the expected read-only material and Drive scopes. Google discovery initially labels PDF candidates permission required by design. The available indexed sources and their current grants are separate checks. Verify exact live PDF downloads after the enrollment changes.

## AI acceptance after reconciliation

For each final course and both accounts, verify the provider PDF version, SHA-256, authorized current source, active embedding model and successful download. Reuse unchanged approved indexes. New approved PDFs must pass discovery, queue processing, real NVIDIA embedding through n8n and activation. Run Learn for every subject and Practice for both providers and accounts. Capture returned grounding metadata privately. Verify rejected retired and unauthorized retrieval after two syncs and a subsequent scheduled worker run. The tutor can retain its visible citation-free answer style.

## Approved changes and readback

- Student B joined Information Management and Data Structures and Algorithms through the production CourseBridge student endpoint. Its teacher roster and hosted Supabase independently read back one active enrollment per class for that student. Both students completed two supported Kyu syncs. The two course identities stayed stable, both workbooks hash-matched on authenticated download, and anonymous downloads returned 401.
- The CourseBridge teacher endpoint renamed Ethics under the same class ID and archived the published synthetic submission assignment. Both prior receipts and both material records were retained. The teacher endpoint served the approved PDF bytes with the expected SHA-256.
- Three exact QA PDF source versions were suppressed in Supabase by ID, revision and content hash. The follow-up query confirmed that all three retained their source versions, model-space pointers, jobs and chunk counts. After another public sync, both students got 404 from both formerly accessible QA citations. The archived Ethics test item was absent from current work for both. A changed file version can have a new source ID, so keep the provider-level retirement check open.
- Student B's first live Learn and Practice calls returned 503 MODEL_UNAVAILABLE with both workbooks accessible. Azure logged a provider 503 on the fallback and one transport failure. Bounded retries returned grounded Information Management Learn and Data Structures and Algorithms Practice answers. Plan returned 200. Generation across the full finalized catalogue remains open.
- The native Classroom roster remains unverified after repeated Edge access attempts. The Classroom pilot, duplicate provider classes and predecessor Purposive Communication course retain their current provider status until the replacement checks pass.

## Public workspace removal

The existing production course visibility configuration now excludes the exact old Classroom pilot for both demo students. Authenticated public Home, My Work, Courses and academic-data returned 200 after sync, and neither public workspace included the pilot or the named E2E and demo courses. The public catalogue showed nine current courses for Student A and seven for Student B.

CourseBridge removed the exact Ethics test PDF from its teacher and student content paths. The teacher delete returned 204 and a direct read returned 404. Ethics and Purposive Communication now have final display labels for their courses and approved lesson materials. Both original lesson PDF hashes matched before and after the label updates. Purposive Communication continues to use the existing CourseBridge class until its Classroom replacement passes. The owner-only Kyu delete path permanently removed the exact evidence-linked QA personal task. It had zero course links, receipts or submission attempts, and a fresh public snapshot confirmed its absence.

The older public build still sent the remaining archived and Classroom test item IDs in academic snapshots. The public-origin Azure candidate filtered all of those exact IDs for both students and retained access to their intended classes. The same code scopes direct Google submission lookup to visible work.

After the Pages and Azure promotion, both approved students' public workspace snapshots contained zero audited retired course or item IDs after sync. Student A has nine current courses and Student B has seven. Classroom's teacher roster and the two missing enrollments still require native access. Purposive Communication remains available through CourseBridge until the Classroom replacement is verified.
