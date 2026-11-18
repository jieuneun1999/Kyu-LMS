# Free-tier budget

The hybrid candidate uses zero Pages Functions, Worker invocations, Worker CPU time and Worker subrequests. Pages receives browser assets. Node handles application traffic and n8n calls. The local manifest is the source for per-release size.

| Limit | Measured or estimated use | Published Free allowance |
| --- | --- | --- |
| Pages assets | 97 files, including 80 current build assets, 15 assets retained from the preceding build and two Pages control files | 20,000 files per project |
| Largest asset | 241,720 bytes, about 0.23 MiB | 25 MiB per file |
| Total payload | 2,301,489 bytes for the cleaned package and retained rollback assets | Check cumulative file count when retaining builds |
| Build frequency | Plan for 30 release builds/month if using Pages build integration | 500/month, one concurrent build, 20 minutes per build |
| Pages asset requests | At most 8,000 initial requests for 100 cold sessions fetching all 80 assets. Browser caching reduces repeated fetches. | Free and unlimited for static requests |
| Worker runtime | Zero dynamic requests in A. C has no passing dynamic trace from which to estimate CPU or subrequests. | 100,000 requests/day, 10 ms CPU/invocation, 128 MB, 50 subrequests/request |

The manifest for build `Q-0E9JruS_yBYyWSbNI-9` and `scripts/verify-cloudflare-assets.mjs --direct-candidate` establish the current package budget and hashes. Recheck counts and largest asset for each build. The packager rejects oversized files, over-limit trees, symlinks and immutable filename collisions.

Use 100 daily sessions × 20 app requests as an initial 2,000 requests/day **Node** budget. Track authenticated request latency, model calls, Supabase disk/egress, connection count and storage separately. Concurrent large uploads and AI timeouts govern host sizing more than the average daily request count. Verify current provider and Azure quotas before an authorized release.

[Pages limits](https://developers.cloudflare.com/pages/platform/limits/) · [Pages pricing](https://developers.cloudflare.com/pages/functions/pricing/) · [Workers limits](https://developers.cloudflare.com/workers/platform/limits/)
