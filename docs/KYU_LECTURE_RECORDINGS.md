# Reusable lectures and recording history

**Packet** KYU-LECTURE-RECORDINGS · **Risk mode** `GUARDED` (additive schema migration, RLS, metered provider spend) · **Baseline** `main` at `9c199e0`.

One published lecture keeps its title, schedule and Google Meet link. A professor can make any number of dated recordings under it. Each recording has its own transcript, status, usage and summary. Resume appends to the selected recording. Time and cost limits are counted for the whole lecture.

## Data shape

`lecture_recordings` is the new unit of capture. Its status is a small state machine.

| Status | Meaning | Entered by |
|---|---|---|
| `recording` | Accepting clips from one publisher identity until `capture_deadline` + 15 s | `start` or `resume` |
| `processing` | Capture ended, at least one clip is still in flight | `end`, or the sweep for an abandoned capture |
| `completed` | Every reserved clip settled and nothing was lost | finalize |
| `incomplete` | Some speech saved, but a clip failed or capture stopped unexpectedly | finalize |
| `failed` | No speech saved | finalize |

Finalize derives the status from clip outcomes. A client cannot assert `completed`. Silence that the provider transcribed as empty settles as `empty`, which is paid usage and not lost audio.

Segment `sequence` stays unique per lecture, so the existing bookmark foreign key, `#segment-N` links and summary citations keep exactly one meaning. `recording_id` on segments, usage and summaries references `(recording_id, lecture_id)`, so no row can point into another lecture's recording. Summaries are keyed by recording.

## Migration review

`supabase/migrations/20261124100000_lecture_recordings.sql` is additive and runs in one transaction.

- It creates `lecture_recordings` with RLS. `authenticated` gets column-level `SELECT` without `publisher_token` and no write grant. The read policy reuses `kyu_lecture_member`.
- It adds `recording_id` to segments, usage and summaries, backfills it and then sets it `NOT NULL` with composite foreign keys.
- Legacy history is preserved. Every lecture that ever captured audio gets one `legacy` recording with its original timestamps, source and segments. A `pending` legacy clip becomes `failed`, because the old code could no longer settle it. That lecture's recording shows `incomplete`. Bookmarks, notes and generated summaries are untouched. Only unfinished summary claim rows (`generated_at is null`, a two-minute lock) are removed, because they carry no content.
- `lecture_summaries` changes its primary key from `lecture_id` to `recording_id`.
- `kyu_lecture_clip` is replaced with a recording-scoped signature. `kyu_lecture_manage` keeps its signature. Its old `start` and `end` actions now raise `L0409`, so the previous Azure release cannot capture against the new schema. Its `edit` and `cancel` actions are refused once any recording exists.
- New service-role functions are `kyu_lecture_recording` (start, resume, end), `kyu_lecture_sweep` and `kyu_lecture_recording_finalize`.
- A recording change sends the existing empty, private `kyu-lecture:<id>` Realtime notice. Viewers refetch and order by sequence, so reconnect catch-up is unchanged.

The legacy `capture_*` and `incomplete` columns on `lecture_sessions` are kept and no longer written.

## Final-clip root cause and fix

The physical Azure run lost a 6.48 s clip that was reserved less than a second before the deadline and had a provider receipt. The old settlement saved text only when `now < capture_deadline` and capture had not ended. End also marked every pending clip as failed. A clip reserved just before the deadline therefore had no window in which it could ever save.

Validity is now decided once, at reservation. Reservation requires the current publisher, `status = recording`, `now < deadline + 15 s`, a clip no longer than the wall time since the attempt began (plus 2 s), one in-flight clip per recording, and lecture-wide time, cost and 360-clip limits. Settlement may save text for any clip still `pending` within its 120 s processing lease. This holds after End and after the deadline. End moves the recording to `processing`, and the last settlement finalizes it. A lease that expires fails the clip and keeps its provider usage. A settlement that arrives after a sweep records its receipt without publishing text. A retried clip ID returns the existing outcome and never calls the provider again. The audio route retries the settlement RPC once, so a transport blip cannot drop a paid result.

On the client, End stops the recorder and sends the final partial clip whenever it fits the grace window, rather than only before the deadline. A final fragment shorter than 0.7 s is skipped, since it cannot be decoded. A clip upload that fails at the network level is retried once with the same clip ID.

## Interface

The Lecture Companion keeps its tabs, layout and tokens. The instructor capture card offers **New recording**, **Resume recording** (for a finished selected recording) and **End recording**, along with the lecture's used and total transcription time. A compact recording bar above the tabs shows the selected recording's date, time, duration, passage count and status. **History** expands date-grouped rows. The selection drives the transcript, the summary and the Ask Kyu context. A cited `#segment-N` link opens the recording that contains it. A warning names lost clips or an unexpected stop.

While capturing, a 28-bar meter follows the microphone's speech band from real analyser samples, written through refs without React renders. It reads Hearing speech, Listening, or a microphone check after eight silent seconds. A clip-window track and a Capturing or Transcribing indicator show where the current 12 s clip stands. At the live edge of the transcript, a new passage resolves word by word and the view follows it. If the viewer has scrolled away, a pill counts the new passages instead. A tail row shows Listening or a shimmer while the latest clip is transcribed. `prefers-reduced-motion` replaces movement with fades and a lower meter frame rate.

## Verification

Recorded separately in the [Azure staging checkpoint](../checkpoints/checkpoint-KYU-AZURE-STAGING.md#lecture-recording-history--november-23-2026).

## Staging rollout

Steps 1 to 5 ran on November 23 with owner approval. The checkpoint records the readback. Step 6 awaits an owner-approved capture window.

1. Keep `KYU_LECTURE_STT_ENABLED=false` on Azure, which is already its base setting, so no capture can start during the switch.
2. Read back hosted state: `select count(*) from lecture_transcription_usage where status = 'pending'` and the list of lectures with `capture_started_at is not null`. Record the counts of segments, bookmarks and generated summaries.
3. Apply `20261124100000_lecture_recordings.sql` to hosted Supabase as one transaction. Re-read the same counts. Segments, bookmarks and generated summaries must match. Every captured lecture must have exactly one `legacy` recording.
4. Build the release from the reviewed commit with `deploy/azure-staging/build.sh`, then run `activate.sh` as `KYU_RELEASE=<commit>-azure-stage-<date>-recordings`. The prior `a735462-azure-stage-20261123-mic-finish` release stays in `/srv/kyu/kyu/releases` for rollback.
5. Run `verify.sh`. Through the private tunnel, open the existing Discrete Mathematics QA lecture as both students and confirm that its saved transcript appears as one earlier recording.
6. With a new owner-approved capture window (same 45 s and one cent temporary limits), record twice on one lecture, resume the first, and end one attempt within two seconds of the deadline. Confirm that both students see two recordings and that the final clip saved.

The schema change is additive. The previous release cannot capture against it, because the replaced `kyu_lecture_manage` refuses the old start and end actions. Rolling back the app therefore requires transcription to stay disabled until the new release is restored. Rolling back the schema is not planned. It would need a reviewed down-migration, because summaries change primary key.

## Craft record

Pstack 1.16.0 `poteto-mode` loaded with the Feature playbook. Steps 1 and 2 ran as direct grounding and an in-thread design comparison. Step 4 delegation was skipped, because the owner's instructions keep one execution owner and one writer. Impeccable 4.6.0 `context` ran with no PRODUCT.md, as a scoped refinement of the incumbent system. The craft floor and the animate reference were read, and `detect` returned no findings on the five changed components.
