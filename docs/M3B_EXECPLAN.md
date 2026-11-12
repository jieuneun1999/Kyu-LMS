# M3B ExecPlan — CourseBridge Simulated LMS + Kyu Integration

**Branch:** `feat/m3b-coursebridge-simulated-lms` · **Base:** `804c69e` (docs-only checkpoint on `main` `964e857`) · **Risk mode:** `GUARDED`
**Authority:** [Master Plan v1.2 §3](product/Kyu_Master_Implementation_Plan_v1.2.md) → [ADR-002](decisions/ADR-002_2026-11-08_PROVIDER_PILOT_AND_SIMULATION.md) → [test plan v1.2](integrations/SIMULATED_LMS_PROVIDER_TEST_PLAN_v1.2.md) → [ADR-007 (PROPOSED)](decisions/ADR-007_2026-11-12_SIMULATED_LMS_PROVIDER_IDENTITY.md) → [handoff v1.0](handovers/M3B_COURSEBRIDGE_SIMULATED_LMS_HANDOFF_v1.0.md) → owner build brief (2026-11-12).
**Executor:** Claude Code, single writer. **Craft route:** pstack `poteto-mode` Feature playbook; Impeccable for the CourseBridge UI port.

## Status

| Gate | Status | Evidence |
| --- | --- | --- |
| B0 Decisions & baseline | **DONE (docs)** — decisions recorded below, contract reconciled; ADR-007 stays PROPOSED pending owner acceptance | this file; `COURSEBRIDGE_API_v1.openapi.yaml` 1.0.1-draft |
| B1 CourseBridge foundation | **DONE (local)** — `coursebridge/` app, PGlite schema + RLS via `cb_app` role, app auth, private storage, repeatable seed | `coursebridge/tests/rls.test.mjs` 9/9 |
| B2 CourseBridge UI | **DONE (local)** — teacher and student pages on real authenticated data; mobile overflow fixed 2026-11-12 | `evidence/m3b/README.md` (rendered checks) |
| B3 API + OAuth-lite | **DONE** — exercised over real HTTP by the E2E | `coursebridge/tests/contract.test.mjs` 8/8; `evidence/m3b/e2e-run.log` |
| B4 Kyu adapter + read sync | **DONE (local)** — migration tested on PGlite; adapter, routes, provider-aware snapshot, Settings card, materials rail, Updates, labels | `tests/database/simulated-lms.test.mjs` 8/8; `tests/contracts/simulated-lms.test.mjs` |
| B5 Simulated submission | **DONE (local E2E)** — upload through Kyu → independent GET → **Simulation confirmed** | `evidence/m3b/e2e-run.log` steps 4–5 |
| B6 Return + deadline edit | **DONE (local E2E)** — feedback shown; same item, no duplicate | `evidence/m3b/e2e-run.log` steps 6–7 |
| B7 Regression + negative paths | **DONE (local)** — both apps typecheck/lint/test/build; Kyu test:db 29/29 | `evidence/m3b/README.md` |
| Hosted acceptance | **DONE (2026-11-12)** — owner applied the migration to hosted Kyu; connect, sync, turn-in, return/feedback and deadline edit walked in the browser against hosted, with database readbacks | `evidence/m3b/README.md` (Hosted acceptance), `evidence/m3b/screens/` |

### Readiness matrix

| Capability | Local proof | Hosted / visual proof |
| --- | --- | --- |
| Teacher creates class, publishes assignment, posts material/announcement | E2E step 1 (real HTTP) | n/a (CourseBridge local by D3) |
| Student connects Kyu (PKCE, sealed tokens, state replay rejected) | E2E step 2 | Hosted: consent → "Connected — synchronized", `v1.` sealed token |
| Sync → Home / My Work / Courses / Calendar / detail data | E2E step 3 + contract test | Hosted: 5 courses, 7 assignments, 8 resources, 5 announcements; My Work, course page and detail rendered |
| Turn in through Kyu, independent readback, "Simulation confirmed", `official_state='unknown'` | E2E steps 4–5 + DB honesty constraint | Hosted: two turn-ins through Mae's SubmissionPanel; `official_state` stays `unknown` |
| Teacher feedback shown in Kyu | E2E step 6 | Hosted: "Returned · Simulation confirmed" + feedback text, 1440 and 390, light and dark |
| Deadline edit updates same Kyu item | E2E step 7 | Hosted: same item id, new `due_at`, one row per external id |
| Disconnect revokes upstream; data retained | E2E negative | Not repeated on hosted |
| Google / M2 unaffected | test:db 29/29; Google sync re-run with M3B 8/8; contracts 57/57 | Google live path unchanged (no Google code edited) |
| No Microsoft naming for simulated data | E2E snapshot scan; label helper test | Rendered: simulated items say "Teams-style Simulated LMS"; Microsoft appears only in the disclaimer and in Mae's existing real-Teams copy |

