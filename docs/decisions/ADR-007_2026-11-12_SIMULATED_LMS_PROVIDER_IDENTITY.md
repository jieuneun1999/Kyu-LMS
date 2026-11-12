# ADR-007 — Simulated LMS Provider Identity and CourseBridge Service Boundary

**Status:** PROPOSED, November 12, 2026. Becomes ACCEPTED only when the owner answers the decisions below (handoff gate B0).
**Extends:** [ADR-002](ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) decision 4 (M3B simulated Teams-like LMS). Does not change M3A, ADR-003 or ADR-006.
**Implementation reference:** [M3B CourseBridge handoff v1.0](../handovers/M3B_COURSEBRIDGE_SIMULATED_LMS_HANDOFF_v1.0.md), [CourseBridge API v1](../integrations/COURSEBRIDGE_API_v1.openapi.yaml).

## Context

Master Plan v1.2 §3 and the M3B test plan require an independent simulated LMS that Kyu reaches over a real API, labelled as a simulation everywhere. M1's provider CHECKs only allow `google_classroom` and `microsoft_teams`, and the test plan warns that a mocked Microsoft source must not masquerade as a real `microsoft_teams` record. A CourseBridge interaction prototype now exists in Claude Design and defines the teacher and student workflows.

## Proposed decision

1. **Provider id `simulated_lms`.** Kyu stores CourseBridge records under `provider = 'simulated_lms'`, with `provider_metadata.style = 'teams_style'` and `mode = 'simulation'`. The UI label is "Teams-style Simulated LMS". The brief's alternative `microsoft_teams_simulated` is rejected because it puts a vendor name into a provider id that must never be confused with Graph data.
2. **Database-enforced honesty.** For `provider = 'simulated_lms'`, `provider_submissions.official_state` is constrained to `'unknown'`; simulated progress lives in separate `simulated_*` columns.
3. **Separate service.** CourseBridge is its own Next.js app under `coursebridge/` with its own Supabase project (Auth, Postgres, private Storage). Kyu reaches it only through the versioned REST contract. Kyu and CourseBridge share no tables.
4. **Connection model.** Authorization-code + PKCE with CourseBridge as provider and Kyu as client; Kyu stores the token encrypted in `kyu_private`, mirroring the Google connection pattern. The student's Kyu identity is unchanged.
5. **Additive migration only.** One new Kyu migration widens provider CHECKs and adds simulated columns and private storage. Earlier migrations are not edited.

## Alternatives considered

- **Route group inside Kyu instead of a separate app** — simpler to run, but the "provider" would share Kyu's process and database and would not prove network integration (test plan acceptance #2).
- **Reuse `microsoft_teams` with a flag** — fewer schema changes, but violates ADR-002 decision 6 and the test plan's masquerade rule.
- **Shared API key instead of OAuth-lite** — faster, but it skips the connected-account lifecycle (connect, expire, disconnect) that Kyu already implements for Google and that the demo should show.

## Consequences

- Two dev servers (Kyu `3444`, CourseBridge `3555`) and a second Supabase project, which needs owner approval to create.
- The contract file becomes a review surface: changes go through both apps' contract tests.
- A later real Microsoft Graph integration keeps `microsoft_teams` untouched and can coexist with `simulated_lms`.

## Owner decisions required

1. Accept `simulated_lms` (or name the replacement string).
2. Approve creating the CourseBridge Supabase project, or choose the local-only fallback.
3. Confirm the M3B owner and the OpenAPI reviewer.
