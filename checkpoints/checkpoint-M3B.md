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
- Still closed: the CourseBridge hosted project, deployment, and PR or merge to `main`.

## How to run locally
- **CourseBridge** (its `node_modules` is the WSL/Linux install):
  - Seed with `cd coursebridge && node --conditions=react-server scripts/seed.mjs`, with the server stopped.
  - Then start it: `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3555`.
  - Open it at `127.0.0.1:3555`, the same host Kyu redirects to.
- **Kyu** (its `node_modules` is a Windows install): `pnpm dev` on 3444, with the `SIMULATED_LMS_*` keys in `.env.local`.

## Exact next action
Mae reviews the simulated submission panel and the screens. Then the owner decides whether to open a PR into `main`.
