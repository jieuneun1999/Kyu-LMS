# Kyu final Lecture Companion: native Meet creation and professor-controlled summaries

**Result: `KYU_LECTURE_COMPANION_DEPLOYED_WITH_OWNER_GATES`.** The migration is applied, `main` is at `a34da6f`, and the release is live on Azure and Cloudflare Pages. Journeys A to E on real accounts are still open: they need the professor’s own Google consent and spoken audio.

| Item | Value |
| --- | --- |
| Starting commit | `1267e19` (remote `main`, fetched Nov 29) |
| Implementation commits | `9a904da` (feature), `a6532bc` (review fixes), on local branch `claude/lecture-meet-summary` in `LMS-semi-final-integration`. Not pushed. |
| Migration | `supabase/migrations/20261129160000_lecture_meet_and_summary_control.sql`. Applied Nov 30 by the owner's instruction with `supabase db push --linked` (dry run first showed only this file pending). Readback: ledger `20261129160000`; 5 new summary columns, the receipt table, 3 functions and the new read policy present; `authenticated` cannot execute `kyu_lecture_meet_request`; 1 lecture kept, 0 summaries. The running `9f732f4` stayed healthy (sign-in 200, anonymous chat 401). Contracts 211/211 and db 74/74 rerun after the apply. |
| Release candidate | Built on the Azure VM from `git archive a6532bc` (SHA-256 `db23d8c6…`). Not activated. |

## What changed

**Create Google Meet from Add lecture.** New lectures offer "Create Google Meet" (default, "Generate a meeting link automatically.") or "Use existing link". Publish does both steps. The button shows "Authorizing Google Meet…", "Creating meeting link…" or "Publishing lecture…". Editing keeps the stored link. The professor's own grant calls `POST https://meet.googleapis.com/v2/spaces`. The returned `meetingUri` is validated (`https://meet.google.com/xxx-xxxx-xxx`, matching `meetingCode`, `spaces/…` name) before it is stored.

**Incremental consent.** A new `meet` mode requests only `openid` and `meetings.space.created` with `include_granted_scopes=true`. Kyu asks for it only when a professor publishes with Create Google Meet and the grant lacks it. Students and normal connections are never asked. The generic authorize route rejects `mode=meet`. The validated draft (course, request id, title, Manila times) travels in the existing sealed, single-use, 10-minute OAuth flow record. It is never put in a URL. The callback requires an existing connection with the same Google identity (`WRONG_ACCOUNT` otherwise). It checks the Meet scope in Google's token response, then resumes publishing and returns to `/teacher/classes/<course>?tab=lectures`. Cancelled, refused and failed consent return there with the draft restored from session storage, and the manual option is still available.

**At-most-once creation.** `kyu_private.lecture_meet_requests` and `kyu_lecture_meet_request` keep one receipt per owner and request id. Each receipt is bound to the course, the draft hash and the Google subject. The lecture id equals the request id, so a retry converges on one row. Receipt states:

- Double click: `pending`.
- Changed draft or other identity: `conflict`.
- Definite Google failure: `retryable`.
- Lost response, Google 5xx or invalid response: `uncertain`, never retried. A `creating` receipt older than 90 s also becomes `uncertain`.
- Confirmed link with a failed DB insert: `created`, so the retry publishes the same link.

Kyu does not claim it can find or delete an orphaned space. The request id survives the consent redirect, and switching between Create and existing link starts a new request.

**Professor-controlled summaries.**

- Generate, publish and unpublish sit behind the managing-instructor check. Before this change, any lecture member with study access could start generation.
- Generation needs a finished recording (`completed` or `incomplete`) and the lecture AI flags. It does not depend on student study sharing (`ai_shared`).
- The whole transcript of the selected recording goes into at most 5 chronological passages of 7,600 characters, the limit the n8n relay accepts. Each line is capped, and passages are filled in order before any evenly spaced sampling. The saved `coverage` records `full` or `sampled`, and the UI says so. Incomplete recordings are labelled as covering only the saved transcript.
- One relay call is made per recording, with the existing per-owner rate limit. A per-recording claim prevents duplicate paid requests.
- After the model replies, Kyu re-checks access, recording state and a transcript hash before saving.
- Citations are the first segment of each cited passage. The answer client already rejects passage numbers that were not supplied.

