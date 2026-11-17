# Checkpoint — M-AI main save

## Identity and authorization

- **Date:** November 17, 2026, Asia/Manila.
- **Workspace:** `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS`.
- **Source baseline:** `codex/mai-nvidia-rag` at `035ebc05bc709b08d4dea4d1cf5748a7b348bf63`, plus the scoped working changes.
- **Fetched destination baseline:** `origin/main` at `786ba95`; local `main` already contains `2ab59b6`. Both earlier AI commits are retained when main moves forward.
- **Owner instruction:** Commit this progress to GitHub main. This authorizes the scoped commit, fast-forward integration and normal push. It does not authorize deployment, activation, new inference, credential changes or history rewriting.
- **Execution owner:** One writer. No new agents, worktrees or runtime changes are needed for this save.

## Scope and method

Save the Gemini/n8n assistant, native-credential embedding relay, shared deadline and signed prior-turn context, course-selection/retry fixes, scoped generation prompt, complete citation handling, CourseBridge test-build isolation, regression tests, inactive credential-free workflow export, startup script and evidence summaries.

Keep the pre-existing `AGENTS.md` and `.claude/` changes local. Credentials, local configuration, database files and raw evidence remain ignored. Use an exact path allowlist for staging; do not stage the whole workspace.

Loaded the canonical Manual, Workflow, Routing and Craft sections, installed Pstack 1.21.0 router, complete Shipping playbook and Deslop instructions. The Shipping route is adapted to the owner's direct progress save: there is no PR stack to arm or squash. Preserve ancestry, verify the exact tested source, review the bounded diff, commit the allowlisted paths, fast-forward local main, push normally, and compare the remote main hash with the local commit. The existing independent source review is preserved because the 360-file exercised source manifest has no drift. This save does not upgrade milestone acceptance.

## Evidence and remaining gates

The November 15 [assistant acceptance](../docs/checkpoints/M_AI_GEMINI_FINAL_ACCEPTANCE.md) records the real seven-case drawer test, live provider calls, hosted 105-vector index and 21-question retrieval evaluation. Browser sessions, service health and provider quota are historical observations and were not rechecked for this Git save.

Fresh deterministic checks and the private-output scan are recorded under ignored `docs/evidence/local/m-ai/gemini/main-save-*.log`. Initial preflight matched all 360 previously tested manifest entries byte-for-byte. The only subsequent code-file cleanup removed a surplus blank line at the end of `n8n/kyu-study-google.mjs`; its exported functions are unchanged and its workflow-contract checks were repeated. The prior production build remains evidence for that behavior; no new build or hosted inference is needed solely to save it.

Fresh November 17 results: 75 contract tests, 31 database tests, TypeScript and full lint passed with exit 0. The repeated five workflow-contract checks passed after the whitespace cleanup. The private-output scan checked 401 files against five server-secret values with zero findings. The staged and outgoing committed diffs also passed the private-value scan, and the 26-file staged diff passed whitespace checks.

M-AI remains **VERIFYING**. PDF visual page rendering, mobile/dark acceptance, working Gemma fallback, broader hosted CourseBridge cutover and real private academic inference are not closed by publication. The code and verification checkpoint are being saved as progress, not released as production-ready.

## Resume

Use main and the containing commit as the saved source identity. Confirm important publication effects from Git remote readback, retained locally in `main-save-publication.json`. Continue with the remaining visual PDF acceptance before promoting the full milestone to DEMO_READY.
