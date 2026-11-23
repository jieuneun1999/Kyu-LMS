# Kyu Azure staging receipts · November 24, 2026

All readbacks came from `az vm run-command` on the existing VM `vm-bri-aiops-n8n-ae` (Australia East, Standard_B2als_v2, 4 GiB) or from hosted Supabase SQL. No secrets were printed. Raw logs stay in the ignored evidence directory.

| Receipt | Value |
|---|---|
| Kyu release (before) | `releases/9671b4a-azure-tutor-relay-retry`, source equal to `aff9f97` across 313 files (the two n8n copies in that build folder differ, but the live workflow is the authority) |
| Kyu release (now) | `releases/ca18427-azure-stage-20261124-defense`, `BUILD_ID` `sfXLWu3GIDfeQOZPLoOf9`, health 200, sign-in 200 |
| CourseBridge release | `releases/9671b4a-azure-tutor-nemotron35-e34b259`, active |
| n8n | 2.22.6, workflow `MAnq0u2Xp08IrrXr` active, 21 nodes, `versionId` `196ae213-cf4c-435b-83a5-2239ecc49bfd`. Backup at `/var/lib/kyu-n8n/.retry-20261123181118/backup.json` |
| n8n settings | `N8N_CONCURRENCY_PRODUCTION_LIMIT=2`, execution saving disabled, 35 s workflow timeout |
| Knowledge worker | `kyu-knowledge-worker.timer` active (30 s after boot, then 2 min after each run). Runs succeeded at 19:14:38, 19:17:31 and 19:20:19 UTC |
| Runtime flags | `KYU_AI_KNOWLEDGE_ENABLED=true`, `KYU_LECTURE_STT_ENABLED=false`, `KYU_LECTURE_AI_ENABLED=false`, `NVIDIA_EMBEDDING_MODEL=nvidia/nemotron-3.5-embed-1b` |
| Resources at start | 1.6 GiB available memory, load 0.04, disk 48 % used |
| Hosted migrations | latest four: `20261118170000`, `20261123190000`, `20261123220000`, `20261124100000` |
| Knowledge spaces | Nemotron 3.5: 3 Classroom sources (65 chunks), 14 CourseBridge sources (162 chunks), plus the new QA PDF. The Nemotron 3 rows are retained |
| New QA PDF | source `29f6913a-ab12-49b5-a3ac-3dcb36a15b7e`, hash `ef53e95448a2c12c42d790638452ff6a6d9c0464a80696a010a64d029be79efd`, 5 chunks, 312 tokens, one active space |
| Generation probes | before the fix 2 of 4 failed (19–20 s, fallback). After the fix 12 of 13 succeeded (1.4–13.3 s) |
| SSH access | NSG rule `Allow-Kyu-Staging-SSH` allows only the owner's two home addresses (/32 each). Keys `kyu-azure-staging` (Codex) and `kyu-staging-claude` are forwarding-only to `127.0.0.1:3445` and `:3555` |