Result state: **DEMO_READY** against hosted Kyu Supabase with a local CourseBridge (D3). Remaining limits: CourseBridge has no hosted project (by design), Mae's visual sign-off is pending, and disconnect was not repeated on hosted.

## Baseline (verified 2026-11-12)

- Local checkout was on `main` `964e857`, clean except the untracked local `.claude/` launch config.
- Remote `feat/m3b-coursebridge-simulated-lms` = `804c69e` (expected checkpoint, not advanced). Local branch created at `804c69e`; `main` is its ancestor; the branch adds 7 documentation files only.
- Pre-existing unrelated working-tree change found and preserved: `AGENTS.md` is missing the auto-generated `nextjs-agent-rules` block that `HEAD` contains (not made by this session; not to be committed with M3B).
- Kyu migrations present: M1 foundation, M3A OAuth, M2 personal tasks (2), M3A read sync, M3A submission pilot. None will be edited.

## Decisions D1–D7 (implementation configuration)

Owner-gated items are marked; they are defaults for local implementation, not formal approvals.

| # | Decision | Configuration used | Owner gate |
| --- | --- | --- | --- |
| D1 | Kyu provider id | `simulated_lms`; `provider_metadata = {"mode":"simulation","style":"teams_style"}`; label **Teams-style Simulated LMS**. CourseBridge's own API identity stays `coursebridge`. | ADR-007 acceptance |
| D2 | App structure | Separate Next.js app `coursebridge/` (own package.json, config, auth, build, tests), port **3555**; Kyu stays on **3444**. No root workspace conversion. Same Next/React versions as Kyu so pnpm hard-links shared packages. | — |
| D3 | Persistence | **Target:** separate CourseBridge Supabase project (Auth, Postgres, private Storage) — creating it is a protected action. **Local implementation (now):** isolated Postgres via PGlite (already a Kyu devDependency, real Postgres incl. RLS) file-backed under ignored `coursebridge/.data/`, app-managed auth (scrypt password hashes, HttpOnly session cookie, only token hashes stored), private file storage under ignored `coursebridge/.data/storage/` served only through authorized routes. A thin DB/storage adapter keeps the hosted swap mechanical. Trade-off: local Supabase (`supabase start`) needs several GB of Docker images, not viable on this host. | Hosted project creation |
| D4 | Connection | Authorization-code + PKCE (S256), state, exact redirect match, 60 s single-use codes, hashed opaque tokens, expiry, revocation. Kyu stores tokens encrypted (existing AES-GCM helper) in `kyu_private.simulated_lms_connections`, bound to the signed-in Kyu user. Not Microsoft/Entra OAuth. | — |
| D5 | Submission files | Kyu streams the student's file to CourseBridge; file-of-record lives in CourseBridge private storage with SHA-256. Kyu keeps no permanent copy. | — |
| D6 | Local source URLs | Kyu `academic_items.source_url` stays null for non-`https://` CourseBridge URLs; the validated deep link goes in `provider_metadata.webUrl`. M1 HTTPS constraint unchanged. | — |
| D7 | Course materials | Real materials with stable ids and append-only versions; Kyu syncs metadata as `type='resource'` items and the authorized content endpoint is implemented (stream, no public URLs). No RAG/embeddings. | — |

## Contract reconciliation (B0) — `COURSEBRIDGE_API_v1.openapi.yaml` 1.0.0-draft → 1.0.1-draft

All amendments are additive or narrow corrections; no existing field changed meaning.

