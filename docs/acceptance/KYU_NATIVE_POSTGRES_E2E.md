# Native PostgreSQL and CourseBridge E2E

Native PostgreSQL 18.7 and pgvector 0.8.7 ran in a disposable, loopback-only Ubuntu WSL cluster. The PostgreSQL packages were unpacked into the test runtime without installing a global service. The fixture modeled Supabase Auth, Storage and Realtime interfaces where needed. Data and application ports were isolated from the existing LMS deployments.

## Results

- The Kyu forward migration replay passed. A populated pre-wave fixture preserved the same fingerprint after all three Kyu migrations. The fingerprint covered a user, connection, course, academic items, personal progress, submission receipt, lecture and transcript, active index and its 2,048-dimensional embedding. See `native-kyu-full.txt` in the local evidence directory.
- The native scheduler RPC claimed exactly one eligible account, blocked a duplicate claim, recorded one scheduled run and granted execution to the service role only. The hosted systemd schedule was outside this native test.
- Both previously skipped CourseBridge native tests passed. The seven-subject fixture was repeatable, private objects and the restricted class were preserved, and concurrent writes returned one authorized receipt. The Storage endpoint used a loopback double while PostgreSQL, constraints, transactions and roles were native.
- CourseBridge's forward registration migration preserved the same fingerprint for preexisting teacher and student accounts, class, returned score, feedback and private submission file metadata in a populated native database. See `native-cb-forward.txt`.
- The M3B HTTP suite passed 10/10. It used real CourseBridge routes, a test instance of Kyu's provider adapter, full Kyu migrations in PGlite, and local Supabase RPC and model doubles. It exercised fresh student registration, enrollment, PKCE, sync, PDF indexing and retrieval, file submission, returned feedback, deadline updates and cross-student isolation. Native Gemini and NVIDIA calls were outside this run.
- PostgreSQL rejected two early harness setups for missing sandbox fixture dependencies. The first lacked transaction scope for a migration using `SET LOCAL`. The later Kyu replay needed Realtime fixtures and a parent lecture recording. The corrected preparations are in the ignored evidence directory with the first failures retained.

Evidence is under `docs/evidence/local/kyu-codex-verification/`. See the [verification ledger](KYU_CODEX_INDEPENDENT_VERIFICATION.md) for the public versus sandbox results.
