# Finalized subject catalogue checkpoint

November 18, 2026. Canonical LMS workspace, baseline `0bccde5e0d4253fc5898cb652d92303e912c77c8`. The catalogue is verified on the separate interactive preview. The owner authorized publishing this progress to GitHub `main`. Broader release acceptance remains open.

| Course | Indexed lesson |
| --- | --- |
| Data Structures and Algorithms | Algorithm analysis and priority queues |
| Object-Oriented Programming | Encapsulation, invariants, and polymorphism |
| Networking Fundamentals | IPv4 subnetting, VLANs, and static routing |
| Discrete Mathematics | Propositional logic, relations, and graph reasoning |
| Information Management | Functional dependencies and third normal form |
| Project Management | Agile delivery, dependencies, and risks |
| Technopreneurship | Value propositions, unit economics, and MVP validation |

All seven PDFs matched the owner's original lesson ZIP and the approved SHA-256 manifest. CourseBridge reused NET101, IM201 and PM101 and published the other four subjects through its teacher routes. The approved student synced them into Kyu. The native NVIDIA embedding workflow wrote 15 vectors per lesson, or 105 vectors at 2,048 dimensions, to hosted Supabase through the existing index RPC. Live Learn returned an indexed answer for each subject. Each answer cited its own lesson, and the downloaded PDF matched its original hash. The verified content is the owner-provided educational pack.

CourseBridge read back `archived` for Kyu AI Demo and the two named E2E classes. A fresh sync returned all three exact Kyu records as stale. The server-only `KYU_HIDDEN_COURSES` setting excludes those records and Kyu G2 Read Sync Pilot for the approved student. This preserves provider submissions, files and personal task records. No Google Classroom record was edited. The personal-task inventory found zero linked or identified scratch tasks requiring removal. Recovery is to restore the three exact CourseBridge classes through teacher routes, sync and remove the workspace exclusion entry.

The production candidate `gXVRFPTJlPwoYsK2NREBF` on 3449 returned exactly seven course rows and four retired knowledge 404s. The origin-correct preview on 3450 also passed Plan and live Learn. A Networking question in Data Structures returned no Networking citation. In the Networking course the subnet question returned 30 usable addresses and cited its own lesson. Terra 6.1 Medium confirmed the seven names and absence of the old names in isolated headed Edge, submitted the question in the visible chatbox, observed HTTP 200 and three visible page links, and signed out the owned test session. Direct hosted Supabase readback confirmed 15 active 2,048-dimensional vectors per subject. The private-value scan found zero matches across 611 source files and 499 browser files. All 84 Kyu contract tests and 35 database tests passed.

Terra opened the preview's My Work page in isolated Edge. The page returned 200 and rendered the heading without the retired labels. The test signed out its owned session. The exact cutover utility and raw receipts are retained under local control.

The full assistant replay on port 3450 passed eight checks, including Learn with private PDF verification, Practice, signed feedback, Plan, refusal, abstention, anonymous denial and unavailable-course denial. The first citation request reached HTTP 200 just as the cold development route hit the harness's 20-second deadline. The preview-only timeout now allows 60 seconds. The full replay exited 0 and scoped logout succeeded. See `assistant-catalogue-preview.json`. Fresh typecheck and focused lint exited 0. The repo lint config ignores scripts, and Node syntax checks passed for the changed launch and verification scripts.

Use [Kyu courses on the interactive preview](http://127.0.0.1:3450/courses). If the preview has stopped, launch the same origin from the LMS directory using `$env:KYU_BUILD_TARGET='catalogue-local'`, `$env:NEXT_PUBLIC_SITE_URL='http://127.0.0.1:3450'`, and `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3450`. Automatic approval blocked switching port 3444 to the new build. Keep that proxy in place until the local cutover can proceed through an authorized operation. The earlier hybrid candidate recovered from a browser-local asset outage. Public Google HTTPS verification, the mobile Home overlap, the static-split feasibility result and the Linux rehearsal remain listed in the [local acceptance matrix](../FINAL_CORE_LOCAL_E2E.md). No public deployment was part of this checkpoint.

The repository carries the clean application and the seven approved source PDFs listed in `tests/fixtures/mai-lessons/rag_evaluation_manifest.json`. The course records, PDFs served by CourseBridge, and vectors are already in the shared Supabase project. A future host must retain that backend and the server-only `KYU_HIDDEN_COURSES` mapping from the verified environment. The empty mapping in `.env.example` applies no exclusions. The optional local assistant smoke test reads `KYU_QA_ASSISTANT_EMAIL`, `KYU_QA_ASSISTANT_OWNER_ID`, and `KYU_QA_ASSISTANT_COURSE_ID` for the approved student and indexed Networking Fundamentals course. Keep these values in local or host configuration.

## GitHub main save

This save includes the live workspace cleanup, the server-side catalogue filter, the selected asset delivery tooling, and the acceptance records. It removes the obsolete demo assignment replay from the repository tree. The static-client experiment, exact local retirement and incident utilities, local configuration, and private evidence stay with the operator. An independent review checked the publication boundary and the dependencies for the proxy and catalogue. Staged PDF hashes matched all seven manifest entries, and the runtime source scan found no old sample UI or named retired pilot markers. Fresh verification passed 84 Kyu contracts, 32 published database checks, and 21 CourseBridge checks. Two native CourseBridge cases require their separate local harness and were skipped in the standard suite. The configured private-value scan returned zero matches.