1. **Teacher reads** the UI needs: `GET /teacher/courses`, `GET /teacher/courses/{id}` (with roster), `GET /teacher/assignments` (filter by course/state), `GET /teacher/assignments/{id}`, `GET /teacher/materials?courseId=`, `GET /teacher/announcements?courseId=`, `PATCH /teacher/announcements/{id}`, `GET /teacher/activity`.
2. **Join by code:** `POST /api/v1/student/enrollments` with `studentSession` (CourseBridge UI only; Kyu never enrolls).
3. **Assignment schemas:** new `AssignmentBase`; `Assignment` = base + `state: published`; `TeacherAssignment` = base + `state ∈ {draft, published, archived}` + counts. Fixes the `allOf` contradiction.
4. **OAuth:** `/oauth/token` body is `oneOf` (authorization_code: code, redirect_uri, client_id, code_verifier; refresh_token: refresh_token, client_id). `/oauth/revoke` body documented (`token`, `client_id`).
5. **Files and errors:** material content = authenticated stream (200, `ETag` = SHA-256, `no-store`) or 303 for link materials, no signed public URLs; submission upload documents `400 VALIDATION_FAILED` (missing fields, empty or partial upload), `413`, `415` (extension + MIME + file signature must agree), `422 IDEMPOTENCY_CONFLICT`, `503 UNAVAILABLE` (outcome unknown → must read back). Session cookie renamed to `cb_session` to match D3 local auth.

## Work plan (B1–B7)

Follows handoff §6. Each gate ends with bounded evidence in `evidence/m3b/` and a checkpoint.

- **B1** `coursebridge/` skeleton (Next 16.4.3 / React 19.3.0), schema + RLS (`cb_*` tables from handoff §4.1 incl. `cb_material_versions`, `cb_idempotency`), app role + `SET ROLE` per request so RLS is genuinely enforced, auth, private storage, repeatable seed (NET101 / IM201 / PM101, one teacher, ≥2 students with different enrollments, dates relative to seed time), health route, RLS tests.
- **B2** Port the Claude Design prototype (teacher overview/classes/assignments/detail/materials/announcements; student classes/join/assignment/turn-in/feedback) to real authenticated pages. Dev-only account switch = real sign-out/sign-in.
- **B3** Student bearer API + teacher API + OAuth-lite per the 1.0.1 contract; idempotent multipart submission with signature validation; dev-only fault injection (`COURSEBRIDGE_FAULTS=1`). Contract tests.
- **B4** Kyu: forward-only migration `20261112120000_m3b_simulated_lms_provider.sql` (provider CHECKs + `simulated_*` columns + `official_state='unknown'` CHECK + `kyu_private.simulated_lms_connections` + sync function + snapshot extension), tested on PGlite only. Adapter `src/server/integrations/simulated-lms/*`, contracts `src/features/simulated-lms/*`, connection routes, provider-aware normalization (`live-data.ts`, `personal-tasks/client.ts` snapshot parser, `academic-store.ts`, `/api/academic-data`), Settings card, Courses materials rail, Updates.
- **B5** Simulated branch of the submission route + S05 panel: capability → upload → independent `GET /student/submissions/{id}` → **Simulation confirmed**.
- **B6** Teacher return with feedback + deadline edit → Kyu resync updates the same item.
- **B7** Negative paths, Google/M2 regression (`pnpm typecheck`, `lint`, `test`, `test:db`, `build` in both apps), desktop 1440×900 and mobile 390×844, light/dark.

## Protected actions (not taken)

Creating the CourseBridge Supabase project, deployment and PR/merge each need explicit owner approval. The hosted Kyu migration was applied by the owner on 2026-11-12. Commit and push to the M3B branch were authorized by the owner.

## Blockers

**HOST_RESOURCE_BLOCKED (2026-11-12):** drive C: had 247 MB free (931 GB total). The WSL distribution that holds this project's Linux-built dependencies (`node_modules`, SWC) then failed to start (`Wsl/CO_E_SERVER_EXEC_FAILURE`) and later hung. Without WSL neither Next.js app can run, install or build on this host, so B1–B7 cannot be executed or verified. Safe build caches were removed with owner permission (LMS `.next` 261 MB, two `*.tsbuildinfo`, one stale worktree record); free space is ~658 MB, still too little for a second app plus two dev/build caches.

