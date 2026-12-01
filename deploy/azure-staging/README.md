# Azure private staging

The staging VM uses native Node.js and systemd. The two apps use the existing hosted Supabase. n8n is a separate service with a private SQLite database and listens on `127.0.0.1:5678`. Kyu and CourseBridge listen on `127.0.0.1:3445` and `127.0.0.1:3555`. Keep the existing public HTTP and HTTPS deny rule in place for private testing.

## Prepare a release

1. Confirm the Azure subscription, VM identity, expected running cost, network rules, current listeners, memory and disk. Use the existing 4 GiB VM. Confirm the host key through Azure before connecting by SSH and restrict the operator key and NSG rule to the approved client IP.
2. Run `bootstrap.sh` on that VM with Azure Run Command. Use a fresh private incoming directory with a `source` subdirectory. Transfer the reviewed source archive over SSH and verify its SHA-256. Keep dependency caches, local evidence and secrets outside the archive.
3. Supply `public-build.env` with the Supabase URL, publishable key and `NEXT_PUBLIC_SITE_URL=http://127.0.0.1:3444`. Run `build.sh` as the unprivileged operator with `KYU_INCOMING` set. It builds the two apps in sequence from their lockfiles and installs the pinned n8n runtime. Add platform-specific build approvals only after reviewing the dependency that requests them.
4. Keep a protected, verified local SQLite backup of n8n with the original encryption key and configuration. Transfer only the approved Kyu workflow and the encrypted credentials it references. Keep the workflow inventory and backup private.
5. Transfer runtime inputs over SSH into `$KYU_INCOMING/private` with mode `0600`. `kyu.env`, `coursebridge.env` and `n8n.env` are systemd environment files. Preserve the existing token keys and Supabase project. Use `http://localhost:3555` as the CourseBridge origin and `http://127.0.0.1:3444` as the Kyu browser origin. Preserve the original CourseBridge origin, `http://127.0.0.1:3555`, in `SIMULATED_LMS_INDEX_ORIGIN` so sync can reuse the existing embeddings for the same provider database. Keep the matching local callback URLs. The two browser hostnames give cookies separate scopes. Use the same existing n8n encryption key to import the selected encrypted records.
6. Run `activate.sh` as root with `KYU_INCOMING` and an immutable `KYU_RELEASE` set. For the initial n8n import, also set `KYU_IMPORT_N8N=1` and supply `workflow.json` and `credentials.json` in the private incoming directory. Retain the last working release directory before switching a service. The script imports and publishes the single approved workflow, then starts the private n8n instance.
7. Run `verify.sh` on the VM. Confirm the loopback bindings, database readiness, webhook header authentication and outside network denial. Through an SSH tunnel, test with the approved QA accounts and one grounded question. Record the returned citation and the immediate retry status without saving session cookies or inference payloads in shared evidence.

## Use the private preview

Forward local TCP `3444` to the VM's `127.0.0.1:3445` and local TCP `3555` to the VM's `127.0.0.1:3555`. Bind both local ends to `127.0.0.1` and enable strict host-key checks. Open [Kyu](http://127.0.0.1:3444/home) and [CourseBridge](http://localhost:3555/login) in that browser. n8n requires no forward for Kyu to reach it.

Public HTTPS needs two separate owner-controlled names and exact, accepted redirects for Supabase, Google Classroom and CourseBridge. Review the [existing Caddy template](../final-core/Caddyfile) and proxy ownership before enabling public ingress on a shared host. Keep all three app ports private.

## Approved course knowledge

The private n8n workflow has authenticated Plan, study and embedding webhooks. Plan receives only deadline counts. The Azure knowledge timer uses the `ai-ingest` worker with `--once --sync-first`. Use the configured systemd working directory for its source, matching Node dependencies and module loader. The worker uses the Kyu service identity and root-managed settings. It discovers PDFs for approved CourseBridge courses and for published Google Classroom assignments and Material posts. Classroom discovery uses the approved account's read-only Classroom and Drive grants. The CourseBridge file-hash allowlist remains available for the existing pilot. Learn and Practice validate grounding internally and present teaching prose. Course Materials downloads check current access.

Use `nvidia/nemotron-3.5-embed-1b` with 2,048 dimensions for both Kyu and the worker. Verify query and passage vectors through the authorized n8n webhook before switching either service. Apply the additive knowledge migration first. Pause the scheduled worker during the switch, then run the new worker once with `--once --sync-first --enqueue-embedding-backfill` and resume the timer. It reuses saved chunks for authorized, unchanged PDFs and queues only sources missing the replacement space. Check current model coverage before retiring the old relay route. Keep previous indexes available for rollback while the rollout is under test. If the embedding relay is unavailable, Learn and Practice can search the current authorized indexed text by keyword. New PDFs still require successful embeddings.

## Verify the current production VM after a move

Production uses `/srv/kyu/workers-current` and `ai-ingest.mjs --once`. On `vm-kyu`, install the [production worker drop-in](../final-core/98-production-knowledge.conf) in `/etc/systemd/system/kyu-knowledge-worker.service.d/`. Check that `/etc/kyu/tutor-model.env` is the worker's final environment file, after the app environment. The drop-in clears the worker's old pilot filters. The database claim and provider file fetch still enforce current course and document access.

Reload systemd after installing the drop-in. Run `systemctl show kyu-knowledge-worker.service -p EnvironmentFiles -p UnsetEnvironment` after a release. Confirm that the timer is enabled and runs the service, and that an authorized PDF can activate an index. If transcription is enabled, verify `ffmpeg` runs with the Kyu app user's service `PATH`. The VM bootstrap installs that decoder. Test WebM audio because canonical PCM WAV can take a different code path. See the [production recovery record](../../docs/acceptance/KYU_PDF_INGESTION_PRODUCTION_RECOVERY.md).

## Roll back or stop

To roll back an app, point its `current` link to the previous compatible release under `/srv/kyu/<app>/releases/`, restore its matching environment file if it changed, restart only that unit, and verify health. To recover n8n, stop the new service before restoring its matching database and encryption key. Leave the hosted Supabase data in place.

When the test session ends, use `deallocate.sh` with `KYU_AZURE_SUBSCRIPTION`, `KYU_AZURE_RESOURCE_GROUP` and `KYU_AZURE_VM` set to the verified resource. The script checks the resulting power state. Azure can still charge for the disk and static public IP when compute is deallocated.
