# Checkpoint — M3B (CourseBridge simulated LMS + Kyu integration)
- **Project & Workspace:** C:\Users\Papa\Desktop\Knowledgebase\Projects\LMS / branch `feat/m3b-coursebridge-simulated-lms`
- **Baseline Commit:** 21ca941 (M3B implementation). The hosted-acceptance commit follows it on the same branch.
- **Active Milestone:** M3B — B0–B7 and hosted acceptance complete.
- **Status:** DEMO_READY against hosted Kyu Supabase, with CourseBridge local (D3).

## Verified truth
See [evidence/m3b/README.md](../evidence/m3b/README.md).
- The hosted migration `20261112120000` was applied by the owner on 2026-11-12 (SHA-256 `da64bfbc12f9484a22e01ad5c09032a4a485673e6acdd0d57907ba4eec6e8e82`).
- Readbacks against hosted confirmed connect, sync, two turn-ins ("Simulation confirmed", `official_state='unknown'`), return with feedback, and a deadline edit on the same item.
- Kyu: typecheck 0, lint 0, contracts 57/57, `test:db` 29/29. CourseBridge: see the evidence README.
- Screens are in `evidence/m3b/screens/`.

## Protected gates
- Applied with owner action: the hosted Kyu migration.
- Still closed: the CourseBridge hosted project, deployment, publishing the local finalization and merging PR #1 to `main`.

## How to run locally
- **CourseBridge** (its `node_modules` is the WSL/Linux install):
  - Seed with `cd coursebridge && node --conditions=react-server scripts/seed.mjs`, with the server stopped.
  - Then start it: `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3555`.
  - Open it at `127.0.0.1:3555`, the same host Kyu redirects to.
- **Kyu** (its `node_modules` is a Windows install): `pnpm dev` on 3444, with the `SIMULATED_LMS_*` keys in `.env.local`.

## November 12 finalization checkpoint

- Workspace: canonical Windows `LMS`, `feat/m3b-coursebridge-simulated-lms` at `39d95adff2dce8344e201a6e9bb067a09a04390a`, with the local finalization diff. PR #1 is open at the baseline. The source review and changed symbols are in the [file-level audit](../evidence/m3b/finalization-audit.md).
- Candidate source diff: SHA-256 `d7dbc5bf4b22befd9c2d417f854bb9b047e9a05c2c790a4b66f355b21eaf66d6` from `git diff --binary HEAD -- next.config.ts coursebridge tests`. The existing `AGENTS.md` change is outside that candidate.
- Verified suites: Kyu 57 contracts and 29 database tests, CourseBridge 18 tests including the concurrent retry regression, both production builds, and configured-secret checks over 28 Kyu and 73 CourseBridge browser assets. The read-only development database verified migration `20261112120000`, three service-only RPCs, and zero simulated receipts with an official state other than `unknown`.
- The final real HTTP suite passed 8/8 after the atomic retry fix with a disposable CourseBridge database and the Kyu adapter on PGlite. The persistent provider database and QA B were checked over actual localhost HTTP. Terra reached the isolated login but lacked private credential entry. Final browser tab navigation timed out. The owner can sign in as QA B and start the first connection using the [manual acceptance guide](../docs/checkpoints/M3B_OWNER_MANUAL_ACCEPTANCE.md).
- Final handoff smoke exited 0 at 09:02 UTC. Kyu port 3444 (session 59408) and CourseBridge port 3555 (session 78177) returned HTTP 200 for the sign-in pages and provider health. QA B was eligible to connect with zero simulated items. CourseBridge returned five teacher classes and served the consent form without submitting it.
- Git publication, merge, deployment and hosted data mutations remain closed. The live Google path remains historical evidence for this run.

## Second-screen follow-up

- The owner moved Edge to screen 2 and selected the new Briautomates account in Edge InPrivate for first-time connection. GPT-6.1 Terra at medium could only see regular Edge tabs. Both native Windows window discovery calls timed out. The selected account was never changed.
- The earlier visible Edge session already had a CourseBridge connection. Its sync from `localhost:3444` failed. An authenticated QA probe reproduced HTTP 400 `INVALID_INPUT` at `localhost` and reached the CourseBridge connection check at `127.0.0.1:3444` (HTTP 409 `RECONNECT_REQUIRED` on the unconnected QA account). The configured exact-origin guard supplies the Google wording. This probe did not change the connection.
- Both local login pages returned HTTP 200. Fresh verification passed 57 Kyu contracts, 29 database tests and 18 CourseBridge tests. The source diff SHA-256 matched the previous HTTP and build evidence. PR #1 remains open at `39d95ad` against `main` at `964e857`.
- In regular Edge on the second screen, Terra signed the QA account out through Settings. The owner signed in with their Kyu account, signed in as the CourseBridge demo student Alex and completed consent. The Kyu callback and connection card confirmed reconnection. Manual sync at 10:49 PM Manila reported five classes and 20 items.
- The visible Network Topology Report turn-in used `Routing Lab Hand-in.pdf`. Kyu showed Simulation confirmed, verified by read-back, and On time. Personal progress stayed To do. The CourseBridge student UI independently showed the same assignment, file, time and Turned in status. This was a reconnect of the owner's existing link. The owner authorized landing the scoped M3B changes on `main` after this visible test.

## Exact next action

Read back the landing state of PR #1 and `main`, then resume from the next milestone selected by the owner. Use the [manual acceptance guide](../docs/checkpoints/M3B_OWNER_MANUAL_ACCEPTANCE.md) for a new unconnected QA identity or additional teacher browser checks.
