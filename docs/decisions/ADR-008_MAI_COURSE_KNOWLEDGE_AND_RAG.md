# ADR-008 · Course knowledge and CourseBridge persistence

**Status:** Proposed for the November 14 local implementation. Hosted use requires review and specific owner authorization.

## CourseBridge boundary

Use a separate Supabase project for CourseBridge. Its independent REST contract and provider identity in Kyu remain in effect. Keep existing CourseBridge password sessions and OAuth-lite PKCE. Kyu and CourseBridge accounts remain separate. Apply schema changes using a migration identity. Run requests using a dedicated database login that is neither an owner nor a bypass-RLS role, and switch to `cb_app` inside transactions for user content. Private Storage is accessed by the CourseBridge server after the same application authorization used for file metadata. Use verified TLS with hosted PostgreSQL.

Retaining authentication keeps registered redirects, token hashes and the existing REST contract. Replacing it with Supabase Auth would require a separate identity migration. If the owner cannot provision a second project within quota, defer hosted cutover pending an explicit decision about an isolated schema in Kyu. That alternative changes the credential and failure boundaries.

Keep the PGlite installation and its files available for local recovery while the replacement is verified. A fresh hosted fixture environment has its own OAuth state. Existing Kyu links require explicit reconnection unless a separately reviewed migration proves continuity. Preserve source identifiers in any reviewed import. Keep the old service and export until the migration readback and rollback drill complete.

## Knowledge ownership

Kyu owns the derived index. The LMS retains the authoritative file. Identity includes provider, course and material, with current access checked against the connected account. CourseBridge can share derived data among separately verified enrolled students. Google uses account-scoped discovery unless its entitlement semantics permit reuse. Metadata-only records cannot become retrievable passages.

Use durable jobs and separate candidate and active index versions. File revocation and index suppression disable retrieval and citation access. File URLs and document text are untrusted input. Cite retrieved locations through authorized Kyu routes. Plan reads deterministic academic data. Learn and Practice receive bounded authorized passages, with no tools for modifying coursework. External AI use on real academic data requires separate authorization.
