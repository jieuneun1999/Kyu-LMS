# Checkpoint — M3B (CourseBridge simulated LMS + Kyu integration)
- **Project & Workspace:** C:\Users\Papa\Desktop\Knowledgebase\Projects\LMS / branch `feat/m3b-coursebridge-simulated-lms`
- **Baseline Commit:** 804c69e (M3B docs). The implementation commit follows it on the same branch.
- **Active Milestone:** M3B — B0–B7 locally complete.
- **Status:** DEMO_READY_WITH_MOCKS (local). Hosted acceptance is blocked on a protected gate.

## Verified truth
See [evidence/m3b/README.md](../evidence/m3b/README.md).
- Kyu: typecheck 0, lint 0, contracts 57/57, `test:db` 29/29, build 0.
- CourseBridge: typecheck 0, lint 0, tests 17/17, build 0.
- E2E `pnpm test:e2e:m3b`: 8/8 over real CourseBridge HTTP, with every Kyu migration running in PGlite.

## Protected gates closed
- Hosted Supabase migration: not applied. Exact file `supabase/migrations/20261112120000_m3b_simulated_lms_provider.sql`, SHA-256 `da64bfbc12f9484a22e01ad5c09032a4a485673e6acdd0d57907ba4eec6e8e82`.
- No CourseBridge hosted project, no deployment, no PR or merge.

## How to run locally
- **CourseBridge** (its `node_modules` is the WSL/Linux install):
  - `cd coursebridge && node --conditions=react-server scripts/seed.mjs`, with the server stopped.
  - Then `node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3555`.
- **Kyu** (its `node_modules` is a Windows install): `pnpm dev` on 3444. It needs the `SIMULATED_LMS_*` keys in `.env.local`; see `.env.example`.
- **E2E**: start CourseBridge, then run `pnpm test:e2e:m3b`.

## Exact next action
The owner approves (or declines) applying the M3B migration to the hosted Kyu project. Once applied:
1. Sign in to Kyu, then Settings → Account connections → **Connect simulated LMS** as alex.reyes.
2. Sync, open an assignment, turn in a PDF, and confirm "Simulation confirmed".
3. Capture 1440×900 and 390×844 in light and dark.
