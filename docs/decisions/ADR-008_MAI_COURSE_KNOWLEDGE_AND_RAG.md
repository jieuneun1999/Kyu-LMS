# ADR-008 · Course knowledge and CourseBridge persistence

**Status:** Proposed for the November 14 local implementation. Hosted use requires review and specific owner authorization.

## CourseBridge boundary

Use a separate Supabase project for CourseBridge. Its independent REST contract and provider identity in Kyu remain in effect. Keep existing CourseBridge password sessions and OAuth-lite PKCE. Kyu and CourseBridge accounts remain separate. Apply schema changes using a migration identity. Run requests using a dedicated database login that is neither an owner nor a bypass-RLS role, and switch to `cb_app` inside transactions for user content. Private Storage is accessed by the CourseBridge server after the same application authorization used for file metadata. Use verified TLS with hosted PostgreSQL.

Retaining authentication keeps registered redirects, token hashes and the existing REST contract. Replacing it with Supabase Auth would require a separate identity migration. If the owner cannot provision a second project within quota, defer hosted cutover pending an explicit decision about an isolated schema in Kyu. That alternative changes the credential and failure boundaries.

Keep the PGlite installation and its files available for local recovery while the replacement is verified. A fresh hosted fixture environment has its own OAuth state. Existing Kyu links require explicit reconnection unless a separately reviewed migration proves continuity. Preserve source identifiers in any reviewed import. Keep the old service and export until the migration readback and rollback drill complete.

## Knowledge ownership

Kyu owns the derived index. The LMS retains the authoritative file. Identity includes provider, course and material, with current access checked against the connected account. CourseBridge can share derived data among separately verified enrolled students. Google uses account-scoped discovery unless its entitlement semantics permit reuse. Metadata-only records cannot become retrievable passages.

The November 14 steering amendment selects direct hosted NVIDIA embeddings. Existing n8n metadata identifies `nvidia/nemotron-3-embed-1b` at `https://integrate.api.nvidia.com/v1/embeddings`. Use the native 2,048-dimensional float vectors, `passage` for chunks, `query` for questions, and `truncate: NONE`. Kyu uses an independently configured embedding secret. An owner and hash allowlist restricts the pilot to synthetic QA inputs.

For generation, Learn and Practice send the question and numbered authorized excerpts to an authenticated n8n webhook. Kyu checks the returned references and links students to the original material. The workflow uses the existing n8n NVIDIA credential and selects Nemotron 3 Ultra for initial QA. Its model selection can change independently of the embedding space when DeepSeek is evaluated.

Use exact cosine distance after course, owner, revision and model-space filtering, plus full-text ranking. With the small pilot corpus this avoids an approximate index and an extra quantization decision. The migration keeps one active version per source and embedding space; a failed replacement leaves the previous valid version usable. Cross-model retirement requires a separate verified cleanup. The optional 3.5 candidate supports reduced dimensions, but the existing 3 model does not; there is no reason to switch before comparing measured retrieval.

Use durable jobs and separate candidate and active index versions. File revocation and index suppression disable retrieval and citation access. File URLs and document text are untrusted input. Cite retrieved locations through authorized Kyu routes. Plan reads deterministic academic data. Learn and Practice receive bounded authorized passages, with no tools for modifying coursework. External AI use on real academic data requires separate authorization.
