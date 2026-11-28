# Checkpoint — KYU-COURSEBRIDGE-FINAL

- **Project and workspace** `jieuneun1999/Initial-Centralized-LMS`, worktree `.claude/worktrees/markdown-setup-check-5bd700`, branch `claude/kyu-m-stab-6`, fast-forwarded to `Kyu-stabilization`.
- **Baseline** `d30f173728ad1c7138b83717e52d3b1d6ebb16c1`.
- **Active milestone** CourseBridge seamless onboarding, enrollment from Kyu and final integration.
- **Status** `COURSEBRIDGE_LOCAL_E2E_VERIFIED`.
- **Verified truth** Journeys A through F, the error cases and the empty state passed in a real browser against hosted Supabase. Kyu contracts 173/173, database 63/63 and lecture 6/6 plus 5/5 pass. CourseBridge tests show 34 passing, 2 skipped (no native PostgreSQL) and 0 failing. Both production builds pass. Details are in the [acceptance report](../docs/acceptance/KYU_COURSEBRIDGE_FINAL_ACCEPTANCE.md).
- **Hosted changes** No migration. Test content created in CourseBridge: class `KYU-CB-ACC` (code `97MCB3`) with one assignment, one announcement and one material, and students Kyu Onboard C, D and E. Brian's existing grant was upgraded through consent to include `enrollments.write`.
- **Running locally** Kyu `:3444`, CourseBridge `:3555`, n8n `:15678`, the scheduler loop.
- **Protected gates closed** No deploy, no hosted migration, no SMTP, Google or n8n change, no merge to `main`, no catalogue cleanup.
- **Handoff** [Codex handoff](../docs/acceptance/KYU_CODEX_HANDOFF_2026-11-29.md) with the run guide, verification commands and work packets P1 to P6.
- **Exact next action** Codex runs P1 (the new-account check on `/connect` with the owner), then P2 (catalogue cleanup) and P3 (final AI assistant acceptance). Before Azure rollout, apply `20261128170000` for Classroom teacher posting and deploy CourseBridge and Kyu together.
