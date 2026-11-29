# Kyu semi-final integration acceptance

**Verdict** `KYU_SEMI_FINAL_INTEGRATED_WITH_OWNER_GATES`.

Mae's semi-final UI and the Kyu stabilization are merged. Teacher grading, class-code enrollment and structured grades work against real accounts in a browser. Two owner gates remain:

- Fresh-account onboarding on `/connect`, which the owner is about to test personally.
- The decision about `KYU_HIDDEN_COURSES`, the class-retirement list, which belongs to the catalogue cleanup.

Executed by Claude Code on November 29, 2026, continuing Codex's interrupted session. Branch `codex/kyu-semi-final-integration` in the worktree `Projects/LMS-semi-final-integration`.

## Source and history

| Item | Value |
| --- | --- |
| Mae's semi-final UI (first parent) | `1c4ad5fe5d1f82144da4a141e80fb83932e5b4ef` |
| Kyu stabilization (second parent) | `114bcdf650b95cdf73749ac91093abfce0495e4c` |
| Common ancestor | `a58d8af5646708c8258ee30b0cfa16a51146bd9b` |
| Merge commit | `8de2264` (parents `1c4ad5f` and `114bcdf`) |
| Tested candidate | `58d2d1c`, then the docs commit on top |

## Recovering Codex's session

Evidence came from git state, the reflog, worktree metadata and the tail of the Codex session log, with secrets redacted and no other session read.

| Question | Finding |
| --- | --- |
| Worktree and branch | `LMS-semi-final-integration`, `codex/kyu-semi-final-integration`, never pushed |
| Merge | Started with `git merge --no-ff --no-commit 114bcdf` on `1c4ad5f`. `MERGE_HEAD` was present, there were no unmerged paths, and nothing was committed |
| Conflicts | None. The three files changed on both sides merged automatically |
| Last phase reached | Start of Phase 2. At 18:05 UTC on Nov 28, uncommitted edits to `grading-provider.ts`, `teacher-grades.ts` and `workspace-data.ts`, plus an untracked `docs/KYU_SEMI_FINAL_INTEGRATION_EXECPLAN.md` |
| Teacher UI binding, grading UI | Not started |
| Migrations | None applied hosted. The ledger was unchanged |
| New configuration | None. The enrollment key had never been provisioned anywhere |
| Browser acceptance | None for the integration |
| Leftover processes | The `:3447` preview and a restarted `kyu-acceptance-live-driver.js`. Both were stopped. The Codex app itself had been idle for 37 minutes |
| Snapshot before changes | `docs/evidence/local/semi-final-recovery/` (ignored): the staged merge patch, the unstaged Phase 2 patch and the exec plan |

Scenarios B (merged but not committed) and D (functional work begun) applied, so the merge was resumed rather than recreated.

## What was kept, corrected and added

| Change | Commit | Why |
| --- | --- | --- |
| Codex's merge resolution, committed as staged | `8de2264` | It was correct. The three overlaps are additive: Mae's responsive classes, Kyu's receipts and posting request IDs, and the owner-bound client |
| Codex's grading readback: submitted time, late flag, attachments, roster names only when the grant allows roster reads, and hidden catalogue items excluded | `ae46302` | Kept as written |
| Codex's status rule, corrected | `ae46302` | Codex made turned-in work with an assigned score count as Submitted, which broke Mae's test. Graded now needs an assigned score, zero included, for turned-in or returned work. A returned submission without a score stays Submitted and is labelled "Returned without grade". Drafts are never shown |
| Mae's activity view bound to `GET /api/teaching/grades` | `ae46302` | Before this, the list was always empty. It now has loading, error with retry, and Load more in pages of 50 |
| Send grade in Mae's drawer | `ae46302`, `58d2d1c` | Offered only for turned-in work on Kyu-posted assignments when the grant may grade. It shows Google's confirmed grade after sending. Everything else keeps Mae's review-in-LMS link |
| Student assistant kept mounted in Teacher Workspace | `8adbc09` | Mae's shell unmounted it, which erased the student's conversation on a workspace switch |
| Migration approval packet | `8adbc09` | `docs/acceptance/KYU_SEMI_FINAL_MIGRATION_APPROVAL.md` |

