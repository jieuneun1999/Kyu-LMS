# Mae UI and stabilization integration

**Result** Local integration regressions passed and the sandbox is ready for review. Same-data visual comparison and live provider acceptance remain open. `HOSTED_ROLLOUT_DEFERRED`.

## Source

| Reference | Commit |
| --- | --- |
| GitHub main and common base | `5bee0b2b785f8ae1b947835f80c4dc4fab1ed618` |
| Mae `refinement/ui-ux-polish` | `3e0898a3cde0ce634329055262ee941d56cbca76` |
| Stabilization `Kyu-stabilization` | `89511955b3f1a1f8c1c4503f14587ab673d49f66` |
| Independent backend verification | `6e5035e3ff3eb968023467a6a827906703f4cd1c` |

The local integration commit belongs on `codex/kyu-mae-stabilization-integration`. Mae’s commit is its first parent and the verification commit is its second. This preserves both histories and keeps the backend stabilization branch available as a baseline.

Three files required direct conflict resolution. Academic types distinguish personal attachments from Classroom attachments. The live mapper retains course topics, resources, announcements, provider-backed work status, and actual submission time. The task client retains Mae’s multipart uploads and the backend’s snapshot and completion contracts. The auto-merged snapshot test checks the read-only boundary. Store refreshes and mutations stay with their original owner across account switches.

## Adoption and preservation

| Surface | Integrated behavior and evidence |
| --- | --- |
| Navigation, Home, and Settings | Mae’s shell, mascot, account panels, mobile ordering and theme controls remain. Recorded Home, Courses, My Work and Settings before and after at 1920, 1440, 1280, 768, 390 and 360 pixels wide. The post-merge fixture adds a scoped instructor role and courses, so some of the content differs. Opened the navigation toggle, dark mode and an alternate theme in the integrated browser. |
| Sign-in and mascot | The 1440 × 900 sign-in comparison preserves the layout and mascot positioning. An unconfirmed local account reached the resend action and the cooldown in the integrated browser. Email delivery was outside this test. |
| Work List and task detail | Manual progress is limited to personal tasks. Provider status and completion rely on authoritative readbacks. A return without a recorded turn-in time does not establish a completion date. CourseBridge verification time stays separate from the actual submitted time. |
| Personal attachments | Preserved Mae’s upload, download, row actions, sheet and removal UI. Browser acceptance verified creation, exact file bytes, refresh, editing, Done and reopen, attachment removal, and task deletion. |
| Course Workspace and search | Rendered Classroom posts, native attachment links, topic, section, announcements and PDF access guidance in Mae’s materials panel. Search found the synced coursework. CourseBridge kept its separate download route. |
| Google connections | The existing card chooses the contextual PDF or optional permission action. Core grant and read-only assignment behavior are preserved. |
| Kyu AI drawer | The running app returned the missing PDF permission status and the drawer showed the consent guidance. Plan used real workspace counts through a dedicated loopback relay executing the repository’s deterministic workflow logic. Learn, Practice and model fallback are covered by controlled tests. |
| CourseBridge | Student-only self-registration, browser PKCE consent and automatic sync passed. The connection card uses the existing simulated branding and adds a join-code hint for a successfully synced empty workspace. |
| Lecture Companion | Opened the existing lecture, recording history and saved transcript. Saved and reloaded a private note. Lecture tests covered membership, privacy and instructor authorization. The local rehearsal kept transcription off. |

Pstack’s Poteto and large-change playbook guided the merge inventory, conflict decisions and evidence gates. Impeccable’s existing-system route constrained the UI edits to the current components. Verification-before-completion gated the runtime claims. Independent UI and SQL reviewers identified the native-link, returned-status, attachment-privilege and cascade issues. The detector CLI was unavailable, so the UI review relied on source, rendered comparisons and browser actions.

## Native PostgreSQL rehearsal

Applied Kyu migrations `20261128040000`, `20261128090000`, `20261128100000`, `20261128110000` and forward correction `20261128130000` in isolated PostgreSQL 18.7. The pre/post comparison matched a representative preexisting attachment and body fingerprint, task version, Classroom receipt, lecture recording and PDF permission record. Rehearsed the separate CourseBridge migration root through `20261128120000_student_self_registration.sql`. Its account, course, grade, feedback and file metadata fingerprint matched before and after.

