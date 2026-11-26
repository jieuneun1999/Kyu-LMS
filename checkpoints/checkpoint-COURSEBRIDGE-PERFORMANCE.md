# Checkpoint — COURSEBRIDGE-PERFORMANCE

- **Project and workspace** — LMS, CourseBridge, `main`, canonical LMS checkout.
- **Baseline** — `dbc420f9dd6c5c1be6460f5b924545713734df4e`.
- **Date** — November 27, 2026, Manila.
- **Scope** — Improve authenticated page response times while preserving the approved layout and animations. Publish the verified CourseBridge build to the existing Azure origin and Cloudflare Pages project.
- **Status** — Live on Azure and Cloudflare Pages.

## Implementation

The student dashboard had a database transaction per enrolled course when checking for upcoming work. Student and teacher class pages reopened transactions for each panel. Each request now uses one authenticated transaction for its page data. Existing row-level security, teacher ownership checks, sorting, and provider routes remain in place. The changes are limited to page loaders and their data access. The existing markup, styles, and animation code are retained.

Pstack 1.21.0 Poteto Mode routed the work through its performance playbook. The performance, benchmark-checklist, architect, and verification-before-completion instructions guided measurement, the transaction boundary, and release verification. Codex owned source and release changes. A read-only reviewer checked the application and access-control changes. Terra 6.1 Medium exercised the original student routes on desktop and mobile.

## Verification

The public baseline reproduced a 4.41-second student dashboard median time to first byte. Student and teacher class detail medians were 2.89 and 2.99 seconds. Seven successful authenticated samples were taken per route.

The controlled comparison alternated requests between the current and candidate builds on the same Azure VM. Both used the same hosted database and authenticated fixtures. Values are server response time to first byte in milliseconds, with seven measured samples per build and route.

| Route | Previous median (range) | Candidate median (range) | Reduction |
| --- | ---: | ---: | ---: |
| Student dashboard | 4,086 (4,067–4,649) | 1,696 (1,688–1,713) | 58% |
| Student class detail | 2,577 (2,551–3,016) | 1,879 (1,872–1,911) | 27% |
| Teacher class detail | 2,684 (2,676–2,719) | 1,875 (1,870–1,886) | 30% |

The CourseBridge suite finished with 24 passing tests and two environment-gated skips. The new assertions cover student visibility, private submissions, and teacher class ownership through the grouped reads. TypeScript, ESLint on the changed source, and the production Azure candidate build passed. The runtime candidate is `b6wFmzfjD4y3eu17FuuNU`. Local benchmark receipts are under `docs/evidence/local/`.

## Release and recovery

GitHub `main` contained the performance commit `d48c65260a9651213b6bafa501e9612b395332b3` before deployment. Azure’s public CourseBridge process was read back on build `b6wFmzfjD4y3eu17FuuNU`. Its application source, package manifest, and TypeScript configuration matched the commit. The Azure build config adds a single-worker limit and webpack memory optimization for the 4 GiB VM.

Cloudflare Pages production reported deployment `afe3039f-1851-4988-a0cf-366fd1aa023f` from the performance commit. All 147 new and retained static assets matched their SHA-256 hashes through the production domain after the switch. CourseBridge login returned 200 and both unauthenticated role routes redirected to login. The public Kyu sign-in also returned 200.

The public signed-in follow-up completed 42 measured requests across the two dashboards, two class indexes, and two class detail routes. The student dashboard median was 2.09 seconds and the student and teacher class detail medians were both 2.27 seconds. The responses remained private. Isolated Edge checks at 1440 × 900 and 390 × 844 observed the same dashboard and class content, no document-wide overflow, and no failed asset requests. The existing mobile class tab strip still partially clips the Announcements label.

The teacher dashboard was slower in the separate public follow-up, with a 2.48-second median compared with 1.85 seconds in the baseline. This route served as a control in a second interleaved Azure run. Its median was 1.547 seconds before and 1.532 seconds after over seven successful samples from each build. The public slowdown did not reproduce under the controlled comparison.

Azure build `XTOt360yQ1YNxPAYUHXEv` and Pages deployment `b0285e04-4abc-42b2-9314-638ad9e551ce` are the prior public release. The production Pages bundle retains the old assets, so Azure can roll back by restoring the previous release symlink and restarting only the public CourseBridge service. Verify the active build ID from the process working directory because the previous release’s server runs in a nested `coursebridge` directory. No database migration is required.

**Exact next action** — No remaining release steps for this performance change.
