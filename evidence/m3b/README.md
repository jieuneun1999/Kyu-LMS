# M3B evidence — 2026-11-12

Source: branch `feat/m3b-coursebridge-simulated-lms`, based on `804c69e`. The commit containing this file identifies the exact source.
Migration `supabase/migrations/20261112120000_m3b_simulated_lms_provider.sql` SHA-256 `da64bfbc12f9484a22e01ad5c09032a4a485673e6acdd0d57907ba4eec6e8e82`.
**Applied to hosted Kyu (`cfabhdbbbwutzgjuplps`) on 2026-11-12.** The owner ran it in the Supabase SQL editor. It was recorded as version `20261112120000`, and the hosted acceptance is below.

## Hosted acceptance — 2026-11-12

Runtime:
- Kyu `next dev` on 127.0.0.1:3444, connected to the hosted Kyu Supabase project.
- CourseBridge `next dev` on 127.0.0.1:3555 in WSL.
- The owner created and signed in to a Kyu student account. The agent never handled that password.
- The CourseBridge demo accounts come from the local seed.

Preflight (read-only, before the owner applied it):
- All six prior migrations were recorded under matching versions.
- Step 1 matched exactly the six provider CHECKs it recreates: `connected_accounts_provider_check`, `courses_provider_check`, `academic_items_check` (recreated as `academic_items_provider_identity_check`), `academic_items_provider_check`, `submission_attempts_provider_check` and `provider_submissions_provider_check`.
- The `kyu_private` schema and the `connected_accounts (id, user_id, provider)` unique key were present.
- The 8 existing submission rows were Google rows.

After applying:
- `list_migrations` shows `20261112120000 m3b_simulated_lms_provider`.
- The 3 RPCs, 2 private tables, 4 columns and the honesty CHECK exist. EXECUTE is granted only to `service_role` and `postgres`.
- Security advisors raised no new kind of finding. The two new private tables get the same INFO "RLS enabled, no policy" note as the existing Google private tables; that is deny-all by design. The leaked-password WARN predates M3B.

Walk-through in the in-app browser, with database readbacks against hosted:
1. Settings → Connect simulated LMS → CourseBridge consent as Alex Reyes → Allow.
   - Kyu shows "Connected — synchronized".
   - Hosted counts: 5 simulated courses, 7 assignments, 8 resources and 5 announcements.
   - The token is stored as `v1.` ciphertext, and the sync run `succeeded`.
2. On "Static Routing Laboratory", a PDF turned in through Kyu showed **Simulation confirmed**.
   - Hosted: `simulated_state=turned_in`, confirmed, `official_state=unknown`.
3. The CourseBridge teacher returned it with feedback and moved the deadline from Nov 16 to Nov 18 (assignment v2). Then Kyu → Sync now.
   - Hosted: it is the same item id, with `due_at` 2026-11-18 15:59Z and only one row for that external id (no duplicate).
   - The state is `returned` with the feedback text, confirmation is kept, and `official_state` is still `unknown`.
4. "Sprint Backlog" ran through Mae's full panel flow: choose file → review → animated turn-in steps → "Simulation confirmed".
5. At a 390px viewport, `scrollWidth` was 390 on `/home`, `/work`, the course page, the assignment page, `/settings` and `/updates`.

Fixes found by this walk-through, and in this commit:
- **Simulated turn-in now uses Mae's `SubmissionPanel`** (owner-reported). The first M3B build swapped in a separate minimal panel. Now `useSimulatedSubmission` drives her panel the same way `useGoogleSubmission` does. Provider wording comes from `src/features/submissions/panel-copy.ts`, and `GOOGLE_COPY` reproduces the previous strings exactly. The replacement panel is deleted.
- **CourseBridge UI writes were rejected in a real browser.** The response was "Cross-site request rejected", because the dev server reports `req.url` as `localhost` while the browser's `Origin` is `127.0.0.1`. The E2E missed it because Node `fetch` sends no `Origin`. The check now compares `Origin` with the request `Host` (`sameHost`). A contract test was added, and screenshot 10 shows the failure before the fix.

Checks re-run after these fixes (observed exit 0):
- Kyu: `tsc --noEmit`, full `eslint`, contracts 57/57 and `test:db` 29/29.
- CourseBridge (WSL): `tsc --noEmit`, `eslint` and tests 18/18, including the new same-origin test.

Not re-run after these fixes:
- `next build` for both apps.
- The real-HTTP E2E. Its last run was 8/8 at `21ca941`. The fixes touch the Kyu panel UI and CourseBridge's browser-only origin check, and the E2E's Node `fetch` doesn't exercise that check.

Screens are in `screens/`:
- The assignment page, light and dark, at 1440 and 390.
- Each turn-in step.
- The course materials page.

The Settings screen was inspected but not saved, because it shows the owner's account email.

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

- Disconnect from the UI was not repeated against hosted. It is covered by the E2E.
- The material download was not clicked in the browser. The proxy is covered by the E2E.
- Mae has not given visual sign-off. The screenshots above are the agent's inspection.
- The Kyu account and the synced CourseBridge demo data remain on hosted.
  - The demo data includes two leftover "E2E Systems" classes from local E2E runs that shared the CourseBridge data directory.
  - Nothing was deleted.
