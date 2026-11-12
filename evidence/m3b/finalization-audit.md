# M3B finalization audit

Local and GitHub PR #1 started at `39d95adff2dce8344e201a6e9bb067a09a04390a`. `main` was `964e857c0440ed99eb0be9a5ac7a1b47b6d5f309`. The worktree already had a local change to `AGENTS.md` and an ignored-for-publication `.claude/` directory. These were kept outside this review.

| File and symbol | Evidence and disposition |
| --- | --- |
| `coursebridge/scripts/gen-routes.mjs`, `routes` and write loop | Ran the generator in a new temporary directory. All 33 outputs matched the committed route handlers byte for byte after normalizing Windows line endings. The script described itself as one-time scaffolding and had no callers. Removed it. |
| `coursebridge/src/server/auth.ts`, `createPerson` | No imports, calls, or route consumer. The independent seed implements its own transactional provisioning and the app uses `authenticate`, `startSession`, `currentPerson` and `endSession`. Removed the unused provisioning function and its import. |
| `coursebridge/src/app/api` and `oauth` route handlers | Next.js file-based entry points. The OpenAPI contract covers public provider operations. The UI calls the session submission, enrollment, join-code, material download and teacher file routes. Retained these handlers. |
| `src/components/organisms/submission-panel.tsx`, `useSimulatedSubmission`, `panel-copy.ts` | The assignment route uses the shared panel for both providers. The previous standalone simulated panel was already removed at the baseline. Kept the shared controls, copy and Google behavior. |
| `coursebridge/package.json` | Next, React, PGlite and `server-only` have runtime consumers. TypeScript, ESLint and type packages supply checks and builds. Retained both lockfiles. |
| `coursebridge/src/server/config.ts`, `faultsEnabled` | Existing behavior is gated by `COURSEBRIDGE_FAULTS=1` and a non-production runtime. Retained the test control. |
| `next.config.ts` and `coursebridge/next.config.ts`, `logging.incomingRequests` | Excluded the CourseBridge consent query, login continuation and Kyu callback from development request logging. These URLs carry OAuth transaction values. |
| `coursebridge/src/app/login/page.tsx`, continuation | Canonicalizes the continuation and requires a local origin before passing it to the client router. Normal role destinations and the OAuth continuation are supported. |
| `coursebridge/src/server/student.ts`, `createSubmission` and `coursebridge/src/server/db.ts`, `asUserInTransaction` | The concurrent retry regression initially failed with `ALREADY_TURNED_IN` because the submission and the idempotency receipt used separate transactions. They now commit together. Coursework queries still run under the student role. The receipt table stays service-only. The regression passes with one submission and one file. |
| `tests/e2e/m3b-simulated-lms.e2e.mjs`, session transport and cleanup | Sends the real browser `Origin` on login and writes. Closes its in-memory Kyu store and local RPC listener if test setup fails after the listener starts. The first WSL HTTP attempt failed at login before any test step and exposed the prior teardown gap. |

## Final verification

Source SHA-256 `d7dbc5bf4b22befd9c2d417f854bb9b047e9a05c2c790a4b66f355b21eaf66d6`, calculated from `git diff --binary HEAD -- next.config.ts coursebridge tests`. The local data and logs are excluded from Git.

| Check | Result |
| --- | --- |
| Kyu `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm test:db`, `pnpm build` | Exit 0 for all. Contracts 57/57 and database 29/29. The final build log SHA-256 is `91c9146a9e844208aabb1039bf908b69ba3454934d70312f734bd4893db43eed`. |
| CourseBridge TypeScript, ESLint, Node tests, Next webpack build | Exit 0 for all. ESLint ran with the WSL package install. The Windows fallback used the existing root dependencies to run the equivalent TypeScript, test and build commands. Tests 18/18. The final build log SHA-256 is `18a609b5dcbfc6c6815e5dea996be7e954a3798904a2d2397937ee5d058776d0`. |
| `COURSEBRIDGE_URL=http://127.0.0.1:3556 pnpm test:e2e:m3b` | Exit 0, 8/8 after the atomic retry fix. The HTTP suite exercised browser Origin, actual CourseBridge OAuth and APIs, and the Kyu adapter backed by disposable PGlite. SHA-256 `905a43b22837bc66305f1a37791d14cddb3f14c6fb5f1778823b1a71eb7741ba`. |
| Hosted development database, read-only | Migration `20261112120000` is present. The three M3B RPCs are service-only. No simulated receipt carries an official provider state. |
| Production browser assets | 28 Kyu and 73 CourseBridge assets scanned for configured private values. None were found. |
| Final localhost handoff | Exit 0 at 09:02 UTC. Both sign-in pages and CourseBridge health returned HTTP 200. QA B could connect and had zero simulated items. CourseBridge returned five teacher classes and served the consent form. Consent was left for the owner. |
| Visible browser follow-up | GPT-6.1 Terra at medium worked in regular Edge on the owner's second screen. The owner signed in and completed consent. Kyu showed a successful Alex Reyes reconnection and a manual sync of five classes and 20 items. The Network Topology Report PDF showed Simulation confirmed and On time. Personal progress remained To do. The CourseBridge student UI showed Turned in with the same file and time. The teacher return and deadline edit retain isolated HTTP coverage for this follow-up. |

The final 3555 launch uses the existing persistent database. The isolated run used a separate directory on port 3556. After the isolated run, the older generated development output logged static-path cache errors and was moved to ignored evidence before restoring the manual server. The owner retains the first CourseBridge connection on the reserved Kyu QA account. See the [manual acceptance guide](../../docs/checkpoints/M3B_OWNER_MANUAL_ACCEPTANCE.md).
