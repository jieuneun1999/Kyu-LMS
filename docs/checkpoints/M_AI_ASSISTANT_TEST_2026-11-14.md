# M-AI assistant verification, November 14, 2026

The regression used the disposable CourseBridge service on port 3556 and a disposable PostgreSQL WASM database with pgvector. It applied the repository migrations and used the Supabase RPC entry points. The existing hosted Kyu database was outside the test.

| Path | Observation |
| --- | --- |
| CourseBridge regression and Kyu assistant control | 9 passed. A teacher uploaded the synthetic Project Management PDF, a student enrolled and synced it, Kyu indexed the uploaded file and called Learn and Practice. Both responses returned a numbered citation anchored to a page between 1 and 4. An unrelated student was denied before the webhook call. The model responses were controlled. |
| NVIDIA embed through n8n | The saved credential returned model `nvidia/nemotron-3-embed-1b` and 2,048 dimensions for a synthetic passage. Inactive n8n probe `534f96a4b2344aaf`. |
| NVIDIA chat through n8n | Initial Ultra and Lightning runs timed out at the request node. A fresh Ultra retry exceeded the CLI deadline. Live answer quality remains unverified. |
| Supabase and browser | Disposable pgvector and the authorization RPCs were exercised. Hosted migrations and signed-in browser acceptance are open. |
| Regression | 67 contract checks, 31 database checks, TypeScript and lint passed. The production build completed during the verification run. After the deadline fix, TypeScript, affected lint, contract checks, and the controlled assistant test passed again. |

Reproduce the controlled test with `KYU_TEST_ASSISTANT_CONTROL=1` using the [owner acceptance guide](M_AI_OWNER_ACCEPTANCE.md). The final local transcript is `docs/evidence/local/m-ai/20261114-assistant-control-final.txt` with SHA-256 `29e92958e0553414589ceac26fffbba15874e23d916dd11b062519efb076febf`.

The live Kyu test still needs the dedicated n8n Header Auth credential and the matching Kyu webhook settings, plus an NVIDIA key in Kyu's ignored server configuration for direct embeddings. Follow the live commands in the guide before marking the assistant ready.
