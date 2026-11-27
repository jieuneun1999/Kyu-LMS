# Kyu Swarm Baseline & Isolation Inventory

**Orchestrator:** Neon High (`gemini-4-neon-high`)  
**Worker Pool:** Hydrogen High (`gemini-4-hydrogen-high`) — `h01-connector`, `h02-auth-oauth`, `h03-autosync`, `h04-db-security`, `h05-pdf-entitlement`, `h06-ai-retrieval`, `h07-coursebridge`, `h08-qa-audit`  

---

## 1. Repository & Worktree Topology

| Path | Branch | Commit / Role | State |
|---|---|---|---|
| `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS` | `main` | `ee6e2a740b4899d294c8705b9fb1e37abce8bbdd` (`behind 18`, active host dirty checkout) | Untouched throughout swarm |
| `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-kyu-stabilization` | `Kyu-stabilization` | Branched from `557bcf5e93f84ea84bd2f106f915cecb5d524d4c`; integrated waves -> `e381e76` -> docs commit | Active integration worktree |
| `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-kyu-swarm/w1..w4` | `swarm/w*` | Temporary wave worker worktrees with Windows junctions to `LMS\node_modules` | Merged & removed cleanly (`git worktree list` free of swarm trees) |

---

## 2. Verified Starting Baseline (`557bcf5e93f84ea84bd2f106f915cecb5d524d4c`)

Observed in `LMS-kyu-stabilization` before Wave 1 edits:

- `npm run typecheck` (`tsc --noEmit`): `PASS` (exit `0`)
- `npm test` (`tests/contracts/*.test.mjs`): `PASS` (`115/115` subtests)
- `npm run test:db` (`tests/database/*.test.mjs`): `PASS` (`47/47` subtests)
- Baseline commit scope: 23 files (`+373 / -73`), establishing separate student/teacher discovery, optional Classroom consent preservation, submission history timestamp extraction, shared submission receipt projection, and `20261128090000_classroom_partial_snapshot_freshness.sql`.

---

## 3. Baseline Runtime & External Infrastructure Assumptions (Preserved)

Per prior checkpoint [checkpoint-KYU-GCLASS-CONNECTOR-STABILIZATION.md](../../checkpoints/checkpoint-KYU-GCLASS-CONNECTOR-STABILIZATION.md), [KYU_HOSTED_RELEASE_CONSISTENCY.md](./KYU_HOSTED_RELEASE_CONSISTENCY.md), and [checkpoint-KYU-AZURE-STAGING.md](../../checkpoints/checkpoint-KYU-AZURE-STAGING.md):

- **Cloudflare Pages Production (Kyu):** `1ba2fac3-2eda-4610-8a0d-cf694a304883` (`f0fe424`), **NOT modified** by this swarm.
- **Azure VM (4 GiB) + CourseBridge:** Kyu build `0FuvzmvpFUvH9AZeQEvo-`, CourseBridge build `b6wFmzfjD4y3eu17FuuNU`, **NOT modified** by this swarm.
- **n8n Workflow:** `Kyu | AI Assistant` (`MAnq0u2Xp08IrrXr`, version `196ae213-cf4c-435b-83a5-2239ecc49bfd`), loopback auth (`21` nodes) — updated locally in `n8n/kyu-ai-assistant.json`, awaiting operator import.
- **Hosted Supabase (`cfabhdbbbwutzgjuplps`):** Local migrations `20261128100000`, `20261128110000`, and `coursebridge/20261128120000` await explicit owner application.
- **Local Toolchain Constraints Observed:** `node` (v22.20.0), `git`, `az`, `supabase`, and `ssh` are available; `pnpm` and `wrangler` are not installed on this Windows host (workspace scripts execute cleanly via `npm run ...`).
