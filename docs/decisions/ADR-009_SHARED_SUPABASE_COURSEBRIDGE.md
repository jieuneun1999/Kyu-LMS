# ADR-009 — CourseBridge persistence in the existing Kyu Supabase project

**Status:** Accepted for the owner-authorized migration, November 17, 2026. Hosted execution and bounded acceptance are recorded in the FINAL-CORE ExecPlan; this decision does not approve public deployment or Git publication.

## Context

The owner requires both platforms to use the project's existing Supabase. CourseBridge already provides an independent teacher/student application, PKCE consent, REST adapter and per-user RLS; its active data was still local PGlite plus private filesystem objects. Kyu contains accepted Google grants, receipts and NVIDIA vectors that must be preserved. The approved Mae interface remains the visual authority.

## Decision

Use the existing project with a separate `coursebridge` schema and two private buckets. Keep CourseBridge's academic users, password/session hashes, enrollment identities and OAuth grants separate from Kyu Supabase Auth. Kyu continues to call CourseBridge REST; it does not read provider academic tables directly.

The CourseBridge backend logs into PostgreSQL with a dedicated NOINHERIT identity that can explicitly assume only `cb_runtime` and `cb_app`. Those groups have no login, superuser, bypass-RLS or creation powers. `cb_runtime` handles authentication/OAuth/idempotency; `cb_app` runs academic transactions with `cb.uid`. Runtime catalog checks fail closed on cross-schema grants, privileged routine access, unsafe membership, ownership or role flags. Supabase database TLS verifies the certificate chain and hostname using the public CA from its official Dashboard download source.

Private Storage uses a dedicated technical Supabase Auth identity with admin-only metadata and an exact UUID in a private registry. Its server-only password obtains short-lived authenticated tokens using a publishable key. Restrictive policies confine it to immutable UUID-named CourseBridge objects and prevent access to Kyu buckets even when permissive policies coexist. Normal Kyu students receive no CourseBridge object access. User-editable metadata does not confer access. Retain disabled technical UUIDs in the registry to contain old JWTs.

The existing Supabase Auth trigger creates one technical Kyu profile. This is an explicit additive side effect, not an academic identity mapping. Kyu application authentication rejects the technical identity. Its own Auth/profile permissions are not a claim of total physical isolation; project administrators remain trusted across both applications.

## Migration and recovery

Keep the 15 original CourseBridge tables' UUIDs, hashes, versions and receipts unchanged. Freeze local writes, export private rows and objects, rehearse the exact import on native PostgreSQL 17.11, bind schema/provision/import retries to checksummed ledgers, and verify every hosted row/file before cutover. CourseBridge's migration ledger is separate from Kyu's applied migration history. Preserve local `.data` and the original environment as recovery artifacts; do not seed or reset existing data.

Before the acceptance workflow, all 24 original Kyu table fingerprints matched and all 20 transferred file hashes matched. Later authorized QA creates its own networking assignment, PDF submission and synchronized Kyu item; those are explicit acceptance writes. See [migration packet](../FINAL_CORE_COURSEBRIDGE_MIGRATION.md), [ExecPlan](../FINAL_CORE_EXECPLAN.md), and runnable verification scripts linked there.

After hosted writes begin, stale PGlite is not a safe rollback target. Pause writes and reconcile a reverse snapshot before reverting. Hosted containment retains data and disables only the applicable technical principal/runtime login under its authorization; no automatic schema/bucket/account deletion.

## Alternatives and consequences

A separate Supabase project would provide stronger administrative isolation but contradicts the owner's preferred topology and adds another environment to operate. Keeping PGlite in production leaves persistence tied to the laptop and is rejected. A broad service-role key in CourseBridge would bypass the intended content boundary and is rejected.

Sharing one project reduces operational setup while retaining logical privilege separation. Administrators must maintain the role and Storage boundaries, keep the technical credentials server-only, and expect fail-closed requests if privileges drift. PGlite remains useful for disposable tests and preserved recovery; it is not the active hosted backend.