Visual authority: 42 of Mae's 50 changed files are byte-identical to `1c4ad5f` in the candidate. The other 8 differ only by the functional additions above.

## Hosted migrations (owner-approved November 29)

| Migration | Ledger | Objects verified |
| --- | --- | --- |
| `20261128170000_classroom_teacher_post_requests` | Kyu | Table and `kyu_classroom_teacher_post_request` |
| `20261129100000_classroom_enrollment` | Kyu | Three tables, `kyu_classroom_enrollment`, disconnect trigger |
| `20261129110000_submission_grades` | CourseBridge, with sha256 | `cb_submission_grades` with forced RLS |
| `20261129120000_classroom_grade_leases` | Kyu | Table and `kyu_classroom_grade_lease` |

All 12 baseline row counts matched after applying. `anon` and `authenticated` cannot execute the new functions; `service_role` can. The security advisor showed no new warnings. Its only new entries are informational notes that the new private tables are deny-all, which is intended.

Configuration: `KYU_GOOGLE_CLASS_ENROLLMENT_KEY` (32 bytes hex, version 1) was added to the integration worktree's ignored `.env.local` and never printed. Hosted rollout will need the same key.

## Runtime

One local stack runs from `LMS-semi-final-integration`:

| Service | Address |
| --- | --- |
| Kyu | `http://127.0.0.1:3444` |
| CourseBridge | `http://127.0.0.1:3555` |
| Scheduler | 4 lanes, log in `docs/evidence/local/m-stab-6/scheduler.log` |
| n8n | `127.0.0.1:15678` (unchanged) |

The earlier Kyu, CourseBridge and scheduler from the Claude worktree, and Codex's `:3447` preview, were stopped.

## Real-browser acceptance

Screenshots are in the ignored `docs/evidence/local/semi-final/`.

| Journey | Account | Observed | Readback | Result |
| --- | --- | --- | --- | --- |
| A. Existing student | Brian | Mae's Home with both connections and every class, synced "just now". My Work and Settings render | Scheduler runs succeed | Pass |
| E. Student denied teacher pages | Brian | `/teacher` and an activity URL render Kyu's 404 page | `GET` and `POST /api/teaching/grades` return `NOT_FOUND`. Brian has no teacher courses or instructor memberships | Pass |
| E. Teacher workspace | jieunminn | Teacher Home: 7 classes, 19 activities, "To review: In LMS". RIZAL activity loads 5 live students (1 submitted, 4 not submitted). Classes and Calendar render at phone width | Live Classroom list | Pass |
| F. Google grading | jieunminn, then Brian | Drawer showed Brian's `ETHICS_Group Project.pdf` and accepted Send grade of 92/100. The table changed to Graded with 92/100. Brian's receipt shows Returned, grade 92/100, confirmed by Classroom read-back, without Sync now | `provider_submissions`: `RETURNED`, assigned 92, no draft | Pass |
| C. Google class-code enrollment | jieunminn, then Brian | Teacher opt-in in Settings registered her 6 owned classes as digests (40-minute freshness). Brian picked Google Classroom, typed the code, approved Google's one-time roster permission and returned with `class_joined` | `courses`: "Kyu G2 Read Sync Pilot", student, not stale, 8 live items. The grant now includes roster access | Pass, see the visibility gap below |
| G. CourseBridge structured grade | Brian, then Prof. Lea | Brian turned in `Structured_Grade_Check_Brian.pdf` from Kyu. Lea saw the same file, ID and hash and sent 0/50 with feedback. Brian's open page updated by itself about 90 s later to Returned, grade 0/50, with feedback | `cb_submission_grades`: score 0.00 of 50, status `returned` | Pass |
| H. AI assistant | Brian | Unified assistant (Automatic, Discrete Mathematics) gave a grounded answer from the lesson with an invented illustration labelled as such. The conversation persisted across navigation | — | Pass |
| H. Lecture Companion | Brian | 5 past lectures in Mae's date-tile list. One lecture opens with recording, history (6), notes, transcript and summary, and an honest "Partly saved" | — | Pass |
| Visual | Brian | My Work at 1440×900 light and dark, Home at 375 px light, teacher screens at phone width, Join dialog. The Home greeting no longer breaks at narrow width | — | Pass |
| B. Fresh account on `/connect` | Owner | Not run. The owner will test with a new account | — | Owner gate |

