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