**Privacy in the database.** The summary RLS now returns a row only when it is published, or when the reader is the lecture's active instructor. A `BEFORE INSERT` guard requires `requested_by` to be that instructor. This also closes the old application's reservation path, which never set it. Students gain read access to two columns only, `published_at` and `coverage`. Publish and unpublish send the existing empty `changed` broadcast, and students refetch. Existing generated summaries are backfilled as published, so nothing students could read disappears.

**Study sharing.** The instructor's checkbox now turns sharing off as well as on (`unshare` in `kyu_lecture_manage`). A lecture question re-checks sharing after the model replies, so revocation stops answers already in flight.

## Google Cloud (Kyu Dev, `ascendant-pixel-514208-e5`)

| Setting | Readback |
| --- | --- |
| Google Meet REST API | Enabled with `gcloud services enable meet.googleapis.com`. `meet.googleapis.com` is listed as enabled. |
| Data access scope | `…/auth/meetings.space.created` added in Google Auth Platform under Data access, from the owner's signed-in console. After a reload it is listed under **sensitive** scopes. The existing Classroom, Drive and push scopes are unchanged. |
| Verification | Google classifies the scope as sensitive. While the app is in testing, listed test users can grant it after the unverified-app notice. Public use needs Google's sensitive-scope verification. |
| Account eligibility | Google's pages do not say whether consumer `@gmail.com` accounts may call `spaces.create`. This is unproven until the professor's first real attempt. If Google refuses, Kyu shows "This Google account can’t create Meet links through Kyu" and the professor can still paste an existing link. |
| Quota | 10 create calls per minute per user and 100 per minute per project, at no additional charge. |

## Production configuration readback (Nov 29, values not printed)

Both Azure instances (`/etc/kyu/kyu.env` on 3445, `/etc/kyu/kyu-pages.env` on 3447) currently have:

- `KYU_LECTURE_STT_ENABLED="false"`
- `KYU_LECTURE_AI_ENABLED="false"`
- `KYU_AI_KNOWLEDGE_ENABLED="true"`
- Model `openai/whisper-large-v3-turbo`, 900 s per session, 25 s clips, 1,000,000 bytes, 3 cents, 20 s timeout.
- `OPENROUTER_API_KEY` set.

The Nov 24 note that transcription was on in production is no longer true. OpenRouter shows $5.00 in credits with $1.66 used. The flags were not changed. Turning lecture AI on for the current `9f732f4` release would re-enable the student-triggered summary path, so it must go out with the new release.

## Verification

| Check | Result |
| --- | --- |
| `npm test` (contracts) | 211/211. New: `lecture-meet-summary.test.mjs`, covering schedule parsing, Meet-only consent scopes, Meet response validation and failure mapping, and transcript packing, including the review's edge cases. |
| `npm run test:db` | 74/74. New PGlite test `lecture-meet-summary.test.mjs` runs the real migrations: legacy summary still readable, old any-member insert rejected, draft hidden from student and outsider through direct queries, publish and unpublish with payload-free signals, unshare, the receipt state machine, and no client access to receipts. |
| `npm run test:lecture` | 6/6 and 5/5. |
| `npx tsc --noEmit`, `npm run lint` | Clean. One unrelated existing warning in `tests/database/mai-knowledge.test.mjs`. |
| `npm run build` | Local production build passed. The VM built both origins from `a6532bc`. |
| Independent review | A read-only reviewer found no security defects and five correctness or hardening items: request id lost across consent, manual-retry dedupe, mode switch reuse, packing edge cases, and outcome wording. All five are fixed in `a6532bc`. |

## Deployment (Nov 30)

- **Push.** `main` fast-forwarded `1267e19..a34da6f` before deploy.
- **Azure.** One root run-command ran `flags.sh` (backup `/etc/kyu-backup-20261129T173346Z`) and `activate.sh`, with flags reverted automatically if activation failed. Result: `kyu` on `ra6532bc-ZECuuHEx-922DdXOBYLZ4` and `kyu-pages` on `ra6532bc-FVJG7lNB__2ErAVydBTmW`, both `active`, each sign-in 200 and anonymous chat 401. Both env files read back `KYU_LECTURE_STT_ENABLED="true"` and `KYU_LECTURE_AI_ENABLED="true"`.
- **Cloudflare Pages.** The first upload pointed wrangler at the package root instead of `pages/`. Deployment `d60aea51` served 404 on the public URL for about two minutes. It was replaced by `a124da36`, deployed with the package’s `wrangler.json` (`pages_build_output_dir: ./pages`). The public URL then answered sign-in 200 and anonymous chat 401. All 117 new assets matched by SHA-256 on `https://kyu-academic-hub.pages.dev`, and the sign-in HTML references build `FVJG7lNB__2ErAVydBTmW`.

