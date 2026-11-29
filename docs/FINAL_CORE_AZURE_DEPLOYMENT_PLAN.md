# Future Kyu Node host

Run Kyu, CourseBridge and n8n as separate processes on one Linux VM. Use the existing hosted Supabase for durable academic data, private objects and vectors. The service and proxy templates are in [deploy/final-core](../deploy/final-core/).

```mermaid
flowchart LR
  Browser -->|JS CSS fonts| Pages[Cloudflare Pages]
  Browser -->|HTTPS app and LMS hosts| Proxy[Caddy]
  Proxy -->|3445| Kyu
  Proxy -->|3555| CB[CourseBridge]
  Kyu -->|5678 loopback| n8n
  n8n --> Models[NVIDIA and Gemini]
  Kyu --> Supabase
  CB --> Supabase
```

## Build and prepare the release

Use Node 22 on Linux of the same CPU architecture as the VM. Install from both lockfiles with the declared pnpm version using `pnpm install --frozen-lockfile` in each app. Build off the demo VM if the build peak exceeds its available memory. Match Node major, native dependency architecture and Linux libc.

1. Set Kyu's build-time `NEXT_PUBLIC_SITE_URL=https://app.example.com`, Supabase URL and publishable key. Set `KYU_BUILD_TARGET=cf-local` and `KYU_ASSET_ORIGIN=https://assets.example.com` for the CDN candidate. Run `pnpm build` and `node scripts/package-cloudflare-assets.mjs`. Build CourseBridge with `pnpm build` from its own directory and its HTTPS public URL.
2. Run `node scripts/stage-final-core-node.mjs` from the repository after both builds. It creates a fresh private staging tree under ignored `build/`, selects the matching static and public directories, and excludes generated `.env` copies from standalone output. Preserve the CourseBridge CA file and configured path. Inspect and scan the staged server package before distributing it to the private host. Keep environment files on the host.
3. Supply required settings from both examples under `/etc/kyu/`, readable by root and the appropriate service only. Give Kyu port 3445 and CourseBridge port 3555. Keep CourseBridge's restricted database identity and project CA and the two private Storage buckets. Set its backend to Supabase. Follow [the existing migration record](FINAL_CORE_COURSEBRIDGE_MIGRATION.md) for roles and storage. Existing migration ledgers must remain authoritative.
4. Pin n8n 2.22.6, the installed local version, under `/srv/kyu/n8n` with a locked package manifest. Verify workflow compatibility during the Linux rehearsal. Import the reviewed workflow and bind native encrypted NVIDIA/Gemini credentials through n8n during the authorized handoff. Retain the persistent n8n DB and its encryption key together in a protected backup. Set `N8N_ENCRYPTION_KEY` in the host-only environment and bind the webhook credential in both Kyu and n8n. Keep listener port 5678 loopback-only and use an authorized SSH tunnel for editor access.
5. After provisioning is authorized, set `KYU_HOST` and `COURSEBRIDGE_HOST` in the Caddy service environment. Run `caddy validate --config Caddyfile --adapter caddyfile` with those same values and check the units with `systemd-analyze verify`. Place reviewed releases behind `/srv/kyu/{kyu,coursebridge}/current`, start the two `kyu-app@` instances and n8n, then check readiness and exact loopback listeners with `ss -ltn` before enabling ingress. The proxy allows 11 MiB for multipart overhead while application file limits remain 10 MiB. Its 65-second upstream response deadline covers Kyu's 50-second model request limit. Keep SSH restricted and expose only HTTPS and the HTTP endpoint needed for certificate issuance/redirect.

## Public origins and first release

Carry over the approved server-only `KYU_HIDDEN_COURSES` mapping when deploying against the existing Supabase project. Confirm that the seven course records and active vectors remain accessible to the intended student before the first catalogue smoke test. See the [catalogue checkpoint](checkpoints/FINAL_CORE_SUBJECT_CATALOGUE.md).

