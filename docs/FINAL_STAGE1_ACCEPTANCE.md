# Stage 1 acceptance matrix

This matrix records observed source and runtime evidence for `FINAL-CORE-CLOSEOUT`. The current branch is `codex/final-stage1-closeout` at baseline `98a40b4`. The isolated production build is `KGyMxSi7mfzMsJkJBVV0H`. The earlier architecture and catalogue checkpoints remain useful historical evidence. This matrix governs the current closeout.

| Gate | Current status | Evidence |
| --- | --- | --- |
| S1-0 Baseline | PASS | Fetched `main` matched HEAD before creating the closeout branch. Existing owner files were preserved. The normal proxy, hosted CourseBridge, n8n, and earlier hybrid build were inventoried. |
| S1-1 Responsive UI and PDF | BLOCKED_LOCAL | Home's card-width correction passed all four widths and both themes. The new mobile PDF reader rendered DSA page 2 at 390 and produced a fitted, nonblank canvas without page overflow at 360. Zoom and page navigation still require a reliable browser readback. |
| S1-2 Catalogue | BLOCKED_LOCAL | The isolated candidate showed the seven intended courses and hosted indexes. The normal 3444 proxy still serves the previous build after the earlier policy-blocked replacement. |
| S1-3 AI modes | BLOCKED_LOCAL | Eight real assistant HTTP cases and seven protected lesson hashes passed on the revised candidate. Each subject returned a visible Learn answer across the last two builds, and Networking's final-build citation click matched the exact PDF. Full per-course citation and visible Practice, Feedback and Plan replay remain incomplete. |
| S1-4 Student flows | BLOCKED_LOCAL | Auth, Kyu browser task lifecycle, hosted task and RLS, local Google contract, scoped CourseBridge logout, and disposable CourseBridge HTTP E2E passed. The full upload and retry matrix in Kyu's browser remains unverified. The disposable browser upload retry timed out on navigation. |
| S1-5 Cloudflare A | PASS | Final candidate passed 84 asset hashes, HTTP cache and privacy checks, and an Edge asset outage and recovery. The 126-file package is within Free limits. |
| S1-6 Node package | BLOCKED_LOCAL | The final Windows package contains both exact standalones and the CourseBridge CA, with no environment files. Linux execution timed out before Caddy, systemd and capacity rehearsal. |
| S1-7 Security | BLOCKED_LOCAL | Scoped task isolation, all seven anonymous PDF denials, archived source denial, cross-student course and citation denial, and webhook Header Auth passed. n8n accepted a readiness request through its Ethernet interface. The launcher now detects and rejects an existing non-loopback bind without stopping the instance. |
| S1-8 Regression | PASS | Serial Kyu contracts passed 85 of 85, with 32 tracked database checks, 21 CourseBridge default tests and two native cases passing in their own runner. Current production builds exited 0. Typecheck, focused lint and private-value scan passed. Runtime closure gaps are recorded in their respective gates. |
| S1-9 Walkthrough | BLOCKED_LOCAL | Terra observed sign-in, catalogue navigation, task lifecycle, Learn and citations in isolated Edge. The complete upload and mobile-reader walkthrough is still unverified. |
| Public deployment | EXTERNAL_DEPLOYMENT_GATE | The [handoff](FINAL_STAGE1_CLOUDFLARE_AZURE_HANDOFF.md) holds the future HTTPS, OAuth, email, publication and infrastructure sequence. |
| Static client and Workers | DEFERRED_NOT_REQUIRED | Architecture A remains selected. |

The [local E2E record](FINAL_STAGE1_LOCAL_E2E.md) lists commands, observed results, and current browser coverage.
