# Checkpoint for STAGE3-MAIN-SAVE

## Identity and status

- Kyu Academic Hub, canonical `LMS` checkout on local `main`, November 19, 2026, Asia/Manila.
- Baseline `4a8f76db4eb66bab9ae893c27c9307516369313b`. Stage 2 source `b599fdf1bfdf8a08b0824c5448df19bc32521b6d`. The containing commit identifies the saved tree.
- Stage 3 Lecture Companion remains `STAGE3_PARTIAL_WITH_BLOCKERS`. The saved slice includes teacher signup, scoped Teaching, the Classroom reconnect repair, and the lecture migration and UI that Teaching uses.

## Execution and evidence

- Codex was the single writer. Pstack 1.21.0 Feature guided implementation. Pause safely guided the save, with the AI Engineering OS checkpoint protocol and the fresh verification check. Terra 6.1 medium drove Edge. An independent source review checked the RLS boundary and the raw exact OAuth callback requirement.
- The main-save run passed TypeScript and 94 contracts. The existing database suite plus `tests/database/lecture-companion.test.mjs` passed 37 assertions in isolated PostgreSQL. The raw results are `main-save-typecheck.log`, `main-save-contracts.log`, and `main-save-database.log` under ignored `docs/evidence/local/stage3/`.
- The verified Stage 3 build `Ps8NhzVCPLMg0Dog11duK` runs on `http://127.0.0.1:3444`. Edge showed Teacher account, Teaching, Discrete Mathematics, and Add Lecture. Authenticated HTTP verified that the student remained unable to publish. The teacher's Classroom grant is read-only. Hosted readback confirmed one active instructor and the primary student in one Discrete Mathematics lecture scope.
- The [pilot record](../docs/checkpoints/STAGE3_LECTURE_OWNER_ACTION.md) has the browser, provider, and hosted grant receipts. The [verification guide](../docs/STAGE3_LECTURE_LOCAL_E2E.md) explains the isolated tests and their limits.

## Boundaries and recovery

- The owner authorized the local `main` commit. Hosted acceptance, deployment, and remote publication remain outside this save. Credentials, account mappings, Meet URLs, and raw browser receipts stay in the ignored local evidence.
- The prior Classroom link was expired and belonged to a different Google identity. The verified account now connects using the existing registered callback. The explicit packaged-loopback opt-in defaults off and applies only to the exact local origin and callback.
- General teacher coursework sync is pending. Hosted microphone and Realtime acceptance, second-student participation, and full lecture delivery still need a live pass. The earlier isolated transcription and summary checks cover their own recorded scope.

## Resume

Renew and sync the second approved student's Classroom connection on the regular Kyu origin. Verify that Discrete Mathematics appears in that student's own workspace before resuming the two-student hosted lecture acceptance. Start with [state.md](../state.md), the [Stage 3 plan](../docs/STAGE3_LECTURE_INTEGRATION_PLAN.md), and the [security handoff](../docs/STAGE3_LECTURE_SECURITY_AND_RLS.md). The pilot record has the local launcher and rollback path.