## Not done, and why

- **Journeys A–E on real accounts.** These need the deployed release. Some also need the professor's own Google consent, which is the account owner's click, and spoken audio, which the agent cannot produce. No Meet link, transcript or summary was created, and none is claimed.

## Release steps (completed Nov 30)

1. Apply `20261129160000_lecture_meet_and_summary_control.sql` and confirm the ledger. It is additive, and the running `9f732f4` stays compatible: lecture pages read the same columns, and its student summary path now fails closed at the guard.
2. Run `flags.sh` on the VM. It backs up `/etc/kyu`, then sets `KYU_LECTURE_STT_ENABLED` and `KYU_LECTURE_AI_ENABLED` to `true` in both env files.
3. Run `activate.sh`. It swaps 3445 and 3447 to `ra6532bc-*` and rolls back automatically if sign-in is not 200 or anonymous chat is not 401.
4. Publish the assembled Pages package with `wrangler pages deploy --branch main`, then match every new asset by SHA-256 on the public URL.
5. Fast-forward `main` to `a6532bc` plus this record, after the journeys pass.

## Rollback

- Point `/srv/kyu/kyu/current` and `/srv/kyu/kyu-pages/current` back to `releases/r9f732f4-RwnYYrqRZOrwG3Wv6dIZO` and `releases/r9f732f4-md0OCFy7uKzuWWxwT-KPg`, then restart those two units.
- Restore `/etc/kyu` from the `flags.sh` backup, or set the two flags back to `false`. Do not run `9f732f4` with `KYU_LECTURE_AI_ENABLED=true`.
- Roll Pages back to `d1642291`.
- Keep the migration. It is additive, and the old release works with it.
- The Meet API and scope can stay enabled; nothing requests the scope without the new release.

## Follow-up release (Nov 30): detailed summaries and Kyu's working animations

Commits `bb2d6ef` and `d1335cf` on `main`.

- **Why summaries were thin.** Summaries went through the relay's student `learn` mode. Its rules asked for "brief; aim for under 180 words", banned headings and capped output at 600 tokens.
- **Relay summary mode.** The live DeepSeek workflow (`Kyu | AI Assistant`, `MAnq0u2Xp08IrrXr`) now has a `summary` mode. Its rules require every topic, explanation, example, formula, number and announcement, in the order taught, with nothing outside the transcript and each point stated once under a fixed set of plain headings. The output budget is 2,400 tokens, at temperature 0.1, with a 30 s provider timeout. `learn` and `practice` are unchanged (600 tokens, 18 s).
  - The same patch script was applied to `n8n/kyu-ai-assistant.deepseek-local.json` and to the live export, and every anchor matched once in both.
  - Backups before each import are in `/var/lib/kyu-n8n/backups/20261129T181617Z-before.json` and `20261129T181843Z-before.json`.
  - Readback showed the workflow active, with summary mode, the new budget and the new timeout present.
- **Live probe.** A synthetic two-passage lecture returned a sectioned summary in 1.5 s. It kept every fact: definition, both algorithms, union-find, `O(E log V)`, uniqueness, the quiz date and the reading. It cited both passages and invented nothing. A `learn` probe still answered briefly.
- **App guardrail.** `coversTranscript` refuses to save a summary that cites too few passages: at most one passage in four may go uncited, and markers that repeat or fall out of range don't count. The professor sees "Kyu’s summary left out parts of the lecture, so it wasn’t saved. Generate it again."
- **UI.**
  - While a summary generates, Kyu acts out the steps: reading the real transcript (a band of light passes through each line), finding the key ideas, then writing.
  - The finished summary resolves word by word, and its `[N]` markers become inline links to that moment in the transcript. The separate citation chip row is gone.
  - The assistant drawer's thinking state stages by request type, with the same pose crossfade and a working aura.
  - Reduced motion gets static equivalents.
