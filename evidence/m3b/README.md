# M3B evidence — 2026-11-12

Source: branch `feat/m3b-coursebridge-simulated-lms`, based on `804c69e`. The commit containing this file identifies the exact source.
Migration `supabase/migrations/20261112120000_m3b_simulated_lms_provider.sql` SHA-256 `da64bfbc12f9484a22e01ad5c09032a4a485673e6acdd0d57907ba4eec6e8e82`. It is **not applied to hosted Supabase.**

## Deterministic checks (observed exit 0)

| App | Check | Result |
| --- | --- | --- |
| Kyu | `tsc --noEmit` | exit 0 |
| Kyu | `eslint` (full project config) | exit 0 |
| Kyu | `test` (contracts) | 57/57, including the new `tests/contracts/simulated-lms.test.mjs` |
| Kyu | `test:db` (PGlite, every migration) | 29/29, including `simulated-lms.test.mjs` 8/8 |
| Kyu | Google sync DB test re-run with M3B applied on top | 8/8 (ad-hoc copy, not committed) |
| Kyu | `next build` (Windows Node; `node_modules` is a Windows install) | exit 0, all 7 new routes listed — `kyu-build.log` |
| CourseBridge | `tsc --noEmit` / `eslint` | exit 0 / exit 0 |
| CourseBridge | `test` | 17/17 (RLS 9, contract 8) |
| CourseBridge | `next build --webpack` | exit 0 — `coursebridge-build.log` |

## End-to-end (real behaviour) — `e2e-run.log`

`tests/e2e/m3b-simulated-lms.e2e.mjs`, run as `pnpm test:e2e:m3b` with CourseBridge running on 127.0.0.1:3555. Result: 8/8.
- The real CourseBridge HTTP API and OAuth consent were used.
- The real Kyu adapter code was used.
- Every Kyu migration ran in PGlite behind a local stand-in for `/rest/v1/rpc`.
- Hosted Supabase was never contacted.

Steps covered:
1. Teacher creates a class, publishes an assignment, uploads a material and posts an announcement.
2. Student joins with the code. Kyu connects through PKCE consent. State replay is rejected. Tokens are sealed at rest (`v1.` AES-GCM).
3. Sync puts the course, assignment (with its due date), material and announcement into the Kyu snapshot. The draft assignment is not synced. No "Microsoft" string appears anywhere in the snapshot.
4–5. Student uploads a real PDF through Kyu.
   - Kyu independently GETs the submission and checks student, assignment, SHA-256 and state before recording **Simulation confirmed**.
   - `official_state` stays `unknown`.
   - An idempotent retry returns the same submission id.
   - The teacher roster shows the submission turned in.
6. Teacher returns feedback. After sync and a direct readback, Kyu shows `returned`, the feedback text and "Returned · Simulation confirmed".
7. Teacher edits the deadline (If-Match). A stale edit gets 409. After resync it is the same Kyu item with the new due date and no duplicate.
- Negative paths:
  - A `.txt` upload returns 415.
  - A foreign item returns 404.
  - Disconnect revokes upstream (CourseBridge then answers 401 to the old token), and a later sync returns `RECONNECT_REQUIRED`.
  - Synced records are retained after disconnect.

## Rendered checks

CourseBridge teacher pages at 390×844 (`/teacher`, `/classes`, `/assignments`, `/materials`, `/announcements`):
- Before the fix, document `scrollWidth` was 664 at a 390 viewport: the sidebar's min-content width and the class-filter chips overflowed.
- After the CSS fix (`.side{min-width:0}`, scrollable `.seg`), every page measured `scrollWidth` 390.
- At 1440×900 the assignments page rendered and was inspected.

## Boundaries (not proven here)

- Kyu authenticated screens were not rendered:
  - Settings card, My Work, Courses materials rail, Updates and the item submission panel.
  - Kyu requires the owner's hosted Supabase sign-in, and the hosted database lacks the M3B functions until the migration is approved and applied.
  - Their data path is covered by the contract test and the E2E snapshot assertions above.
  - Visual acceptance remains **NOT_PROVEN**.
- The Kyu ↔ hosted Supabase runtime has not been exercised (protected gate: hosted migration).
