# Kyu final functional local acceptance

Source baseline `2c0336a22e8f429d21d8c330cf2e3a7a18283247`, branch `Kyu-stabilization`. The [execution plan](../KYU_FINAL_FUNCTIONAL_EXECPLAN.md) records the authorized changes and source review.

| Flow | Environment and actors | Observed result |
| --- | --- | --- |
| Teacher course-code availability | Existing local runtime, connected Google teacher | Google returned six distinct usable codes across seven owned active classes. Code values were omitted from evidence. |
| Direct join UI and fallback | Current source on 3447, signed-in Kyu account, Edge desktop | Provider menu switched between Google Classroom and CourseBridge, one code field was present, and a fictitious code took the official Classroom fallback. HMAC key was unset for this browser checkpoint. |
| Fresh onboarding | Existing runtime, owner-signed-in account | Both providers were already linked when observed. A first connection and fresh assignment discovery remain unverified. |
| Verified enrollment logic | Isolated PGlite and controlled provider responses | Contract tests exercised join-only scope, exact typed code forwarding, authorization errors and uncertain membership readback. The database rehearsal covered rotation, stale or ambiguous courses, opt-out and attempt limits. Independent review checked the linked-account and case-sensitive digest bindings. Google consent and a real join are pending. |
| Classroom grading | Controlled provider responses and migration rehearsal | A zero grade survived a lost PATCH response. A failed return was reported as pending. Confirmation required a matching returned state. Kyu's grade API refused unauthenticated requests on 3447. No live grades were sent. |
| CourseBridge grading | Isolated PGlite, independent teacher and student fixtures | Existing return behavior passed. Grade zero was published atomically with feedback, replayed, and read by the owning student only. Wrong teacher, wrong version and outside-range scores were rejected. Native PostgreSQL 17.11 confirmed identical concurrent grade returns share a receipt and that the grade survives a database restart. |
| Kyu ↔ CourseBridge HTTP journey | Isolated CourseBridge on 3557 and Kyu's PGlite RPC rehearsal | All nine checks passed. The provider created the assignment, accepted a PDF, returned a score of zero with feedback, and Kyu showed the same grade after sync and on direct readback. A wrong-account reconnect preserved both prior grants. The isolated test server was stopped. |
| Full Kyu regression | Current source | 177 contract checks and 64 database checks passed. Both TypeScript checks passed. CourseBridge's default suite passed 35 checks with two native cases skipped in that command. The separate native PostgreSQL run passed both of those cases. |
| Submission timestamps | Google readback contract | Submitted time comes from provider state history when supplied. The receipt's Verified timestamp remains a separate readback observation. |
| Mobile | Browser viewport and separate Edge attempts | The requested 375 px view was unavailable during this run. Prior Claude mobile evidence remains historical. |
| Live dependencies | Existing local runtime and read-only hosted checking | The CourseBridge and local n8n health endpoints answered; local academic scheduler and Azure VM were present. The new schema objects were absent in hosted Supabase. |

Private local evidence stays under `docs/evidence/local/kyu-final-2026-11-29/`. Test output and candidate runtime logs are ignored by Git. The owner-ready browseable subset is [Account & Connections](http://127.0.0.1:3447/settings?tab=account-connections). Real native enrollment requires the existing approved 3444 callback runtime, the schema and server key. Kyu's approved teacher dashboard still needs its source design.

See the [deployment manifest](KYU_STABILIZATION_DEPLOYMENT_MANIFEST.md) for the exact migration list and rollback. Hosted schema, OAuth grants, worker configuration and provider assignments stayed in their prior state. Catalogue cleanup, final assistant acceptance and production release remain gated in that order.
