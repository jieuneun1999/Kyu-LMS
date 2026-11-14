# Checkpoint — M-AI

## Identity

- Project: Kyu Academic Hub, canonical `LMS` checkout.
- Implementation branch: `feat/m-ai-course-knowledge-and-cb-supabase`; checkpoint destination: `main`.
- Baseline: `786ba95d4ce10d12a6ac413d7617a0c08f59398e`.
- Status: owner-paused at `VERIFYING`. This is a progress checkpoint.
- Owner direction: use n8n with NVIDIA for assistant responses and embeddings. The workflows, endpoints, models and output dimensions have not been verified. The existing Ollama adapter is a local test path.

## Execution craft

Loaded the canonical Manual, Workflow, Routing, Craft and Checkpoint guidance. Applied Pstack `poteto-mode` and `figure-it-out` to scope, sequence and isolate verification. Used Impeccable for the limited extension of the existing AI drawer and materials rail. Retained the approved submission component. Sol is the implementation owner; Terra 6.1 Medium handled the two read-only browser attempts.

## Verified truth

- Database regression: 31 passed. The new tests include CourseBridge restricted roles and private bucket definitions, plus pgvector indexing, cross-user isolation, citation denial and suppression.
- CourseBridge native PostgreSQL verified concurrent submission retries and attachment integrity with a local Storage HTTP double. Existing PGlite suite and real HTTP regression passed separately; the latter was 8/8.
- Ollama returned a real 384-dimensional `nomic-embed-text` vector on loopback. The Mistral chat smoke test timed out on model startup. Do not treat embedding proof as chat acceptance.
- The worker-enabled HTTP suite passed 9/9: real CourseBridge publish, consent and sync; worker download, extraction and embeddings; active pgvector retrieval and source readback; a denied cross-user query; and the existing turn-in workflow. The Kyu RPC endpoint used isolated PGlite.
- The repeatable seed check passed against disposable native PostgreSQL and a Storage double: seven courses, 13 enrollments, eight material versions, one simulated submission, nine private objects; a second run produced no duplicates. CourseBridge's suite passed 19/19 including the native submission check. Kyu's contract suite passed 60/60, and Kyu type checking and lint passed at checkpoint save. Final production builds remain open.
- Terra could not reach the UI: native inventory timed out and the browser transport closed. No visual acceptance or screenshots.

## Boundaries and recovery

The owner authorized committing this session on local `main`. Hosted migration, production activation, live fixture cleanup, and sending real materials to an external AI provider remain closed. No existing student, OAuth grant or legacy CourseBridge dataset was intentionally changed. Preserve the unrelated local `AGENTS.md` and `.claude/` edits. Keep the old PGlite and private files available until the hosted migration and rollback are independently verified.

## Exact next action

On explicit resume, use [the execution plan](../docs/M_AI_EXECPLAN.md) and [owner acceptance guide](../docs/checkpoints/M_AI_OWNER_ACCEPTANCE.md). Verify the n8n workflows and NVIDIA models for chat and embeddings using synthetic text. Confirm authentication, data handling, response contracts and embedding dimensions before adapting ingestion, retrieval and generation. Keep the index isolated by embedding model; a different model or dimension requires a reviewed rebuild. Then resume remaining acceptance, including Learn/Practice and independent review. See the [fixture reset plan](../docs/checkpoints/ACADEMIC_FIXTURE_RESET_PLAN.md) before any cleanup request.
