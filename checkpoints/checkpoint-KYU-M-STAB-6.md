# Checkpoint — KYU-M-STAB-6

- **Project and workspace** `jieuneun1999/Initial-Centralized-LMS`, worktree `.claude/worktrees/markdown-setup-check-5bd700`, branch `claude/kyu-m-stab-6`, pushed as a fast-forward to `Kyu-stabilization`.
- **Baseline** Codex integration `d757d3ddb48ee3ad48eae7d1a26cd5d4e2edb889`. The remote `Kyu-stabilization` tip before this push was `89511955`.
- **Active milestone** M-STAB-6 real-account local acceptance and functional polish.
- **Status** `DEMO_READY_WITH_EXTERNAL_BLOCKERS`.
- **Verified truth** Contracts 161/161, database 62/62, typecheck, lint and production build. Real Brian and jieunminn accounts passed Classroom sync, teacher posting, student turn-in from Kyu, teachers-only re-embedding of three lessons and a seven-turn Discrete Mathematics chat on DeepSeek. Details and open items are in the [acceptance report](../docs/acceptance/KYU_M_STAB_6_LOCAL_ACCEPTANCE.md).
- **Hosted changes made with owner approval** Kyu migrations through `20261128160000`, CourseBridge `20261128120000`, and a reset of three lesson indexes with a local backup.
- **Running locally at handoff** Kyu `:3444`, CourseBridge `:3555`, n8n `:15678`, scheduler loop. Stop the local scheduler before any hosted scheduler starts.
- **Protected gates closed** No Azure or Cloudflare deploy, no Azure n8n change, no SMTP or Google Cloud change by the agent, no merge to `main`.
- **Exact next action** Codex runs the OOP and Technopreneurship chat script and the forced-fallback case against the same local runtime, then works the open-items list in order.

## Codex continuation

- **Workspace and baseline** `LMS-kyu-stabilization` on `Kyu-stabilization`, based on the verified GitHub tip `a58d8af5646708c8258ee30b0cfa16a51146bd9b`. The original worktree retains unrelated edits.
- **Status** `VERIFYING`. The integrated build runs on the original Kyu port. Real-account release acceptance remains open.
- **Verification** `npm run test` passed 165 tests. `npm run test:db` passed 63 tests. TypeScript and the standalone production build passed. Lint passed with one existing unused-variable warning. CourseBridge passed 30 tests in the normal run. Both additional native PostgreSQL tests passed with the `react-server` condition.
- **Runtime** Kyu `127.0.0.1:3444` build `SnEI92pN8B2UKYuoX2QGS`, CourseBridge `127.0.0.1:3555`, local n8n `127.0.0.1:15678`. Verified health on all three. Active n8n version `21728036-599e-4615-a034-cfa04daee731` has Plan, DeepSeek and NVIDIA. The forced-error route was removed.
- **Real provider receipts** Brian's OOP, Technopreneurship, RIZAL and NET101 answers rendered. Plan showed the expected saved RIZAL deadline. The RIZAL PDF has three active NVIDIA 3.5 vectors and scope-checked reader access. DM's QA PDF remains suppressed. See the [continuation evidence](../docs/acceptance/KYU_M_STAB_6_LOCAL_ACCEPTANCE.md#codex-continuation).
- **Protected or open** Keep Azure and Cloudflare rollout separate. The teacher posting migration needs hosted approval and readback. Gemini fallback, the approved grade dashboard, new CourseBridge onboarding and an explicitly designated submission with teacher feedback still need live acceptance.
- **Exact next action** After approval, apply the isolated and independently reviewed teacher posting receipt migration. Verify it with the designated instructor and an authorized Classroom fixture. The integrated drawer, Plan, and the DM material row were observed on the final build.
