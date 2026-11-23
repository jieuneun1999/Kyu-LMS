# Kyu defense readiness report · November 24, 2026

**Verdict: `DEFENSE_DEMO_BLOCKED`.** The academic workspace, automatic PDF indexing and the course tutor passed through the deployed app, with real providers. The Lecture Companion, Google Meet, two-student Realtime, recording summary and CourseBridge submission flows have no browser evidence on the current build. They need one owner-assisted live session, described in the [runbook](KYU_DEMO_RUNBOOK.md#owner-assisted-acceptance-session). No known application-side P0 remains.

## Part A · Source

| Item | Value |
|---|---|
| GitHub `main` at start | `aff9f97f12a6b92ab4bc1b1ca0b1ecce22e3efad` |
| Tested source | `aff9f97` plus `0cd58f4` (n8n retry) and `ca18427` (Home chips) |
| Azure Kyu at start | `9671b4a-azure-tutor-relay-retry`. Its source matched `aff9f97` file for file (app, worker, lockfiles) |
| Azure Kyu now | `ca18427-azure-stage-20261124-defense`, build `sfXLWu3GIDfeQOZPLoOf9`. Source is the `aff9f97`-equivalent tree plus `ca18427` |
| Azure CourseBridge | `9671b4a-azure-tutor-nemotron35-e34b259`, source equal to `aff9f97` |
| Live n8n | Workflow `MAnq0u2Xp08IrrXr`, equal to `n8n/kyu-ai-assistant.json` at `0cd58f4`. The pre-change export is kept on the VM |
| Hosted migrations | Ledger ends at `20261124100000`. `20261123220000` is present and nothing was rerun |

## Part B · Results

The [E2E matrix](KYU_DEFENSE_E2E_MATRIX.md) holds every row.

| Area | Result | Evidence level |
|---|---|---|
| Authentication and account separation | PARTIAL. Student and teacher sessions are separate. Anonymous access is denied (401) | browser, integration |
| Google Classroom | PASS for teacher publication, automatic PDF discovery and student PDF delivery | browser, integration |
| CourseBridge | Course content and tutoring PASS. Submission, receipt and feedback NOT RUN on this build | browser |
| My Work, Plan | Plan PASS with real saved deadlines. My Work table not re-walked | browser |
| AI Learn | PASS on Classroom (including the new PDF) and CourseBridge | browser |
| AI Practice | PASS on CourseBridge. The Classroom failure before the fix was not rerun | browser |
| AI Plan | PASS | browser |
| Automatic PDF indexing | PASS. Published at 19:11:51, indexed at 19:14:38 UTC, no manual sync, no duplicate after two later runs | integration |
| NVIDIA embeddings | PASS. Nemotron 3.5, 2048 dimensions, unit-norm vectors | integration |
| Private documents | PASS for exact bytes to the enrolled student and anonymous 401. Unenrolled-student denial NOT RUN live | browser, integration |
| Lecture publishing and recording history | Earlier build only (physical run Nov 23) | prior build |
| Google Meet | NOT RUN | – |
| Physical microphone | Earlier build only. The final clip 0.09 s after the deadline saved | prior build |
| Resume and final-clip settlement | Isolated tests and the earlier physical run | unit, prior build |
| Two-student Realtime | NOT RUN in browser. RLS verified in SQL | integration |
| Notes and bookmarks | Isolated RLS tests only | unit |
| Gemini recording summary | NOT RUN. The lecture AI flag is off on staging | – |
| Mobile and responsive UI | PARTIAL. 390, 375 and 360 px checked on Nov 23. Full width and theme matrix not run | browser (prior) |

## Part C · Failures fixed

1. **Intermittent study 503s (P1).**
   - **Root cause.** Reproduced against n8n directly. Gemini stalled until the 18 s node timeout on about half of the realistic prompts. Gemma was then left with under 2 s and returned 503 or timed out. Rate limits were ruled out: a 429 stops at the primary step, and every failure was in the fallback.
   - **Change** (`n8n/kyu-ai-assistant.json`, `n8n/kyu-study-google.mjs`). Each Gemini attempt now gets 9 s, a stalled attempt is retried once, and Gemma is the last attempt within the same 34 s deadline.
   - **Test added.** `mai-google-workflow.test.mjs` "a stalled Gemini attempt is retried once before Gemma".
   - **Before and after.** Direct probes went from 2 of 4 failing to 12 of 13 succeeding, with the retry used 7 times. UI requests after the fix: 5 of 5 succeeded.
   - **Staging.** Deployed to the live n8n and read back.
2. **Home chips unreadable on desktop (P2).**
   - **Root cause.** The date watermark sat under translucent chips, leaving white text on white.
   - **Change.** `src/app/(student)/home/page.tsx` gives the chip group a solid backing.
   - **Staging.** Deployed as `ca18427`, verified readable after activation.
3. **SSH tunnel loss (environment).**
   - **Root cause.** The owner's public IP changed, so the firewall and both keys rejected the new address.
   - **Change.** With owner approval, added the new /32 to the SSH rule and to both forwarding-only keys. Added a separate restricted Claude key. Codex's key is unchanged.

## Part D · Remaining issues

See [open blockers](KYU_OPEN_BLOCKERS.md).

## Part E · Cloudflare split

Not started, per the run packet: functional acceptance has not passed. Kyu's `scripts/package-cloudflare-assets.mjs` and `scripts/verify-cloudflare-assets.mjs` exist. CourseBridge needs its own asset-only packaging. Public origins need two owner-controlled HTTPS hostnames. Azure has no DNS zone, and the Google OAuth client has no authorized domain, so that is an owner decision before any ingress change.

## Part F · Verdict

`DEFENSE_DEMO_BLOCKED`. The smallest next action is the owner-assisted session in the runbook: Lecture Companion with a physical microphone, Meet admission, two student browsers plus an outsider, summary with the lecture AI flag on, and one CourseBridge submission. If those pass, the expected verdict is `DEFENSE_DEMO_READY_WITH_DOCUMENTED_EXTERNAL_RISKS`, because Gemini availability from Australia East is externally variable.
