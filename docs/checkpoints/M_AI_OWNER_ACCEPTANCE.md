# M-AI local and hosted acceptance

Work from the canonical LMS checkout at the saved M-AI checkpoint. Keep the previous CourseBridge install and storage available. Do not point fixture writes or maintenance tests at an existing personal or hosted workspace.

## Use the existing provider path

1. On the normal Kyu dev server at `http://127.0.0.1:3444`, sign in as a QA student. With knowledge disabled, use Settings to connect the legacy CourseBridge server and sync. Check that the course hero, materials rail, assignment detail, submission phases and receipt match the approved baseline. Open My Work and verify personal progress remains separate from provider state.
2. For an isolated HTTP run, set a new temporary `COURSEBRIDGE_DATA_DIR`, `COURSEBRIDGE_BACKEND=pglite`, `COURSEBRIDGE_LOCAL_TEST_BUILD=1`, and `COURSEBRIDGE_PUBLIC_URL=http://127.0.0.1:3556`. From `coursebridge/` run `node --conditions=react-server scripts/seed.mjs`, then start Next on port 3556 with `node ../node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3556`. The isolated build directory avoids taking over an existing dev server.
3. From the repository root, run `pnpm test:e2e:m3b` with `COURSEBRIDGE_URL=http://127.0.0.1:3556`. This uses writable synthetic coursework against the disposable server. The endpoint is not hosted Supabase.

## Exercise local course knowledge

This loopback Ollama procedure reproduces the local evidence. The owner selected n8n with NVIDIA for actual chat and embedding integration. Its workflows, models, authentication and data boundaries still need verification.

1. Use a disposable Kyu Supabase environment with pgvector, and apply the Kyu migrations including `20261114100000_mai_course_knowledge.sql` to that environment. Set `KYU_AI_KNOWLEDGE_ENABLED=true`, a loopback `KYU_AI_LOCAL_ORIGIN`, and existing local models in `KYU_AI_EMBEDDING_MODEL` and `KYU_AI_CHAT_MODEL`. Start Ollama with `OLLAMA_NO_CLOUD=1` and bind to loopback. The current embedding request uses the [Ollama dimensions option](https://docs.ollama.com/api/embed); the app rejects incorrect dimensions.
2. With the new Kyu environment specified in its local configuration, start the worker from the root:

   ```powershell
   node --env-file=.env.local --experimental-strip-types --import ./tests/helpers/register-paths.mjs scripts/ai-ingest.mjs
   ```

3. Publish a synthetic PDF, DOCX or PPTX in CourseBridge. Sync in Kyu, then check that the material moves from queued to indexed. Use Learn in that course, open the citation, and confirm the answer and location against the original file. Use Practice to request a new example and Plan to check the next seven Manila dates against My Work.
4. Update the file at the same provider ID, sync, and confirm a replacement. Sign in as the student outside the restricted course and verify the citation and retrieval are denied. Exercise maintenance only on disposable content. Confirm Google Classroom links remain usable and files without a Drive grant stay at Access required. That verifies the UI boundary; Google file indexing is still open.
5. Repeat the course, drawer, citation, and submission checks at a narrow viewport using Terra 6.1 Medium. Keep actual browser evidence separate from HTTP evidence.

## Hosted CourseBridge cutover gate

1. Obtain approval for the named separate CourseBridge project and the exact two CourseBridge migrations. Back up the old database and object files and compare record and hash inventories. Do not reset or import the old data without a reviewed manifest.
2. Have a migration operator apply the schema and Storage migrations. Use a dedicated `LOGIN NOINHERIT` PostgreSQL role with membership only in `cb_runtime` and `cb_app` for this app. Set the verified TLS CA as needed. Keep the Storage key server-only. Use the `.env.example` variable names; do not add actual values to a commit. Leave the legacy data directory available as the rollback target.
3. Exercise teacher publish, material download, student enrollment, Kyu sync, and a synthetic PDF turn-in after a restart. Require unauthorized identity and unauthenticated object requests to fail. If a database commit acknowledgement or a Storage upload response is lost, compare exact object paths with DB references before considering cleanup. An unknown commit does not justify deleting its file.
4. Approve the Kyu index migration separately. Confirm the target project, extension schema, startup, and service-only execution before enabling the flag. Take fresh Google regression evidence from the approved test course before publication.

The new academic seed is restricted to an explicitly configured local database named `coursebridge_fixture` or `coursebridge_fixture_*` and loopback Storage. `node --conditions=react-server scripts/seed-academic.mjs` prints a plan; append `--apply` only on that disposable target. Use a new target instead of deleting the old local dataset. See [cleanup boundaries](ACADEMIC_FIXTURE_RESET_PLAN.md).
