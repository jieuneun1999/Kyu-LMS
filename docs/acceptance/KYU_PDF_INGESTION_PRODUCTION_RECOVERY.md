# Production PDF ingestion and transcription recovery

**December 1, 2026. `KYU_PDF_INGESTION_RECOVERED_WITH_ACCEPTANCE_GATES`.** All three incident PDFs have active production indexes. The owner reported a successful test, and production stored two new transcription clips after the repair. Full PDF acceptance still requires fresh uploads from both providers and signed-in student assistant responses.

## Confirmed causes

- The Azure knowledge worker loaded `kyu-pages.env` after `tutor-model.env`. The later file selected `nvidia/nemotron-3-embed-1b`. The existing private n8n webhook returned HTTP `400` with `EMBEDDING_INPUT_LIMIT` for that model in both passage and query mode. Both Kyu app services already used `nvidia/nemotron-3.5-embed-1b`. The same relay returned HTTP `200` and nonzero finite 2,048-dimensional vectors for both modes with that model.
- The two Simulated Microsoft Teams PDFs had a current revision, an accessible reader, a current course and provider account, and a due unleased job. The worker's legacy pilot owner and course filters excluded their eligible reader and course. The deployed command already allowed both providers.
- `ffmpeg` was absent on the new Azure VM. Both Kyu app services had transcription enabled and an OpenRouter credential configured. WebM audio failed in Kyu's decoder before the OpenRouter request. Supabase recorded a failed December 1 recording and no December 1 clip reservations at the pre-repair check.

## Applied repair

The starting GitHub `main` was `7e2944ad95934cc09930513bbc0b1fa1e6886827`. The worker still ran the live release at `/srv/kyu/workers-fb5112e`. The [production drop-in](../../deploy/final-core/98-production-knowledge.conf) made `tutor-model.env` the final worker environment file and cleared the pilot owner, file-hash, and course settings in the worker only. The existing timer remained active. One worker start processed the due recovery jobs using normal leases and provider authorization.

Ubuntu package `ffmpeg` version `7:6.1.1-3ubuntu5` was installed on `vm-kyu`. The production decoder converted one synthetic Opus WebM clip to one second of 16 kHz WAV under each active Kyu app service user. The app services kept their configured OpenRouter transcription path. This repair shipped as VM configuration and package changes.

## Production readback

| Material | Index activated, PHT | Attempts on active job | Chunks |
| --- | --- | ---: | ---: |
| OOP Lesson 02 | 10:14:59 AM | 2 | 17 |
| Networking Course Material | 10:14:52 AM | 1 | 13 |
| Networking Course Material 2 | 10:15:03 AM | 1 | 16 |

At 10:15:23 AM PHT, each had one active current-revision index in `nvidia:nvidia/nemotron-3.5-embed-1b:2048`, no pending job for the revision, and no failure on the active job. Earlier failed jobs remain in history. The two prior indexes kept their original activation times and their 22 and 21 chunks.

The Azure journal recorded all three successful jobs. The timer was enabled at boot and fired successfully at 10:15:42 and 10:19:57 AM PHT. The production drop-in matched the checked-in file byte for byte. The n8n workflow was active and hosted the embedding node. Synthetic requests and the persisted vectors verified the relay. The workflow does not retain successful execution records.

The hosted retrieval function found all three sources for authorized readers. Four Classroom student scopes retrieved OOP Lesson 02. An unrelated Teams course scope returned neither Networking source. This readback used stored vectors and returned metadata counts. Signed-in assistant response checks remain open.

The transcript usage table recorded two new saved clips after repair, with the latest reserved at 10:17:10 AM PHT. The owner accepted one live test as sufficient for this repair.

The local production build and TypeScript check passed. ESLint exited zero with one pre-existing unused-variable warning. The Windows checkout needed LF line endings in two source files for existing exact-text tests. Contracts finished with 261 passed and one Windows FFmpeg test skipped. The decoder passed on `vm-kyu`. The database suite passed 75 of 75 tests.

## Rollback reference

The VM has the previous worker unit and drop-ins at `/root/kyu-pdf-recovery-20261201T021447Z-tWckVR`. If rollback is authorized, move aside only `98-production-knowledge.conf`, reload systemd, and verify the timer. That reintroduces the old environment order and pilot filters. Preserve the existing indexes and the previous worker release. The standard `ffmpeg` package is already required by the Azure bootstrap. Keep the old VM off.
