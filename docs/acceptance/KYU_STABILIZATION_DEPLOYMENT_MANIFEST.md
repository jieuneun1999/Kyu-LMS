# Stabilization deployment manifest

Candidate `89511955b3f1a1f8c1c4503f14587ab673d49f66`. Production Cloudflare Pages reported deployment `1ba2fac3-2eda-4610-8a0d-cf694a304883` with source `f0fe424`. Read-only Azure inspection confirmed running Kyu, CourseBridge, n8n and knowledge worker units. The candidate's `kyu-academic-sync.timer` was absent. The hosted migration ledger did not contain the four stabilization migrations.

1. In the approved staging environment, reconcile the baseline and backup of both schemas. Apply Kyu migrations `20261128090000`, `20261128100000`, `20261128110000`, then CourseBridge migration `20261128120000` and verify the ledger and preserved rows.
2. Start both candidate applications against the compatible schemas. Install and enable the academic sync service and timer. Verify their outcomes separately from the updated knowledge worker.
3. Publish the candidate workflow to private Azure n8n with existing credentials. Verify workflow identity and run the one-time embedding backfill after confirming the active model and parser versions. Handle the scheduler, n8n and knowledge rollout in the order established in the [rollout and rollback instructions](KYU_STABILIZATION_ROLLBACK.md).
4. Verify the intended HTTPS origin, Google callbacks and Supabase signup confirmation links from the application through Cloudflare. Replay the fresh-user, public refresh and provider cases in the [verification report](KYU_CODEX_INDEPENDENT_VERIFICATION.md) before promotion.

Private service endpoints, auth credentials and provider tokens are outside this manifest. These are rollout steps for a separate authorized session.
