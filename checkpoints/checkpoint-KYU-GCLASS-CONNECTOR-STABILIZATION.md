# Checkpoint — KYU-GCLASS-CONNECTOR-STABILIZATION

- **Date and workspace** — November 28, 2026, Manila. Canonical LMS checkout, local `main` at `ee6e2a7`. `origin/main` was fetched and verified at `5bee0b2b785f8ae1b947835f80c4dc4fab1ed618`. All edited application and test paths had the same baseline on both refs. Mae’s `refinement/ui-ux-polish` at `b861014` is an ancestor of remote `main`.
- **Status** — `GOOGLE_CLASSROOM_INTEGRATION_BLOCKED`. Course discovery, optional consent, and Classroom submission evidence are implemented locally. `Kyu-stabilization` holds this checkpoint and the scoped implementation. The full G1–G6 milestone has open work and live gates.
- **Owner decision** — Ask for Google Drive read access during the first Classroom connection. A student who declines Drive retains core coursework access. Enrolled and authorized users must work without a per-user Kyu, Azure, or Cloudflare setting.
- **Boundaries** — Keep the approved Kyu layout and Mae’s My Work, Home, and Courses work. Preserve existing CourseBridge data, provider receipts, lecture sessions, and grants. Google publishing, live approval and migration, and release operations have separate gates.

## Execution and evidence

Pstack 1.21.0 routed initial investigation and the local regression work. One execution owner wrote code. A read-only reviewer traced provider status and write paths. Terra 6.1 Medium tried the existing Edge teacher session twice and the direct Classroom browser entry point. All failed at computer-use discovery. The provider-native ownership and roster inventory are still open.

The Classroom reader now discovers both roles through separate authorized course lists. It carries the provider owner ID in its ordinary source metadata. A Kyu Teaching grant remains the authority for recording. The optional read scopes are requested for every Classroom connection, and core read access still validates independently. Provider submission history supplies the turn-in timestamp, with fractional precision used to order transitions. The workspace and AI Plan use the same account-scoped receipt projection. A forward migration preserves successful Google course and coursework row freshness during partial account sync. The affected deterministic check passed in an isolated database.

## Resume

Start with the [resource contract](../docs/acceptance/KYU_GCLASS_RESOURCE_MAPPING.md), [sync and AI design](../docs/acceptance/KYU_GCLASS_AUTOSYNC_AND_AI.md), and [acceptance record](../docs/acceptance/KYU_GCLASS_CONNECTOR_E2E.md). Recheck the remote baseline and Mae’s active paths before editing. Implement independent Materials, Announcements, and Topics reconciliation with an account-bound service transaction, including preservation of prior submission evidence during a failed submission read. Pair the implemented consent request with the provider-backed discovery and retrieval work. Recover the teacher’s native session and verify the real Classroom owner IDs before altering or promoting any classes.
