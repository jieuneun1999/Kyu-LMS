# Checkpoint — KYU-LECTURE-RECORDINGS

- **Project & Workspace:** `LMS` at `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS`. Work branch `claude/lecture-recording-history`, fast-forwarded to `main` on November 23, 2026 with owner authorization. The owner's uncommitted `AGENTS.md` edit and untracked local files were left out.
- **Baseline Commit:** `9c199e0503ad644e35eedf15a5755bd530d38757` (previous `main`).
- **Active Milestone:** Reusable lectures with dated recording history, the final-clip settlement fix, and the Kyu UI/UX polish pass.
- **Status:** `DEMO_READY` on private Azure staging. Public HTTPS is still gated on owner-controlled hostnames, as in the [Azure staging checkpoint](checkpoint-KYU-AZURE-STAGING.md).

## What shipped

- **Recordings.** One lecture keeps its Meet link and holds dated recordings. Each has its own transcript, status, usage and summary. Resume appends to the selected recording. Time and cost limits are lecture-wide and enforced in the database. The [execution record](../docs/KYU_LECTURE_RECORDINGS.md) has the data model, migration review and root cause.
- **Final-clip fix.** Clip validity is fixed at reservation. Settlement may save within a 120 s processing lease after End or the deadline. Retried clip IDs never call the provider twice. Provider cost is kept for failed clips.
- **Migration.** `supabase/migrations/20261124100000_lecture_recordings.sql` is additive. It is applied to hosted Kyu (`cfabhdbbbwutzgjuplps`) and recorded at that version. Lecture, segment, bookmark, note, summary and usage counts, the provider total and the segment content fingerprint matched before and after. Five legacy recordings preserve the earlier captures.
- **UI.**
  - Live transcription and a real-signal microphone meter.
  - A merged recording panel with history, shorter consent, deduplicated microphones and a "No speech" status.
  - Home and sidebar sync status with Sync now.
  - Shell and lecture skeletons.
  - Mobile safe-area spacing without the floating button over content; focus rings, larger touch targets and reduced-motion coverage.
  - Assistant thinking state and paced replies.
  - The Meet link stays available on past lectures, and Settings is cleaned up.

## Verified truth

- **Local.** All 102 contracts and 49 database tests passed, including the 9-test recordings suite that covers the deadline race, duplicates, lease expiry, cumulative limits, legacy migration and RLS. TypeScript, ESLint and `git diff --check` also passed, and the Impeccable detector was clean.
- **Isolated Azure QA.** The production build passed. The recordings HTTP e2e passed. The browser e2e used Chromium's synthetic microphone and passed 4 of 4 runs, including End with an in-flight clip and cancel-while-opening.
- **Hosted.** As an enrolled student, RLS returned that lecture's recording and segments, and a non-member saw none. The new functions are closed to `authenticated`.
- **Physical.** The owner recorded seven attempts. Every clip settled, none failed or stayed pending. A final clip reserved 0.09 s after the deadline saved.
- **Live UI.** In the teacher account, the Home sync went from Syncing to "Synced just now". The merged panel rendered at 375 px without overflow, and the assistant showed its thinking state.
- **Azure release.** Azure serves `f366751-azure-stage-20261123-ui-polish`. Earlier releases are kept for rollback: `6cf4b01-…-meet-link`, `af7d8a7-…-recordings` and `a735462-…-mic-finish`.

## Not verified

- Student views after the UI polish release.
- Dark themes.
- The word-by-word reply reveal in motion.
- Hosted Realtime delivery of recording changes to a second browser.

## Protected Gates Closed

- No public ingress or DNS change was made.
- The n8n editor is not reachable through the tunnel key. Adding it awaits the owner.
- Transcription is disabled on Azure. The temporary test window closed on its timer.
- Remove the VM working folders `/home/briops/kyu-recordings-qa` and `/home/briops/kyu-release-recordings` after acceptance.

## Exact Next Action

Sign in to the private tunnel as the approved student, recheck Home, the lecture page and Settings at 375 px and desktop after `f366751`, then remove the two VM working folders.
