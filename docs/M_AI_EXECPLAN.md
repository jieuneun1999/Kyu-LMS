# M-AI execution plan

## Execution envelope

- Baseline `786ba95d4ce10d12a6ac413d7617a0c08f59398e` on local and remote `main`. Workspace is the canonical LMS checkout on `feat/m-ai-course-knowledge-and-cb-supabase`.
- `GUARDED` local development under the November 14 owner build brief. One implementation writer. GPT-6.1 Terra at medium handles computer use. Preserve the pre-existing `AGENTS.md` and `.claude/` work.
- Scope follows R0–R7 in the brief. Local dependencies, additive schema, disposable fixtures, scripts and tests are in scope. Hosted provisioning, migrations, resets, real-data AI processing, deploys, commits and remote publication require separate authorization. Live baseline inspection is read-only.
- Use four repair attempts per failed acceptance gate. Keep hosted data, local CourseBridge data and OAuth grants recoverable. Test with a distinct data directory and database. Report local and hosted evidence separately. An independent review is required for migration and authorization acceptance.

## Execution and proof

The canonical Manual, Workflow, Routing and Craft guides govern this run. Loaded installed Pstack 1.21.0 `poteto-mode` and `figure-it-out`. The owner's existing gate sequence supplies the workflow. Review, browser and persistence checks use the real surfaces where available. Preserve prior M1–M3B evidence at its original scope.

| Gate | Implement and verify |
| --- | --- |
| R0 | Freeze contracts, compare the reviewed baseline, run both applications' existing suites, and inspect the available browser paths without touching persistent records. |
| R1 | Keep CourseBridge sessions and OAuth independent. Add a restricted PostgreSQL runtime and private Supabase Storage, preserve API shapes, and check RLS, contention and persistence in a disposable environment. |
| R2 | Create the canonical seven-subject catalogue and extractable synthetic teaching files. Inventory legacy records, document exact exclusions and require a reviewed manifest for reset. |
| R3 | Record provider material identity, revision, source reference and access state independently from coursework sync. Google discovery must preserve the existing read and submission grants. |
| R4 | Queue new revisions durably and fetch, extract, chunk and embed with bounded retry and explicit limits. Validate replacement indices before activation. |
| R5 | Filter keyword and vector retrieval by current entitlement. Verify revocation, citation access, lifecycle operations and index suppression. |
| R6 | Connect Mae’s drawer to authenticated Plan, Learn and Practice. Use deterministic task facts and approved course materials. |
| R7 | Check both providers, security, desktop/mobile, owner runbook and the full acceptance matrix. |

Raw local results belong in ignored `docs/evidence/local/m-ai/`. The owner handoff and checkpoint should list tested source, exits and remaining gates.

## Current evidence and gate limits

The owner paused implementation on November 14 and selected n8n with NVIDIA for both assistant generation and embeddings. Plan continues to use saved coursework directly. Ollama is local test evidence. Resume by verifying the n8n workflows, NVIDIA chat and embedding models, authentication, data boundary and vector dimensions with synthetic inputs before wiring the adapters or rebuilding the index.

- R0/M3B: the eight-check HTTP regression passed on a disposable CourseBridge install and local Kyu PostgreSQL WASM database. The suite exercised real CourseBridge routes and the real Kyu adapter; its Supabase RPC transport was a test stand-in. No current live Google regression or visual acceptance.
- R1: native PostgreSQL and restricted-role tests passed using a Storage HTTP double. Supabase Storage, a hosted restart, migration from existing data, and an independent migration/authorization review remain open.
- R2/R3: the catalogue and opt-in seed cover seven subjects with independent provider IDs. Google discovery stores only metadata using existing grants; lack of permission is explicit. No live authorized Drive ingestion or fixture cleanup was performed.
- R4/R5: database checks covered job exclusivity, activation, active-index retention during rebuild, cross-user denial, citations and suppression. The opt-in HTTP regression passed all nine checks with the real worker and real local embeddings. The single-document maintenance commands enqueue full regeneration; distinct stage actions and course-wide rebuild remain open.
- R6/R7: deterministic Plan and course-grounded request paths are connected to the existing student UI. Settings explains that a connection does not confer access to every material. Chat model startup timed out on this workstation. Terra on GPT-6.1 Medium could not obtain a native or browser inventory on either attempt. Desktop and narrow layouts and live Learn/Practice are open.