Gap found in C: Brian had been in "Kyu G2 Read Sync Pilot" before, and its ID is in `KYU_HIDDEN_COURSES` (the owner's retirement list in `.env.local`). The join succeeded, but Kyu hides the class. The dialog reports success while the class stays invisible. Fix this with the catalogue cleanup: either un-hide the class or have rejoining a hidden class say so.

## Regression on the candidate

| Suite | Result |
| --- | --- |
| Kyu contracts | 186/186 |
| Kyu database (every migration in order on PGlite with fixtures) | 64/64 |
| Lecture contracts and database | 6/6 and 5/5 |
| Kyu typecheck and lint | Clean. 0 errors and one existing warning in `tests/database/mai-knowledge.test.mjs` |
| CourseBridge | 35 pass, 0 fail, 2 skipped. The native PostgreSQL tests need `COURSEBRIDGE_TEST_DATABASE_URL`, which this host lacks. Typecheck and lint are clean |
| Production builds | Clean builds of both apps |

New and changed tests: `tests/contracts/teacher-grades-client.test.mjs` (grade zero, returned without grade, drafts hidden, Send grade eligibility, review-link allow-list), and `tests/contracts/teacher-workspace.test.mjs` (status rule, with its rationale).

## Not done in this milestone

- Pixel-level side-by-side against a running build of Mae's branch. Instead, a code-level identity check of all 50 of her files plus screenshots of the integrated screens.
- Classroom roster names for teachers. They need the teacher to grant roster access; until then rows say "Name not shared by Classroom".
- Native Kyu teacher grading for CourseBridge. Kyu's CourseBridge grant is student-only, so teachers grade in CourseBridge, and Kyu shows the result.
- The CourseBridge HTTP integration suite (`npm run test:e2e:m3b`). It drives seeded accounts on the shared hosted schema, so it was not run.

## Owner next steps

1. Test new and existing accounts on both platforms (the plan below).
2. Decide the catalogue cleanup scope, including `KYU_HIDDEN_COURSES` entries and the acceptance content (`KYU-CB-ACC`, Kyu Onboard C, D and E, "Structured Grade Check", "Onboarding Acceptance Reflection").
3. Final AI acceptance after the cleanup (P3 in the Codex handoff), then the production rollout under the deployment manifest. The hosted deployment needs the enrollment key.

## Follow-up on November 29: full course cleanup and one automatic assistant

**Cleanup (owner-approved, permanent).** Before deleting, a backup was written to the ignored `docs/evidence/local/cleanup-backup-2026-11-29/`. It holds every affected row, all 49 stored files, the AI index metadata and the removed config lines.

Deleted, for every account:

| System | What was deleted |
| --- | --- |
| Kyu courses and work | All courses (62), synced items and submission receipts, their task states, topics, sync families, the class-code registry and teacher post requests |
| Kyu AI index | All sources, jobs and chunks |
| Lecture Companion | All lecture sessions, with their recordings, segments, notes, summaries and bookmarks, plus the lecture scope |
| CourseBridge | All 13 classes, with their enrollments, assignments, materials, announcements, submissions, files, grades and activity |
| Storage | All 49 objects in `coursebridge-materials`, `coursebridge-submissions` and `kyu-study-chunks` |
| Config | `KYU_HIDDEN_COURSES` and `KYU_CLASSROOM_STUDY_SOURCES` removed from both worktrees' `.env.local` |

Readback showed every one of those at 0. Kept:

- All 15 Kyu provider connections.
- The 9 personal tasks with their states.
- All 7 CourseBridge accounts.
- jieunminn's class-code opt-in.

**One automatic assistant (`259f1a3`).** The study-action and course pickers are removed. Kyu routes each question to Plan, Learn or Practice by itself.

For Learn and Practice without a course page in context, the server picks the class in this order:

1. A class the question names, by name, code or initials.
2. The class this conversation is about.
3. The only class with indexed materials.
4. Otherwise it asks which class, and never guesses.

Course-page context, grounding, entitlement and continuity are unchanged. Covered by `tests/contracts/study-course-resolver.test.mjs`; contracts are 189/189. In the browser the drawer shows no pickers, and a course question with no classes returns "You don't have any classes in Kyu yet…" without calling the model.

**Knowledge worker.** It must run for new materials to embed. Start it locally with `docs/evidence/local/m-stab-6/start-knowledge-worker.ps1 -WorkerArgs '--only=google'` and again with `'--only=coursebridge'`. The agent was not permitted to start it.

The knowledge worker was later started at the owner's request for both providers.

## Follow-up on November 29: faster sync, assistant tasks, professor view and lectures

**Faster sync.** CourseBridge now sends Kyu a signed change signal about 0.75 s after a teacher or student change. Kyu verifies it, which is HMAC-SHA256 over `timestamp.body` with `KYU_SYNC_WEBHOOK_SECRET` and at most 5 minutes of skew. It then makes the affected accounts due now. The scheduler idles 3 s instead of 10 s. Open workspaces send a heartbeat every 15 s, and accounts not synced in the last 20 s are pulled forward. After each saved sync, the server sends one private Realtime broadcast to `kyu-workspace:<user id>` and the open page refreshes. The 30 s visible-tab poll remains as the fallback.

**Hosted migration.** With owner approval, `20261129130000_workspace_realtime.sql` was applied to hosted Supabase in one transaction and recorded in the migration ledger under its file version. Readback shows the three `workspace_*` policies on `realtime.messages`. Only `service_role` may execute `kyu_workspace_notify`; `anon` and `authenticated` may not. Within minutes, the running scheduler's syncs had sent workspace broadcasts. A page receiving one was not observed directly.

**Assistant tasks.** "Remind me to…" and "add a task to…" requests are recognized in the browser and drafted with a due date read in Manila time. Kyu shows an editable card and saves only when the student presses Add task. Saving goes through the existing idempotent personal-task create API with one request id per card. No model call is made.

**Professor view.** Accounts that teach and have no student classes get no assistant drawer, Ask AI buttons or lecture ask action. The store also refuses to open the drawer for them.

**Lectures.** Lecture memberships were only ever hand-provisioned, and the cleanup removed them, so Mae's Add lecture control disappeared. After each successful Google sync, Kyu now gives the class teacher instructor access and its students student access. It uses one lecture scope per Classroom class and revokes access for classes the account no longer has. Local transcription follows `KYU_LECTURE_STT_ENABLED=true` in `.env.local`.

**Verification.** Contracts 194/194 and database 65/65 pass, including the new workspace Realtime, signal-signature and task-intent tests. CourseBridge passes 35/37 with 2 native-PG tests skipped. Both typechecks, lints and clean production builds pass. Against the running build, an unsigned signal returned 401 and a signed one returned 200. Hosted readback after the scheduler's Google syncs shows 9 of 9 live Google courses with memberships, 1 instructor and 8 student. In the browser as a student, "remind me to review chapter 3 by Friday" drafted "Review chapter 3" due 2026-12-04 with no `/api/ai/chat` request, and Not now left nothing saved. The professor view and the teacher Add lecture control were not checked in a browser, because that account was not signed in. Hosted data shows the teaching account has 0 student classes, so the professor-view rule applies to it.

### Assistant task fix and Google push receiver (Nov 29)

**What failed.** The owner asked "can you add a sample personal task on my work". The task parser required "task" right after "add a", so the request went to the study assistant. The assistant then asked "Which class?" three times. It matched only exact class names and dropped the original question.

**Fixes.** A task request is now any request verb (add, create, make, put, set, save, schedule, log, note, new) followed by task, to-do or reminder anywhere in the sentence, or "remind me". The title may come before or after the task word. With no title, the card asks for one and focuses the field. Class names now also match by two significant name words, or one long word, allowing small typos. Kyu never guesses between two classes. After "Which class?", the student's answer is sent together with the original question. The n8n prompts stay read-only by design. Tasks are created by Kyu itself after the student confirms, never by the model.

**Browser check.** As the student, the exact request showed the card. The title was typed, and Add task showed "Added to your tasks." "Sample personal task from Kyu" then appeared in My Work and was still there after a reload. That task was kept as the owner's sample.

**Google push receiver.** `POST /api/connections/google/changed` accepts only a Google-signed Pub/Sub OIDC token: RS256, Google issuer, `KYU_PUBSUB_PUSH_AUDIENCE` as audience, and `KYU_PUBSUB_PUSH_SERVICE_ACCOUNT` as sender. It reads the Classroom course ID and makes every Kyu account in that course due now. After each Google sync, Kyu registers up to 20 courses for `COURSE_WORK_CHANGES` on `KYU_CLASSROOM_PUSH_TOPIC`, renewing a day before the 7-day expiry. Registrations are kept in `classroom_push_registrations` (migration `20261129140000`, applied hosted with owner approval; readback shows RLS on, no `anon` or `authenticated` access, `service_role` write, and the ledger row). The `classroom.push-notifications` scope is requested only when push is configured. It is off locally; the route returns 404 until the three variables are set on the hosted app.

**Verification.** Contracts 199/199 and database 66/66 pass, including token forgery, audience, sender, expiry, issuer and message-parsing cases. The lint and the clean Kyu build pass.

## Production rollout of 4327231 (Nov 29)

The owner authorized pushing to `main` and deploying to Cloudflare and Azure. GitHub `main` was fast-forwarded to `4327231`, which adds 30 mascot poses, flipped and peeking placements, and the frameless assistant button. The same procedure as the November 27 mascot rollouts was used. The source archive (SHA-256 `1d9cacde…`) was built on the VM against the unchanged dependency trees: Kyu twice, for the private and public origins, and CourseBridge once.

| Surface | Readback |
| --- | --- |
| Cloudflare Pages, Kyu | Production `f2882b42`. The previous package plus 117 new assets, all 117 matched by SHA-256 on the public URL. `_worker.js`, `_routes.json` and `_headers` unchanged. Sign-in 200, anonymous academic-data 401. New mascot images 200. |
| Cloudflare Pages, CourseBridge | Production `53ac7087`. 81 new assets, all matched. Login 200. |
| Azure Kyu | Private `r4327231-RQYIcyEm9KmaFpmWpqfFY` on 3445 and public `r4327231-ttmy0BXIh2p7URooR1L5P` on 3447. Both sign-in 200. The previous `mascot-f0fe424-*` releases are kept for rollback. |
| Azure CourseBridge | `r4327231-sBnrPVlCKIC7iyVJsGoWR` on 3555 and 3557, both login 200. The previous `9671b4a-…` and `b6wFmzfjD4y3eu17FuuNU` are kept. |
| Settings | `/etc/kyu/*.env` were backed up to `/etc/kyu/backup-20261129T054037Z` first. Added to Kyu: submissions flag, class enrollment key (the same key as local, because it decrypts stored class codes), and the three Google push settings on the public instance. A new 48-character CourseBridge change secret was generated on the VM. Each CourseBridge instance posts to its own Kyu instance over loopback. No secret was printed or left the VM, apart from the enrollment key transfer over SSH. |
| Workers | Worker tree `/srv/kyu/workers-4327231` reuses the identical-manifest `e34b259` dependencies. The knowledge worker timer now runs from it, using the public settings. New `kyu-academic-sync.service` runs `academic-sync-worker.mjs --loop --concurrency=2 --idle-ms=3000`. Its journal shows Google Classroom and CourseBridge accounts syncing as `succeeded`. The local scheduler was stopped so Azure owns scheduling. |
| n8n | The database was backed up to `/var/lib/kyu-n8n-backup-20261129T054326Z`. An OpenRouter credential was created on the VM from the key already in `/etc/kyu/kyu.env`. The DeepSeek workflow (`deepseek/deepseek-v4.1-flash`, Gemini 3.5 Flash fallback, 40 s timeout) replaced workflow `MAnq0u2Xp08IrrXr` and was published. Readiness 200, and the workflow is active with 18 nodes. |

**Not verified on production.** No signed-in production session was available to the agent, so the in-app mascot placements, the task card and a live assistant answer on the public site have not been seen there. They were verified on the local build. The Google `classroom.push-notifications` scope was then added in Google Auth Platform for Kyu Dev, under Data access, from the owner's signed-in console. It is listed as a non-sensitive scope and persisted after a reload. Each Google user reconnects once to grant it, and their next sync registers their courses for push.

**Rollback.** Point each `/srv/kyu/<app>/current` back to the kept release and restart only that unit. Restore `/etc/kyu` from the backup folder. For n8n, stop the service, restore the backup database files and start it. Disable `kyu-academic-sync.service`. Earlier Pages deployments remain available in the Cloudflare dashboard.

## Assistant voice and overdue fix (Nov 29)

The owner asked for a natural, friendly assistant that stays within its approved scope, opens without spending tokens, and stops repeating a stale July item when asked about overdue work. The owner authorized deploying to Azure and Cloudflare and committing to `main`.

**Cause.** The July item is a real personal task, "Data structures test", created on November 29 with a due date of July 12, 2026 and still marked to do. The planner counted every past-due item as overdue regardless of age, and it led every deadline answer. The `stale` column defaults to `true` for personal tasks but never reaches the planner, so it was not the cause.

**Change (`9f732f4`).**

| Area | Behavior |
| --- | --- |
| Planner | Answers the window the question asks about: overdue, today, tomorrow or this week. Work more than 14 days past due is named once as older, with "mark it done in My Work and I’ll stop bringing it up." When nothing is due, it names the next deadline even beyond seven days. The text is built in Kyu, so the n8n `kyu-plan-local` count summary is no longer called. The hosted workflow node is untouched. |
| Routing | Natural deadline questions ("am I behind?", "what should I work on?", "any homework due tomorrow?") and short plan follow-ups ("what about tomorrow?") go to the planner. Learn-verb questions still go to the study assistant. |
| Local replies | Greetings, thanks, goodbyes, acknowledgements and "what can you do" get friendly answers with no model call or cooldown. Requests to do or submit graded work, change grades, see other students' work, or off-topic requests such as weather get a scoped redirect. |
| Voice | The drawer opens with "Hi, I’m Kyu! What do you need today?". About a third of replies, chosen by a stable hash of the reply id, end with a short meow. Status guidance and clarifying questions never do. The clarify, insufficient-evidence and out-of-scope texts were rewritten in a friendlier voice. |
| Task card | The due-date field no longer accepts a date before today in Manila. |

Conversation memory is unchanged. The study assistant still carries one signed previous turn, and the drawer keeps the recent messages and last mode per context. A longer model-side history would need an n8n workflow change and more tokens per question.

**Verification.** Contracts 206/206 (7 new in `assistant-voice.test.mjs`), typecheck and lint passed on the worktree. The planner was run against the account's real items: "what’s overdue?" lists only the July task with the clear-it note; "do I have anything due this week?" says all clear, names Testing activity 1 OOP on Dec 7, the undated sample task, and the July task once as older.

**Rollout.**

| Surface | Readback |
| --- | --- |
| Source | `git archive` of `9f732f4`, SHA-256 `c5a6a8f8…`, built on the VM against the unchanged dependency tree. Private build `RwnYYrqRZOrwG3Wv6dIZO`, public build `md0OCFy7uKzuWWxwT-KPg`. CourseBridge, settings, workers and n8n unchanged. |
| Cloudflare Pages, Kyu | Production `d1642291`, assembled from the `4327231` package plus the new build's 117 assets (26 new uploads). All 117 matched by SHA-256 on the public URL. `_worker.js`, `_routes.json` and `_headers` unchanged. The new welcome text is in the student layout chunk. Sign-in 200, anonymous academic-data 401, anonymous chat 401. |
| Azure Kyu | Private `r9f732f4-RwnYYrqRZOrwG3Wv6dIZO` on 3445 and public `r9f732f4-md0OCFy7uKzuWWxwT-KPg` on 3447. Both sign-in 200 and anonymous chat 401 after restart. The `r4327231-*` releases are kept. |

**Not verified on production.** No signed-in session was available to the agent, so the rendered drawer and a live answer have not been seen on the public site.

**Rollback.** Point `/srv/kyu/kyu/current` and `/srv/kyu/kyu-pages/current` back to `releases/r4327231-RQYIcyEm9KmaFpmWpqfFY` and `releases/r4327231-ttmy0BXIh2p7URooR1L5P` and restart those two units. Roll Pages back to `f2882b42` in the Cloudflare dashboard.
