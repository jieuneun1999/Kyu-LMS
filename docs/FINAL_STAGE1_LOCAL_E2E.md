# Stage 1 local end-to-end evidence

The branch `codex/final-stage1-closeout` is based on `98a40b4a01d696049f5c782af74b6aeeebe63ee7`. The first isolated standalone Kyu build was `9SRQ_uccANS4eQhZlxnku`. It ran through the fixed loopback application origin on 3460 with immutable assets on 3461. The original 3444 proxy still used its earlier preview upstream. Service receipts and screenshots stay in ignored `docs/evidence/local/final-core/`.

| Check | Observed result |
| --- | --- |
| Kyu Server Actions and Auth | `node scripts/verify-final-core-sign-in.mjs --stage1` exited 0. One invalid password was denied. Two existing QA users signed in on the real form action, returned their own identity, refreshed their sessions and signed out locally. |
| Personal task HTTP and RLS | `node scripts/verify-m2-live.mjs http <existing-project-ref> --stage1` exited 0 with ten live checks. The test created, replayed, edited, completed, reopened and deleted the exact run-owned record. The database readback confirmed deletion and separation from provider submissions. The other QA student could neither read nor update it. |
| Google local contract | `node scripts/verify-google-live.mjs <existing-project-ref> --production-http --submission --stage1` exited 0. Seven checks verified same-origin and workspace binding, official-status read-only fallback, denial of another student's item, and invalid callback state cleanup. The HTTP endpoint denied new Google OAuth as designed. |
| CourseBridge session | Hosted CourseBridge returned `backend: supabase`. A fresh approved QA session opened the student page with HTTP 200. Logout returned 200. The server then redirected that same session to login with HTTP 307. |
| Seven subject index | Read-only Supabase confirmed seven approved active lesson records and 15 real 2,048-dimensional vectors each. The first candidate's Courses view had exactly seven unique expected course links. |
| n8n authentication | Readiness returned 200. Both existing webhook routes returned 403 with missing and incorrect Header Auth. The local service also answered readiness through the Ethernet interface, which prevents accepting the loopback-only security gate. |
| Responsive baseline | Terra reproduced the approved Home numeral covering the greeting at 390 px on the old build. The first candidate fixed the narrow phone view but the date still overlapped at 768 px. The responsive rule was revised to use the actual card width. |

The interim visual harness was interrupted during its first Learn case to prevent spending additional requests on a superseded candidate. Local logout for that isolated session was not confirmed. The separate tablet screenshot and seven-course readback sessions signed out locally. Scope every cleanup to a conclusively identified QA session.

## Revised production candidate

Kyu build `kI3Ni4BHVc_t8154mpHbD` and CourseBridge build `2wfiMjETwZDNlzUMprRF2` passed standalone builds. The CourseBridge launcher and packager now handle Next.js tracing the nested workspace directory. Both launches returned ready with the existing hosted backend, using only the ignored server environment.

Terra 6.1 Medium verified the revised Home on 360, 390, and 768 px. Each displayed the date numeral beside the greeting without overlap. The 1440 px layout matched the baseline geometry. The full matrix covered Home, Courses, My Work, Settings, and the course workspace in eight viewport and theme combinations. All 40 route checks returned 200 with no horizontal overflow. The existing AI drawer input was visible in all eight combinations.

The revised candidate passed the loaded browser task flow for sign-in, high priority and Manila due date, create, refresh, edit, Done, reopen, Home and My Work visibility, and deletion. A fresh hosted readback confirmed zero records for the exact original and edited QA titles from both runs. The browser sign-out control was not reached after the Settings tab opened on Appearance. Those closed browser contexts have no retained session credential for scoped sign-out. The separate Server Action and HTTP identity runs confirmed their own local sign-outs.

A disposable CourseBridge instance on 3561 ran the actual HTTP provider while the Kyu E2E harness used its migration-backed local RPC fixture. `COURSEBRIDGE_URL=http://127.0.0.1:3561 npm run test:e2e:m3b` exited 0 with eight checks. It verified teacher publication, student PKCE, sync, actual PDF and idempotent retry, teacher receipt and feedback, same-item deadline resync, unsupported files, and disconnected token denial. This test did not touch the hosted course catalogue. The fresh native PostgreSQL runner passed two more cases with no skips, including privilege-drift denial, persistence after restart, and concurrent idempotency. Its Storage fixture exercised a controlled HTTP boundary.

Fresh deterministic regression recorded 85 Kyu contracts, 32 tracked database checks, and 21 CourseBridge default tests passing, with two native cases skipped only by the default runner. The current Cloudflare HTTP verification again passed 80 hashes and cache and privacy checks. See the [handoff](FINAL_STAGE1_CLOUDFLARE_AZURE_HANDOFF.md) for measured package usage.

