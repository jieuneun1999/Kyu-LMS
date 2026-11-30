# Checkpoint: KYU-CLASS-WATCH

- **Project and workspace.** `jieuneun1999/Initial-Centralized-LMS`, worktree `.claude/worktrees/kyu-defense-presentation-ddeb91`.
- **Source.** Tree `fb5112e5a8bae44914fc1b56c9e23d4386cb11bb` on `2a57164`. The owner approved committing it to `main` on Dec 1, after the release went live. The release archive has SHA-256 `e01c8c5e…`.
- **Owner request (Dec 1).** Sync Classroom posts sooner without bringing back the loading bug, show student names, keep automatic refreshes silent, release to Azure and Cloudflare, and update the workers.
- **Review.** Guarded work normally needs an independent review. The owner prefers no subagents, so this had none.

## What changed

- **Class watch.** `kyu-class-watch` is a separate service. Every 15 s, one account checks the five newest assignments, materials and announcements in each class someone has open. It reads only IDs and update times. A change makes only the accounts with Kyu open due for their normal sync.
  - Limits: 20 classes per tick (240 reads a minute), three checks at once, at least 20 s since an account's last sync began, and up to four due requests per change. A rate limit or repeated errors pause all checks for 1 to 15 minutes.
  - It uses a saved Google token only while it is fresh. It never refreshes, locks or expires a connection.
- **Refresh only on change.** A scheduled sync tells open pages to refresh only if its data changed, after a failure, or on the first sync after a restart. Manual syncs always do. The 60 s page refresh stays.
- **Silent refreshes.** The submission list no longer shows "Updating…" unless the professor clicks Refresh. Background syncs no longer change the Settings labels. A refresh no longer makes the lecture page say it is loading.
- **Student names.** After Google confirms the professor teaches the class, Kyu adds names from connected students' own Google sign-ins. The student's latest sync must show them in that class, and their Google ID must match the submission. Other names still need `classroom.rosters.readonly`. **Show student names** is now on Home and class pages too.
- **Autosync** handles three accounts at once instead of two. No migration, package or n8n change.

## Verified truth

- Contracts 262/262, database 75/75. Typecheck, lint and the production builds passed. The database tests ran before the names and silent-refresh edits, which did not change the database.
- Browser test on the local production build: 44/44, twice. It covered quick, slow and failed refreshes on nine screens, the real one-minute submission refresh and a new post appearing. An earlier run reported one mascot animation on Home. It did not recur in four targeted visits or either full run. It was probably the first appearance on a cold server, but that is not proven. The test now waits for entrance animations to finish.
- The real worker passed 11/11 checks against stand-ins. It noticed a new post in 8.4 s, and a rate limit stopped its reads. On the server, it stopped cleanly on SIGTERM.
- Live read-only check: four of four class checks (two student, two teacher) read all three kinds of posts from Google. Repeating them showed no false changes. The median was 481 ms. Five idle accounts were skipped because their one-hour tokens had expired 2 to 3 minutes earlier. Autosync renews them.
- Cloudflare Pages `46ac6a3d`: 117/117 new and 117/117 previous assets matched. Azure apps: `rfb5112e-ae2NK7eI8btjHngzSS8ua` (private) and `rfb5112e-EDFdklHMytchMscHgT9pq` (public). Sign-in 200, signed-out data and chat 401, unsigned Google update 401.
- Autosync and the document worker run from `/srv/kyu/workers-current`, which points to `workers-fb5112e`. Both succeeded after the switch. Live n8n has the same 18 steps, settings and connections as the released file, and still has its six saved logins.
- Monitoring on Dec 1, 03:21 to 03:51: 103 of 103 syncs succeeded (66 Classroom, 37 Simulated Teams), with no rate limits or reconnects. None of the 91 repeat syncs refreshed pages. Three of the 12 first syncs seen did. Classroom syncs had a median of 4.6 s and a maximum of 24.9 s. Every service had 0 restarts and 0 logged errors. Sign-in on the server returned 200 in all 16 samples. Load peaked at 0.29, at least 2,470 MB of memory stayed free, and no swap was used. Public sign-in returned 200 afterwards. The class watch ran for the full period without errors, but **checked 0 classes because nobody had Kyu open**.

## Not verified

- Nobody had Kyu open during the release, so no real post has gone from Classroom to an open page. The 15 to 30 s target has not been measured.
- Names have not been checked in a signed-in professor account. Google's class-list consent is still untested and may need `classroom.rosters.readonly` on the Google Cloud consent screen.
- Scheduled posts have not been tested. Work assigned to only some students can be missed when a student's account does the check. The one-minute sync is the backup.
- Google's own push updates still do nothing: no classes are registered. They need a teacher's `classroom.push-notifications` consent, do not cover announcements or materials, and can take minutes. The class watch does not use them.

## Off switch and rollback

All of this is on `vm-kyu`. Do not start the old server.

- **Turn off only the quick check:** `sudo systemctl disable --now kyu-class-watch`. The one-minute sync keeps running. To turn it back on, use `sudo systemctl enable --now kyu-class-watch`. For a read-only trial, put `KYU_CLASS_WATCH_ARGS=--dry-run` in `/etc/kyu/class-watch.env` and restart it.
- **Workers:** turn off the quick check first, because the old folder does not have it. Copy `kyu-academic-sync.service` and `kyu-knowledge-worker.service.d/97-release.conf` from `/root/kyu-rollback-fb5112e` to the same paths under `/etc/systemd/system`. Then run `systemctl daemon-reload` and restart `kyu-academic-sync`. They go back to `/srv/kyu/workers-4327231`.
- **Apps:** point `/srv/kyu/kyu/current` to `releases/r2a57164-okli8qCZrbXWHwMxyJ1KM` and `/srv/kyu/kyu-pages/current` to `releases/r2a57164-ra8NaHekGR4AWI2DS3KXi`. Restart `kyu-app@kyu` and `kyu-app@kyu-pages`. Pages can stay on `46ac6a3d`, which still has the older assets.

- **Protected gates.** The owner approved this Azure and Cloudflare release, and its commit and push to `main`. Anything further needs new approval.
- **Exact next action.** With a student's Kyu page open, post a test assignment, announcement and material in a test class and time each one. Then open Home as the professor and check the names.