**Resolved 2026-11-12:** owner freed space and restarted Windows; 8.8 GB free, WSL starts. Watch free space during builds.

## Progress log

### November 12 finalization handoff

- Local and PR #1 began at `39d95ad`. Sol remained the sole writer. The existing `AGENTS.md` edit and untracked `.claude/` directory were preserved. Read the canonical operating guides, local contracts and evidence, installed Pstack 1.21.0 router and Session pickup playbook. Continued from the final two missing regression gates and the separate owner setup. GPT-6.1 Terra at medium received only the browser tasks.
- Ran the one-time route generator in a disposable directory. All 33 generated files matched the committed handlers. Removed it and the unused `createPerson` helper. Restored a local-origin check for CourseBridge's post-login continuation and kept OAuth query values out of development logs. The E2E now sends browser Origin and closes its test resources on setup failure. See the [file-level audit](../evidence/m3b/finalization-audit.md).
- CourseBridge's first WSL HTTP run stalled on `/mnt/c`. The first Windows run failed during cold-route sync when responses took 18.7 seconds. The warmed Windows run passed 8/8 on a disposable provider data directory with the Kyu adapter and all migrations in PGlite. There were no hosted test writes. Local app health and the separate QA B connection readback then passed with the persistent provider data on port 3555. The owner's manual consent remains pending. See the [owner guide](checkpoints/M3B_OWNER_MANUAL_ACCEPTANCE.md).
- The independent source audit found a submission retry race. A focused test sent two concurrent requests with the same key and failed before the fix. The transaction now saves the student-scoped submission and the service-only idempotency record atomically. The focused test passed, followed by 18 CourseBridge tests and both Kyu suites (57 contracts and 29 database tests).
- In the second-screen follow-up, the owner completed sign-in and consent in regular Edge. Terra at medium verified reconnection, a manual sync of five classes and 20 items, the Network Topology Report PDF turn-in receipt in Kyu and the matching submission in CourseBridge. The source diff matched the previous builds and real HTTP suite. See the [checkpoint](../checkpoints/checkpoint-M3B.md).

- B1: PGlite RLS probe proved non-superuser policies enforce isolation and data persists. Schema `coursebridge/src/server/schema.sql`; `asUser` (RLS) / `asService` (auth tables only) in `db.ts`. Seed `node --conditions=react-server scripts/seed.mjs [--reset]` (server stopped) twice → idempotent; demo password generated into ignored `.env.local`, never printed. Kyu root `tsconfig.json`/`eslint.config.mjs` exclude `coursebridge/` (additive).
- Contract amendment during B3: `Capability.reason` gains `already_turned_in` (additive; the published enum had no value for a real state).
- Tests run as `pnpm --dir coursebridge test` (node --test, `--conditions=react-server`, per-file temp DB).
- B4–B7 (2026-11-12):
  - Kyu adapter `src/server/integrations/simulated-lms/*` reuses the Google AES-GCM helpers with a separate key (`SIMULATED_LMS_TOKEN_KEY`) and context string.
  - `SimulatedLmsError` extends `AcademicError`, so no Google file changed.
  - The snapshot splits simulated resources into a materials rail and announcements into Updates events, so they are never counted as work.
  - Test loader `tests/helpers/ts-paths.mjs` maps `server-only` to an empty module and `next/*` to `.js` (test-only), so the E2E can run real server modules.
  - Full root `eslint` previously ran out of memory on a git-ignored 14 MB vendored bundle in `docs/evidence/local/`; that folder is now in `globalIgnores`.
  - Kyu `node_modules` is now a Windows install (win32 lightningcss/oxide), so Kyu builds and runs with Windows Node. CourseBridge keeps its WSL install.
  - Migration SHA-256 `da64bfbc12f9484a22e01ad5c09032a4a485673e6acdd0d57907ba4eec6e8e82`.
- Hosted acceptance (2026-11-12):
  - The owner reported that the simulated turn-in panel was not Mae's. It is now her `SubmissionPanel`, driven by `useSimulatedSubmission`, with provider wording in `panel-copy.ts`. The Google wording is unchanged.
  - The CourseBridge same-origin check compared the browser `Origin` with `req.url`, which Next dev rewrites to `localhost`. Every UI write from `127.0.0.1` was rejected. It now compares against the request `Host`, with a regression test.