`node scripts/verify-final-core-assistant.mjs --stage1` passed eight endpoint cases, including grounded Learn, Practice, and signed feedback, Plan, refusal, abstention, anonymous denial, and unavailable-course denial. All seven approved PDF responses returned HTTP 200 with `private, no-store` and their exact SHA-256. Anonymous requests for each returned 401. The visible browser returned answers for seven subjects. Six had citation actions, four of those reached the PDF response from a click in that run, and one mobile DSA case also confirmed its exact bytes. The Networking browser answer lacked a verified citation. Two native mobile viewer attempts did not visibly paint the DSA lesson despite HTTP 200, so the raw byte checks do not close the rendering gate.

The standalone packaging command produced `build/final-core-node-ROWI1j` for the revised Kyu and CourseBridge builds. Kyu and CourseBridge typechecks and lint completed with the owner-only local experiment and generated directories excluded. The private-value scan found zero matches for nine configured values. The three exact CourseBridge retirement records still read as archived.

The reader candidate `VNAP4P0Lg9-RRsxEgyQ19` compiled and started on the same isolated origin. All seven private PDF hashes and anonymous 401s passed again. The current Auth form replay also passed. Fresh serial contracts passed 85 of 85. Typecheck initially found generated CourseBridge staging files through Kyu's broad source glob. Excluding `build/` restored a clean typecheck. The CDN verifier initially caught one manifest entry hashed before Next finished writing it. After Next exited, the generated and packaged bytes were identical for every asset, so only the stale manifest entry was reconciled. The packager now requires the standalone output and checks source bytes before copying. All 84 exact asset hashes then passed.

Terra observed successful CDN delivery of the PDF.js worker and the page metadata. The first fit-width reader sometimes stayed in a pending paint state. A browser-only diagnostic that kept the invisible canvas in the layout rendered readable DSA text and a table at 390 px. This suggested a size feedback loop without establishing the exact resize sequence. The source keeps the canvas layout while it paints. The current-source reader replay is tracked separately from that diagnostic.

## Final candidate

Kyu `KGyMxSi7mfzMsJkJBVV0H` compiled, passed TypeScript, and returned ready on the isolated production origin. `verify-cloudflare-assets.mjs --stage1` again exited 0 with 84 current hashes. In isolated Edge, blocking 13 asset requests still left HTML and authenticated `/api/me` available. Restoring asset requests and reloading returned 200. The browser observed 30 loaded scripts, four stylesheets, and successful My Work navigation. Scoped UI sign-out was confirmed in that same context. See `stage1-final-asset-recovery.json`.

The final auth form, task HTTP/RLS and Google HTTP replays exited 0. The current-source private-value scan found zero matches across 611 source files and 612 browser files. The final desktop Networking Learn response displayed a citation, and clicking it returned PDF HTTP 200 with an authenticated SHA-256 matching the Networking lesson. The final mobile reader loaded the worker at the asset origin. Direct export of the browser canvas showed readable DSA lesson text and the reference table at 390 px. At 360 px it displayed Page 2 of 4, a nonblank 328×463 canvas, and no page overflow. The tool-generated canvas locator screenshot sometimes returned a blank 1×1 capture, so the source-sized canvas export supplies the visual proof. The interaction run did not yet verify zoom and page navigation.

The last 360 px interaction replay clicked Zoom in, but Fit width did not appear within the 20-second observation window. The width changed from 318 to 328 px during sampling. The isolated session signed out successfully. This result establishes initial fit and content, with controls still open. The disposable CourseBridge browser's last upload retry timed out before sign-in, so the PDF and DOCX UI upload matrix cannot be inferred from the successful provider HTTP tests.

The final build's private citation harness exited 0 with seven exact PDF hashes, seven anonymous 401 responses, and scoped logout. A separate two-account run exited 0 after the retired lesson, another student's PDF, and another student's selected course each returned 404. Raw results are `stage1-citation-readback.json` and `stage1-ai-isolation.json`.

| Final regression command | Result |
| --- | --- |
| `node --experimental-strip-types --import ./tests/helpers/register-paths.mjs --test --test-concurrency=1 tests/contracts/*.test.mjs` | Exit 0, 85 passed. The concurrent attempt had one failure during the slow build. |
| `node --test` with the Git-tracked `tests/database/*.test.mjs` paths | Exit 0, 32 passed. The local incident-only file was outside the published suite. |
| `npm --prefix coursebridge test` | Exit 0, 21 passed and 2 native cases skipped by this runner. |
| `node --conditions=react-server scripts/verify-coursebridge-native.mjs` | Exit 0, two native PostgreSQL 17.11 cases passed with no skips. |
| `npm run typecheck` and `npm --prefix coursebridge run typecheck` | Exit 0 after excluding the generated release directory from Kyu's source check. |
| `npm run lint` and `npm --prefix coursebridge run lint` | Exit 0 with generated outputs and operator-only files excluded. The final reader's focused lint also exited 0. |
| Kyu `npm run build` and CourseBridge `npm --prefix coursebridge run build` | Exit 0. Builds `KGyMxSi7mfzMsJkJBVV0H` and `2wfiMjETwZDNlzUMprRF2`. |
| `node scripts/stage-final-core-node.mjs --stage1` | Exit 0. Both exact builds and the existing public CourseBridge CA are present. Recursive readback found no `.env` files. |
