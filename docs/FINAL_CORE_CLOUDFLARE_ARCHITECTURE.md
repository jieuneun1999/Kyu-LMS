# Cloudflare delivery decision

Choose **A**, with the existing Kyu server handling pages, authentication, Server Actions, API calls, OAuth and private PDFs from the application origin. Cloudflare Pages serves the matching build's public JS, CSS and fonts. CourseBridge remains an independent Node application with hosted Supabase persistence.

The [Stage 1 handoff](FINAL_STAGE1_CLOUDFLARE_AZURE_HANDOFF.md) records the current package. Architecture B and C are `DEFERRED_NOT_REQUIRED_FOR_STAGE1`.

| Candidate | Executable evidence | Decision |
| --- | --- | --- |
| A. Standalone Node with separate asset origin | The production candidate loaded JS/CSS/fonts across the separate origin with no asset failures or hydration errors in the checkpoint browser run. The HTTP harness verifies exact bytes, immutable headers, denial of private paths and no-store application responses. | Selected. Preserves the App Router, authentication and Mae's UI with a small configuration and packaging change. |
| B. Static client with existing API | An isolated experiment verified identity, refresh, scratch-task recovery and cleanup, and a CourseBridge route through the same origin. See the E2E record for assistant coverage. | The experiment stays local. A full migration would need to cover the existing auth, student page and API contracts. |
| C. Full Next.js on Workers | Both prior Windows OpenNext builds packaged successfully, then returned 500 in local workerd. The current Ubuntu-only WSL probe timed out before Node detection. See the E2E record for the fresh replay result. | Keep the adapter probe reproducible. Linux runtime behavior and Workers CPU headroom remain unverified. |

## Reproduce the chosen path

Set `KYU_BUILD_TARGET=cf-local` and `KYU_ASSET_ORIGIN=http://127.0.0.1:3446` for the local production build, then run `pnpm build` and `node scripts/package-cloudflare-assets.mjs`. Start the packaged assets with `node scripts/serve-cloudflare-assets.mjs`, Kyu with `node scripts/run-local-production.mjs kyu --cf-local --behind-local-proxy`, and the fixed reverse proxy with `node scripts/run-local-origin.mjs`. Start CourseBridge with `node scripts/run-local-production.mjs coursebridge`. The existing local n8n launcher is `scripts/start-n8n-local.ps1`.

Run `node scripts/verify-cloudflare-assets.mjs` when the normal proxy points to the CDN build. Use `--direct-candidate` to test port 3445 while port 3444 retains the same-origin fallback. Inspect the manifest beside the Pages directory. A later approved Pages upload uses only `build/cloudflare/kyu/pages`. Serve the exact immutable set before switching the Node release. Keep the preceding asset set available for rollback and old tabs. Switching off the CDN requires a build without `KYU_ASSET_ORIGIN` so HTML and lazy chunks both use the application origin.

The full static split would need explicit contracts for server-rendered auth redirects, email callback handling, session refresh, account-switch isolation, form actions and secure first-party connection state. Keep password-reset and provider callbacks on the app origin. The asset and API proxy used in the proof does not migrate those contracts.

For C, use Linux with Node and both lockfiles. Keep `src/proxy.ts` and existing middleware contracts. Build using the installed OpenNext CLI and run `node scripts/verify-cloudflare-local.mjs kyu` and the corresponding CourseBridge command. The harness runs local workerd and records fixed diagnostics and response statuses.

Only framework static output belongs in the CDN tree. The public path may be cached immutably and supports CORS without credentials. Kyu's application origin serves session HTML, RSC, actions, redirects, private API data and PDFs. Use an explicit cache bypass on app/LMS hosts if Cloudflare proxies them. See the [future topology and rollback](FINAL_CORE_AZURE_DEPLOYMENT_PLAN.md).