| Control | Required registration or check |
| --- | --- |
| Kyu site | `https://app.example.com` in runtime and build. Host-only Secure cookies, SameSite policy, exact origins for writes and safe post-auth destinations. |
| Supabase Auth | Exact app origin and the deployed `/auth/callback?next=/connect` and `/auth/callback?next=/update-password` destinations used by the app. Verify delivered confirmation/reset and refresh on the actual host. |
| Google Classroom | `https://app.example.com/api/connections/google/callback` on the existing OAuth client after approval. Verify test user, existing scopes, state, PKCE and read sync. |
| CourseBridge | `https://lms.example.com` public URL and Kyu's exact `https://app.example.com/api/connections/simulated-lms/callback` on its OAuth client. |
| Static origin | `https://assets.example.com` serves only the audited Pages directory. Public asset CORS permits font/script loads without credentials. |
| Proxy | TLS verification to origin if Cloudflare proxies either app, bypass cache for both app hosts, overwrite forwarding host/scheme, omit query-bearing access logs. |

Publish the immutable asset set first, then switch Node releases. Verify TLS, logins and refresh, provider sync, receipt and upload, a grounded answer with its exact private citation, and anonymous denial. Restart one service at a time and repeat health and persistence checks. If smoke checks fail, pause writes, point each app back to the last compatible release and retain both releases' CDN assets. For CDN loss, use a prebuilt same-origin candidate. Do not rewind Supabase or restore stale local CourseBridge data.

Start evaluation at 2 vCPU and 8 GiB RAM, such as Standard_B2s_v2, with 32 GiB persistent disk as a planning floor. A Windows spot sample measured working sets of roughly 101 MiB for Kyu, 69 MiB for CourseBridge and 314 MiB for starting n8n. This is an idle/startup baseline. Measure peak RSS under concurrent uploads and assistant requests, logs and n8n retention, two retained releases, and Ubuntu overhead before sizing the VM. Monitor CPU credits, memory, disk headroom, database connections and outbound usage. Check regional pricing and quota before provisioning, then deallocate when idle and check continuing disk/IP charges. [Azure sizes](https://learn.microsoft.com/en-us/azure/virtual-machines/sizes/general-purpose/bsv2-series) · [n8n encryption key](https://docs.n8n.io/deploy/host-n8n/configure-n8n/basic-configuration/configuration-examples/set-a-custom-encryption-key/)

## Google Classroom push notifications (set up Nov 29)

Google Cloud project `ascendant-pixel-514208-e5` (Kyu Dev) is ready. It was created with gcloud and read back on Nov 29:

- The topic `projects/ascendant-pixel-514208-e5/topics/kyu-classroom` has `classroom-notifications@system.gserviceaccount.com` as Pub/Sub Publisher.
- The push service account `kyu-pubsub-push@ascendant-pixel-514208-e5.iam.gserviceaccount.com` has no project roles. The Pub/Sub service agent `service-451688859797@gcp-sa-pubsub.iam.gserviceaccount.com` holds Token Creator on it.
- The push subscription `kyu-classroom-push` posts to `https://kyu-academic-hub.pages.dev/api/connections/google/changed` with an OIDC token for that audience. Its ack deadline is 20 s, it retains messages for 1 day and never expires, and it retries after 10 s up to 600 s.

At Azure rollout:

1. Set these Kyu app settings. None of them is a secret.
   - `KYU_CLASSROOM_PUSH_TOPIC=projects/ascendant-pixel-514208-e5/topics/kyu-classroom`
   - `KYU_PUBSUB_PUSH_AUDIENCE=https://kyu-academic-hub.pages.dev/api/connections/google/changed`
   - `KYU_PUBSUB_PUSH_SERVICE_ACCOUNT=kyu-pubsub-push@ascendant-pixel-514208-e5.iam.gserviceaccount.com`
2. In Google Auth Platform, under Data access, add `https://www.googleapis.com/auth/classroom.push-notifications`. gcloud cannot do this step.
3. Make sure Cloudflare passes `POST /api/connections/google/changed` and its `Authorization` header to the Azure app.
4. Each Google user reconnects once to grant the scope. Their next sync then registers their courses.
5. Check the result. `classroom_push_registrations` gains rows. A new Classroom assignment marks the course's accounts due within seconds. The subscription's unacked message count stays near zero.

Until then, Google publishes nothing, because no course is registered without the scope and the settings.
