# M-AI local and hosted acceptance

Work from the canonical LMS checkout at the saved M-AI checkpoint. Keep the previous CourseBridge install and storage available. Do not point fixture writes or maintenance tests at an existing personal or hosted workspace.

## Use the existing provider path

1. On the normal Kyu dev server at `http://127.0.0.1:3444`, sign in as a QA student. With knowledge disabled, use Settings to connect the legacy CourseBridge server and sync. Check that the course hero, materials rail, assignment detail, submission phases and receipt match the approved baseline. Open My Work and verify personal progress remains separate from provider state.
2. For an isolated HTTP run, set a new temporary `COURSEBRIDGE_DATA_DIR`, `COURSEBRIDGE_BACKEND=pglite`, `COURSEBRIDGE_LOCAL_TEST_BUILD=1`, and `COURSEBRIDGE_PUBLIC_URL=http://127.0.0.1:3556`. From `coursebridge/` run `node --conditions=react-server scripts/seed.mjs`, then start Next on port 3556 with `node ../node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3556`. The isolated build directory avoids taking over an existing dev server.
3. From the repository root, run `pnpm test:e2e:m3b` with `COURSEBRIDGE_URL=http://127.0.0.1:3556`. This uses writable synthetic coursework against the disposable server. The endpoint is not hosted Supabase.

## Exercise local course knowledge

Kyu calls NVIDIA directly for embeddings and stores them in Supabase. The n8n workflow generates answers with NVIDIA using the existing saved credential.

1. Use a disposable Kyu Supabase environment with pgvector and apply the Kyu migrations including `20261114110000_mai_nvidia_vector_spaces.sql`. Configure server-only `NVIDIA_API_KEY` through your local secret mechanism. Set `NVIDIA_EMBEDDING_DIMENSIONS=2048`, `NVIDIA_EMBEDDING_MODEL=nvidia/nemotron-3-embed-1b`, `NVIDIA_EMBEDDING_ENABLED=true` and `KYU_AI_KNOWLEDGE_ENABLED=true` there. Set `KYU_AI_SYNTHETIC_OWNER_IDS` and `KYU_AI_SYNTHETIC_FILE_HASHES` to the exact QA UUIDs and supplied fixture hashes. Only use synthetic queries.
2. With the new Kyu environment specified in its local configuration, start the worker from the root:

   ```powershell
   node --env-file=.env.local --experimental-strip-types --import ./tests/helpers/register-paths.mjs scripts/ai-ingest.mjs
   ```

3. Publish a synthetic PDF, DOCX or PPTX in CourseBridge. Sync in Kyu, then check that the material moves from queued to indexed. Use Learn in that course, open the citation, and confirm the answer and location against the original file. Use Practice to request a new example and Plan to check the next seven Manila dates against My Work.
4. Update the file at the same provider ID, sync, and confirm a replacement. Sign in as the student outside the restricted course and verify the citation and retrieval are denied. Exercise maintenance only on disposable content. Confirm Google Classroom links remain usable and files without a Drive grant stay at Access required. That verifies the UI boundary; Google file indexing is still open.
5. Repeat the course, drawer, citation, and submission checks at a narrow viewport using Terra 6.1 Medium. Keep actual browser evidence separate from HTTP evidence.

Use the [n8n workflow](../../n8n/kyu-study-answer.json) in an inactive draft first. Bind the existing NVIDIA credential to **Generate cited answer with NVIDIA**. The manual trigger tests a synthetic networking excerpt. For Kyu integration, bind a dedicated n8n Header Auth credential named by the operator with the header `X-Kyu-Assistant-Token` and a random value of at least 32 characters. Put the matching value in Kyu’s `KYU_AI_N8N_WEBHOOK_SECRET` and the workflow test URL in `KYU_AI_N8N_WEBHOOK_URL`. Test Learn and Practice using **Listen for Test Event** for each request. Use the production webhook URL only after review and explicit publication approval.

To reproduce the assistant integration test with controlled provider responses, start disposable CourseBridge on port 3556 and run this from the repo root:

```powershell
$env:COURSEBRIDGE_URL='http://127.0.0.1:3556'
$env:KYU_TEST_ASSISTANT_CONTROL='1'
node --experimental-strip-types --import ./tests/helpers/register-paths.mjs --test --test-reporter=spec tests/e2e/m3b-simulated-lms.e2e.mjs
Remove-Item Env:KYU_TEST_ASSISTANT_CONTROL
```

This uploads the Project Management lesson through the teacher API, enrolls and connects a student, syncs the material, executes the Kyu index and retrieval RPCs in disposable pgvector, and calls the real Learn and Practice server functions. It verifies the n8n request payload, PDF citation page, and denial for an unrelated student. The suite supplies controlled NVIDIA and n8n responses. Use the live commands below for provider acceptance.

The corpus evaluator installs the real Kyu migrations in disposable PostgreSQL WASM, uses the same extraction and retrieval functions, and prints 21 per-case page predictions for each profile. Run from the repo root:

```powershell
node --env-file=.env.local --experimental-strip-types --import ./tests/helpers/register-paths.mjs scripts/ai-probe-nvidia.mjs
node --experimental-strip-types --import ./tests/helpers/register-paths.mjs scripts/ai-evaluate.mjs
node --env-file=.env.local --experimental-strip-types --import ./tests/helpers/register-paths.mjs scripts/ai-evaluate.mjs --live-nvidia
```

The first command makes two short synthetic provider requests and prints dimensions and token counts only. The second is a lexical control with an inert vector double. The third spends NVIDIA quota on the synthetic corpus only. Add `KYU_TEST_NVIDIA_EMBEDDINGS=1` to the CourseBridge HTTP regression to exercise a teacher upload through automatic discovery and the configured NVIDIA provider. That test uses disposable Kyu pgvector, not hosted Supabase.

For sources already indexed on the older test space, request Reprocess from the internal knowledge page to apply the new parser and chunker; use Re-embed to preserve the existing chunk boundaries. Wait for Indexed and confirm the NVIDIA model and dimensions for every selected source. Keep the prior model space until a reviewed cleanup after validation. A newly uploaded file queues individually and does not require a corpus rebuild.

## Hosted CourseBridge cutover gate

1. Obtain approval for the named separate CourseBridge project and the exact two CourseBridge migrations. Back up the old database and object files and compare record and hash inventories. Do not reset or import the old data without a reviewed manifest.
2. Have a migration operator apply the schema and Storage migrations. Use a dedicated `LOGIN NOINHERIT` PostgreSQL role with membership only in `cb_runtime` and `cb_app` for this app. Set the verified TLS CA as needed. Keep the Storage key server-only. Use the `.env.example` variable names; do not add actual values to a commit. Leave the legacy data directory available as the rollback target.
3. Exercise teacher publish, material download, student enrollment, Kyu sync, and a synthetic PDF turn-in after a restart. Require unauthorized identity and unauthenticated object requests to fail. If a database commit acknowledgement or a Storage upload response is lost, compare exact object paths with DB references before considering cleanup. An unknown commit does not justify deleting its file.
4. Approve the Kyu index migration separately. Confirm the target project, extension schema, startup, and service-only execution before enabling the flag. Take fresh Google regression evidence from the approved test course before publication.

The new academic seed is restricted to an explicitly configured local database named `coursebridge_fixture` or `coursebridge_fixture_*` and loopback Storage. `node --conditions=react-server scripts/seed-academic.mjs` prints a plan; append `--apply` only on that disposable target. Use a new target instead of deleting the old local dataset. See [cleanup boundaries](ACADEMIC_FIXTURE_RESET_PLAN.md).
