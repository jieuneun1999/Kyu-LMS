# Stabilization deployment manifest

Candidate `89511955b3f1a1f8c1c4503f14587ab673d49f66`. Production Cloudflare Pages reported deployment `1ba2fac3-2eda-4610-8a0d-cf694a304883` with source `f0fe424`. Read-only Azure inspection confirmed running Kyu, CourseBridge, n8n and knowledge worker units. The candidate's `kyu-academic-sync.timer` was absent. The hosted migration ledger did not contain the four stabilization migrations.

1. In the approved staging environment, reconcile the baseline and backup of both schemas. Apply Kyu migrations `20261128090000`, `20261128100000`, `20261128110000`, then CourseBridge migration `20261128120000` and verify the ledger and preserved rows.
2. Start both candidate applications against the compatible schemas. Install and enable the academic sync service and timer. Verify their outcomes separately from the updated knowledge worker.
3. Publish the candidate workflow to private Azure n8n with existing credentials. Verify workflow identity and run the one-time embedding backfill after confirming the active model and parser versions. Handle the scheduler, n8n and knowledge rollout in the order established in the [rollout and rollback instructions](KYU_STABILIZATION_ROLLBACK.md).
4. Verify the intended HTTPS origin, Google callbacks and Supabase signup confirmation links from the application through Cloudflare. Replay the fresh-user, public refresh and provider cases in the [verification report](KYU_CODEX_INDEPENDENT_VERIFICATION.md) before promotion.

Private service endpoints, auth credentials and provider tokens are outside this manifest. These are rollout steps for a separate authorized session.

## Final functional candidate schema order

A November 29 readback showed Kyu through `20261128160000`. The four schema objects below were absent. CourseBridge's grade queries depend on their grade table, so apply the schema before restarting either candidate app.

1. Rehearse and apply the approved Kyu posting receipt `20261128170000`, enrollment registry `20261129100000`, and Google grading lease `20261129120000`.
2. Apply CourseBridge `20261129110000` to the shared project’s `coursebridge` schema. Confirm the table and row policies under the dedicated CourseBridge roles. Existing feedback and returned submissions need no backfill.
3. Configure `KYU_GOOGLE_CLASS_ENROLLMENT_KEY` as a separate server-only 32-byte key and ensure the scheduler uses that same key and version. Use the authorized loopback callback on port 3444 for real consent. Google requests roster permission only during direct join. Verify a teacher's opt-in and sync before the designated student test.
4. Verify provider readback of membership, assignment, file, grade and return status, plus student-facing Kyu sync. Re-enter a different score in native Classroom when a different assigned grade already exists. There is no approved Kyu grade workflow for externally created assignments.
5. Roll back application versions with the additive schema left in place. Disabling the server enrollment key restores the official Classroom join fallback. Return to the previous worker configuration only through the coordinated release plan. No live worker changes are included in the local checkpoint.

## M-STAB-6 continuation rollout

The hosted ledger contains all seven prior Kyu revisions through `20261128160000` and CourseBridge `20261128120000`. The local candidate adds `20261128170000_classroom_teacher_post_requests.sql`. The new Kyu teacher-post route depends on that RPC and the matching frontend request ID.

1. Confirm the exact candidate tree and both current Kyu and CourseBridge release targets. Record the live Cloudflare Pages deployment and the current n8n workflow version.
2. Rehearse the receipt migration against the current schema. After approval, apply the additive migration and verify that the service role can call the RPC. Schedule the Kyu server and matching Cloudflare assets together so stale clients do not call the new route without a request ID.
3. Validate private Azure n8n with the existing provider credentials. Confirm all three authenticated routes, NVIDIA 3.5 at 2,048 dimensions, DeepSeek primary, and a real Gemini fallback. Confirm Plan counts without sending coursework details to a model.
4. Coordinate the old Azure knowledge timer and the local due-account scheduler before enabling their replacements. Verify worker version, lease handling, and a new PDF on both provider paths. Keep the existing indexes.
5. Launch compatible CourseBridge and verify registration, join, attachment, submission, teacher feedback, and Kyu resync using a designated test assignment. Complete the teacher dashboard and grade acceptance before claiming release readiness.
6. Check Classroom and CourseBridge OAuth redirects, confirmation links, account scope, and Lecture Companion. Reuse the existing transcription configuration.
7. Roll back by restoring the prior Kyu and CourseBridge builds, matching Cloudflare assets, and previous n8n version. Keep the additive receipt table and preserve request records. Drain the new scheduler before restoring the old worker strategy.

A read-only Cloudflare check confirmed production Kyu still uses deployment `1ba2fac3-2eda-4610-8a0d-cf694a304883` at `f0fe424`. Production CourseBridge uses deployment `afe3039f-1851-4988-a0cf-366fd1aa023f` at `d48c65260a9651213b6bafa501e9612b395332b3`. This continuation did not change the hosted application or live worker definitions. See the [local acceptance report](KYU_M_STAB_6_LOCAL_ACCEPTANCE.md).
