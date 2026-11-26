# Checkpoint — COURSEBRIDGE-PERFORMANCE

- **Project and workspace** — LMS, CourseBridge, `main`, canonical LMS checkout.
- **Baseline** — `dbc420f9dd6c5c1be6460f5b924545713734df4e`.
- **Date** — November 27, 2026, Manila.
- **Scope** — Improve authenticated page response times while preserving the approved layout and animations. Publish the verified CourseBridge build to the existing Azure origin and Cloudflare Pages project.
- **Status** — Candidate verified. Public rollout pending.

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

The owner authorized the CourseBridge commit, push, and update of both public hosting layers. Azure build `XTOt360yQ1YNxPAYUHXEv` and Pages deployment `b0285e04-4abc-42b2-9314-638ad9e551ce` are the prior public release. The candidate Pages bundle includes both builds’ assets to support the Azure switch and a rollback. No database migration is required.

**Exact next action** — Publish and verify the combined Cloudflare asset bundle, then switch the public Azure CourseBridge service to the candidate and smoke-test the public routes.
