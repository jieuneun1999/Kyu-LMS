# Checkpoint — M3A Google Classroom read sync with a second student

## Identity and scope

- Project and workspace: Kyu, canonical `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS` checkout. Owner-authorized documentation update on `main`.
- Date: November 13, 2026, Manila time. Baseline `4bc2e53f974a0131377d13259d60ea73fb76ce51`. The browser session exercised `7f52a0e455d2f0ed3269d5f1b005fb0feb8def1a`, with the same Git tree `bd672d35faab46733cc8b002d416da61985ab280` as the baseline.
- Scope: record the second student's real Google Classroom read sync. Use the focused documentation route in the Craft Guide and the Session Checkpoint Protocol. Sol owns the record and Git integration. GPT-6.1 Terra at medium performed the prior browser verification in regular Edge. The owner enrolled the student and handled Google consent.

## Verified result

- `DEMO_READY` for read-only sync in the private pilot. The student's first Google OAuth attempt returned HTTP 403 `access_denied`. The owner authorized adding the student to the Kyu Dev OAuth test users. Terra matched the local OAuth client to Kyu Dev, saved the tester, and read back the entry. Google then offered the normal test-app consent flow. Kyu Dev remained in Testing.
- After the owner's consent, Kyu showed read-only Google Classroom access. At 5:08 PM Manila, manual sync reported that Google courses and coursework were retrieved and saved. **Kyu G2 Read Sync Pilot** appeared with eight coursework items. My Work grew from seven to fifteen items and labeled the imported entries as synced from Google.
- The dates for Labs 1–3 matched Google Classroom on November 17, 19, and 23. Lab 1, **Model the library loan desk**, matched the full deadline of November 17, 2026 at 11:59 PM Manila time in the Kyu detail view. Terra left the Classroom classwork and Kyu My Work tabs open after verification.

## Boundaries and recovery

- The browser run exercised enrollment readback, OAuth and live read sync. Official submission for this student and production OAuth publication remain unverified by this run. Earlier write-pilot evidence remains in the [November 11 checkpoint](../docs/checkpoints/M3A_MY_WORK_2026-11-11.md).
- This publication records existing evidence. It changes documentation only. Personal account details, credentials and raw browser data stay outside Git.
- Resume from [project state](../state.md) and the [Google Classroom setup guide](../docs/integrations/M3A_GOOGLE_SETUP.md).

## Exact next action

To repeat the check on the same authorized account, open Kyu at `http://127.0.0.1:3444`, use **Settings → Account connections → Google Classroom → Sync now**, and compare the course and Lab 1 deadline with Classroom. No owner decision is pending for the checkpoint.