Browser roles cannot read attachment bodies from the table or invoke upload directly. The application validates bytes before the service-role RPC. Downloads and deletes check the current owner and personal task. The corrected trigger permits nested foreign-key cleanup after the personal parent is removed. Verified metadata-only snapshots, stale-version rejection, same-file replay, changed-content rejection, owner isolation and a single write across two concurrent transactions.

Base64 requires about 6.67 MiB per 5 MiB file and up to 66.7 MiB for ten attachments on one task before database overhead. Metadata is sufficient for workspace views. Request IDs remain reserved while their attachment exists. Moving content to private object storage and retaining request IDs after file removal are separate decisions.

## Local preview and checks

- Kyu `http://127.0.0.1:3496/sign-in`
- CourseBridge `http://127.0.0.1:3556/login`
- Kyu build ID `yP9pBMMAgnkdBjc2gszE9`
- Startup, demo login and raw evidence are in the ignored `docs/evidence/local/kyu-mae-integration/` directory. Run `start-preview.ps1` from the integration worktree with the local gateway on port 55494 and the Plan relay on port 3567. The Plan relay starts with `node docs/evidence/local/kyu-mae-integration/controlled-plan-relay.mjs`. `build-preview.ps1` rebuilds the Kyu artifact. Start CourseBridge with `start-coursebridge.ps1`. `show-local-qa-login.ps1` displays the isolated Kyu fixture login.
- The Kyu preview contains a local Classroom course and material, a returned receipt, an existing personal task and a fixture lecture with recording history. The CourseBridge preview uses its local service and data store.
- Both sign-in pages returned HTTP 200 in the final check. Kyu’s hosted readiness probe returns 503 in this HTTP sandbox because it requires an HTTPS Supabase origin. Authenticated Kyu routes were verified through the loopback gateway and the rendered browser.
- The resumed visual check rendered sign-in, Course Workspace, personal attachment details and the saved lecture transcript at all six viewport sizes without horizontal document overflow. The captures are in `integrated/closeout-*.png` and the browser receipt is in `responsive-closeout.log`. The Codex preview panel request was queued. The browser connector timed out before confirming the visible tab.

| Check | Result |
| --- | --- |
| Kyu and CourseBridge `npm run typecheck` and `npm run lint` | All exit 0. Kyu reports the inherited unused variable warning in `tests/database/mai-knowledge.test.mjs`. |
| Kyu `npm test` | 150 passed |
| Kyu `npm run test:db` | 61 passed |
| Kyu `npm run test:lecture` | 6 contract and 5 database tests passed |
| Kyu `npm run build` | Passed with 33 generated pages. The shared dependency junction triggered standalone trace warnings. The bundled preview runs in the integration worktree. |
| CourseBridge `npm test` | 32 passed, including 2 native PostgreSQL tests |
| CourseBridge `npm run build` | Exit 0 |
| Kyu `npm run test:e2e:m3b` | 10 passed. CourseBridge used real local HTTP. Learn and Practice used controlled embedding and answer providers. |

The isolated browser first hit a cold development compiler timeout. The final feature checks used Kyu's production build. The canonical review packet exceeded 500 KB because the merge includes the entire backend branch. The ignored evidence includes a bounded integration diff and the complete staged path inventory. The non-Markdown whitespace check passed. Historical Markdown hard breaks were preserved.

## Later hosted rollout

Hosted rollout is deferred. Verify the target migration ledger and function ownership first. Confirm the existing `m2_task_json(uuid)` owner has access to the new private projection. Rehearse both migration roots against the actual target baselines and apply only pending migrations after authorization. Capture the data snapshot and prior deployment identifiers. Publish the verified Azure Kyu server and corresponding Cloudflare frontend assets together. Build CourseBridge from the same accepted source after checking its schema. Preserve the current SMTP, OAuth, n8n, sync timer and transcription settings until their separate approval and acceptance. Recheck signup delivery, live provider readback, assistant grounding and recording history. Review additive schema compatibility before restoring the previous build.