- **Verification.** Contracts 215/215, database 74/74, lecture 6/6 and 5/5, typecheck and lint clean. The Impeccable detector found no issues. The rendered states were checked on desktop and mobile in the browser pane, and that check found and fixed a citation-splitting bug, which now has a regression test.
- **Deploy.**
  - Azure: `kyu` on `rd1335cf-DMAYSsprNro80WXQsSl-z` and `kyu-pages` on `rd1335cf-hlGumIpgFNRgMu6JkTVw1`, both sign-in 200 and anonymous chat 401.
  - Pages: deployment `4746d484`, deployed from the package's `wrangler.json`. All 117 new assets matched by SHA-256 on the public URL, and the HTML serves build `hlGumIpgFNRgMu6JkTVw1`.
- **Rollback.**
  - Azure: point both `current` links back to the `ra6532bc-*` releases.
  - Relay: import the later backup and publish it.
  - Pages: roll back to `a124da36`.

## Follow-up release (Nov 30): summary from the recording card, empty transcripts, rename

Commit `ed9d6b3` on `main`. Owner-reported friction on the real lecture:

1. **Generation failed.** The recording was a 47 s mic test, so the relay correctly returned `KYU_INSUFFICIENT`. Kyu then showed "Try again in a minute".
2. **The summary was hard to find.** It lived behind the third tab.
3. **Edit and cancel disappeared.** Once the lecture was recorded, both buttons vanished.

- **Empty transcripts.** The relay's declined outcome now reaches the summary path. Kyu says the recording has no lecture content to summarize yet, and asks the professor to record the lecture first.
- **Summary row in the recording card.**
  - It shows the summary's state and next step: Generate summary, View progress, Review and publish, or View summary.
  - Each opens the Summary panel in place, and Generate starts generation there.
  - Card and panel share one per-recording state.
  - Generate no longer appears before a recording is finished.
  - The rail's summary card is student-only and reflects whether a summary is published.
  - The idle label "Off" now reads "Not recording".
- **Rename after recording.** Migration `20261130100000_lecture_rename_after_recording.sql` adds a `rename` action to `kyu_lecture_manage`.
  - Recorded lectures can be renamed. Date, times and Meet link stay locked, with a visible explanation.
  - Cancel stays locked for recorded lectures, because cancelling would discard real academic data.
  - The migration was applied with `supabase db push --linked` after a dry run showed only it pending. Readback: ledger `20261130100000`, function contains `rename`, 2 lectures kept.
- **Verification.** Contracts 217/217, database 75/75 (a new rename and locks test), lecture 6/6 and 5/5, typecheck and lint clean, design detector clean. A local harness rendered all four row states plus the generate, failure and draft flow.
- **Deploy.**
  - Azure: `kyu` on `red9d6b3-r5MfXO5bJCbpil_IC9w1Q` and `kyu-pages` on `red9d6b3-i9MBPk1X3JuSnFl8AqYPp`, both sign-in 200 and anonymous chat 401.
  - Pages: deployment `3db69b84`. All 117 new assets matched by SHA-256, and the HTML serves `i9MBPk1X3JuSnFl8AqYPp`.
- **Rollback.**
  - Azure: point both `current` links back to the `rd1335cf-*` releases.
  - Pages: roll back to `4746d484`.
  - Keep the migration. It is additive, and older releases never send `rename`.

## Relay change (Nov 30): summarize whatever the recording holds

The owner asked that summaries cover what a class actually was, including announcements, logistics and short tests, not only course content.

- **Rule changes.** The relay's summary rules no longer refuse a recording (`KYU_INSUFFICIENT` removed from summary mode). They tell the model to summarize course topics, announcements, reminders, logistics, discussion or anything else said, without matching course materials. A recording with little substance is described briefly in the Overview.
- **Unchanged.** Evidence rules (nothing outside the transcript), citations and the coverage guardrail stay. Student `learn` and `practice` modes are unchanged.
- **Deploy.** Applied to the live workflow with the same backup, import, publish and readback procedure (backup `/var/lib/kyu-n8n/backups/20261129T190954Z-before.json`). The repo copy was patched with the same script.
- **Live probes.**
  - A made-up mic test returned a two-sentence summary saying it was a microphone check.
  - A made-up announcements-only class returned the deadline with date and time, how to submit, group size, member-list date, and room change, each cited.
- **Rollback.** Import the backup and publish it. No app release was needed.
