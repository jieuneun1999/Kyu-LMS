# Google Classroom connector acceptance

November 28, 2026. Current verdict `GOOGLE_CLASSROOM_INTEGRATION_BLOCKED`.

| Scope | Observed | Result |
| --- | --- | --- |
| G1 provider discovery and ownership | Local regressions prove separate student/teacher reads and discovery of a teaching course without a pre-existing grant. Teacher’s hosted Google connection is expired. Native provider inventory is unavailable after repeated browser initialization failures. | Local PASS. Live BLOCKED. |
| G2 academic resource mapping | Source audit confirmed coursework and own submissions are fetched. Announcements and Materials are currently treated as optional attachment discovery. Topics are missing. | Hosted gaps confirmed. New resource integration NOT RUN. |
| G3 fresh account and consent | Local OAuth tests verify optional read scopes without a Kyu user allowlist at authorization and a successful core grant without those scopes. Hosted grant readback showed missing Announcements scope in all three designated accounts. Recent registration logs showed `535` SMTP failures. | Local consent contract PASS. Fresh account workflow NOT RUN. |
| G4 scheduling and completion | Timer exists for PDF discovery. New local tests check raw state, turn-in history, receipt consistency, completion independent of personal progress, and partial sync row freshness. No automatic native replay or timestamp UI test. | Local PASS for the exercised contract. Hosted replay NOT RUN. |
| G5 native PDF and AI | Existing indexed OOP workbook had no accessible link for the inspected account snapshots. No fresh Classroom PDF publication, indexing, authorized retrieval or generation in this run. | BLOCKED. |
| G6 hosted baseline | GitHub `main` verified at `5bee0b2b785f8ae1b947835f80c4dc4fab1ed618`. Cloudflare production Kyu `1ba2fac3-2eda-4610-8a0d-cf694a304883` shows source `f0fe424`. Azure read back Kyu build `0FuvzmvpFUvH9AZeQEvo-` and CourseBridge build `b6wFmzfjD4y3eu17FuuNU`. The knowledge timer was active and n8n health returned 200. The single active `Kyu \| AI Assistant` workflow version was `196ae213-cf4c-435b-83a5-2239ecc49bfd`. | Existing runtime readback PASS. New release consistency, live CourseBridge smoke, and lecture preservation acceptance NOT RUN. |

The local tracked contract suite passed 115 tests. The database suites for Classroom sync, Google submission, personal tasks, and CourseBridge passed 30 tests in isolated databases. TypeScript and ESLint for the affected paths passed. These checks used the modified source paths on the canonical dirty checkout. A production build and public E2E replay remain open. The [checkpoint](../../checkpoints/checkpoint-KYU-GCLASS-CONNECTOR-STABILIZATION.md) records scope and next work.
