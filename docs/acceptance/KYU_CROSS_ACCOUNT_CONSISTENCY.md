# Kyu cross-account consistency

November 24, 2026 · Public runtime baseline

Terra 6.1 Medium used two separately signed-in Edge contexts per approved student at the public Pages origin. Home, Courses and My Work rendered in all four. Each student's normalized academic-data digest matched across their two contexts and again after My Work reload. Authenticated academic-data returned HTTP 200 with private, no-store caching. Anonymous academic-data returned 401, and signed-out Home redirected to sign-in.

| Public snapshot | Student A | Student B |
| --- | ---: | ---: |
| Courses | 9 | 6 |
| Assignments | 9 | 14 |
| Materials | 14 | 9 |
| Provider deadlines | 8 | 11 |
| Personal tasks | 1 | 0 |

The account-to-account gap reproduced. A same-account split did not reproduce at the same public origin on this machine. Physical-device comparison, full rendered-row parity and equivalent live provider content remain open.

The academic-data route filters each owner's snapshot with server-side course maps. It can exclude exact courses and hide a CourseBridge duplicate when its Classroom mapping is active. The raw database and public counts should therefore be compared separately. Before reconciliation, CourseBridge confirmed B had no enrollment in Information Management or Data Structures and Algorithms. The reason for the two missing Classroom courses still requires the native teacher roster.

After authorized CourseBridge enrollment and repeat sync, B's public catalogue increased to eight current courses. A's remained nine. Each student's two new-to-B course IDs were stable across sync. The raw published counts and the final nine-subject target remain separate until the Classroom changes can be verified.

## Follow-up verification

- Compare both students' shared published items, deadlines, materials and announcements after reconciliation. Verify that task progress, submission receipts and feedback stay private.
- Exercise Home, My Work, Courses, Calendar and AI Plan after provider archival. The current-work helper preserves stale items when the parent is stale, so provide a tested distinction between confirmed retirement and a temporary provider outage.
- The desktop and mobile **Submission status** renderer now uses the same provider-verified status mapping. Unknown CourseBridge observations read **Status unverified**, unknown Classroom observations direct the student to Classroom, and stale outcomes are labeled as saved. The change keeps the existing checklist and feedback paths independent.
- Repeat independent browser contexts after rollout. Add a separate physical device if available and report its own result.
