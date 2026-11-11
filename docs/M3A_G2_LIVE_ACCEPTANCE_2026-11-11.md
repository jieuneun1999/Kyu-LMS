# M3A G2 — November 11 live acceptance record

## Current result

M3A G2 ACCEPTED / DEMO_READY. The real teacher-to-student journey, teacher edit/resync, intentional disconnect/stale retention, and reconnect/recovery sync passed. The owner handled the Google safety warnings. Final independent hosted readback confirms read-only connected state, a fresh successful sync, stable canonical identities, preserved personal completion and preserved course-associated planning. No commit or push occurred.

Workspace: `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-M2`; existing branch `feat/m3a-google-classroom-sync`; HEAD/base `57ab27f1b8eade77939e095a5c238ea6633a2909`. Final application source:197 inputs, SHA256 `8889fd1347e100525bef511eed8d82c1cb91a4f90aa96267174fab7c83faf0fb`.

## Observed real journey

| Step | Evidence-backed result |
| --- | --- |
| Teacher fixture | Exact Terra 6.1 Medium used official Classroom UI, verified the authorized teacher account, and created one private synthetic pilot class and assignment. The owner confirmed the required non-school-use acknowledgment before creation. No real academic class, submission, grade or attachment was changed. |
| Student enrollment | The authorized student joined that pilot and saw the exact published description, initial November 17 deadline at 11:59 PM Manila, and Assigned status. Source identifiers are retained privately in `docs/evidence/local/g2/browser-fixture.json`. |
| Connect | Kyu QA-A's actual Settings flow reached the Google student chooser. The owner handled the unverified-app warning. OAuth callback completed and the connection showed read-only access. No new scopes were introduced. |
| First manual sync | Real course and coursework appeared in Kyu. Independent hosted readback matched the signed-in owner, connected account, external course/work IDs and source URL. Exactly one provider item was persisted, due `2026-11-17T15:59:00Z`. |
| Personal progress | Kyu Done persisted after reload; Google Classroom still showed Assigned. Kyu detail showed the source's Created state, not a fabricated submission receipt. Provider progress version2 and completion timestamp were recorded independently. |
| Teacher edit | Through official teacher UI, the same assignment was changed to “SQL normalization lab — revised G2 read pilot” and November 20 at 11:59 PM Manila. The description stayed intact. Student Classroom confirmed the edit. |
| Second manual sync | Kyu updated title/deadline on the same canonical item UUID `2e85d032-baf0-4374-aa28-4f08e561900d` and course UUID `c9df21e9-3701-4ed4-b584-1d40f14e32b1`. Duplicate count remained1. Done, progress version2, its original completed timestamp and the original M2 task content/version were preserved. |
| Screen consistency | Terra observed the revised record in Home, Courses, My Work and detail. Calendar moved the deadline from November 17 to November 20. Full description, source link and11:59PM Manila time matched. Samples remained off. |
| Isolation/concurrency | Real QA-B RLS reads hid QA-A's course and item. Its progress mutation returned404; cross-site mutation returned400; owner progress stayed unchanged. Two simultaneous authenticated sync requests returned one200/succeeded and one409/SYNC_BUSY. One canonical item remained. |
| Study planning | One run-owned personal study task was created against the real course through authenticated M2 CRUD, with idempotent create, edit/complete and reopen tested. Final state is high priority, To do, due November19 at11:59:59PM Manila, version3. Original M2 task unchanged. Its course association was independently checked and preserved after reconnect/resync. This is test data, not a new feature. |
| Disconnect | Actual Kyu Disconnect and its confirmation succeeded. Settings showed Not connected. The same provider item, Done and original M2 task stayed saved and labeled stale; no fixture fallback or deletion occurred. |
| Recovery | After the owner handled the warning, the delayed callback returned invalid_input. The normal fresh connection flow and another owner-handled warning completed successfully. Terra observed the callback and manual recovery sync; final readback confirms read_only connection, succeeded sync, the same canonical item, Done/version2 and unchanged completed timestamp. The private study task remains high-priority To do/version3 with the same owner-checked course association. No warning was bypassed. |

## Current-source verification

- 45 contract tests and17 disposable PostgreSQL tests passed.
- TypeScript passed. Lint comparison against the approved UI baseline returned0 errors,0 warnings and0 introduced findings. The comparison was slow but completed; it was not replaced with an assumed pass.
- Production build passed. Before/after source identity matched in `docs/evidence/local/g2-final/verification.json`.
- Private-value checks passed. A supplementary scan of 270 production and actual Webpack development browser artifacts found none of the three server-private values.
- 21 local HTTP/auth/callback-log checks passed on the running Webpack server. Email delivery is not claimed by these checks.
- Independent prior security/spec review remains bound to identical application, migration, contract and verification-script bytes. The only subsequent source changes are the verified local bundler fallback in `next.config.ts` and the corresponding development command in `package.json`.

Raw receipts are ignored and private: `g2/real-sync-first.json`, `g2/real-sync-edited.json`, `g2/live-isolation-and-concurrency.json`, `g2/course-planning-first.json`, and the `g2-final` verification files. Previously approved hosted migration and ledger readback remain unchanged.

## Rendered acceptance

Terra used the requested GPT-6.1 Terra Medium route for all graphical work. Actual browser extension control recovered on a documented retry after earlier transport failures; the owner's screenshots already showed permissions enabled. No settings change was needed or made.

Desktop light and dark views were captured and inspected. The actual original desktop viewport measured 1912×932. Mobile measurement confirmed inner/client width 390, height 844 and scrollWidth 390. Settings and detail were visually inspected in light and dark mode using the documented page screenshot method. A focused keyboard check reached the personal-progress control. This is not a comprehensive accessibility audit.

An earlier screenshot method used desktop bounds despite a successful mobile CSS viewport override; those images were not misrepresented as mobile proof. Later page captures supplied the actual390×844 views, including the dark detail after a bounded retry. Captures remain inline in the Terra tool transcript. The exposed documented capture interface did not provide artifact-file export; no local screenshot paths or synthetic images are claimed. Final Settings and assignment-detail measurements were1440×900 with scrollWidth1440 and no horizontal overflow. Detail was remeasured after navigation: devicePixelRatio1 and visualViewport scale1. A fresh light capture filled the viewport; the exact-size dark detail capture occurred during the theme transition. Settled dark detail had already been inspected on mobile and the earlier desktop view. The cause of a prior smaller capture region was not established. After reset, the actual restored desktop viewport measured1912×885; light My Work was left open.

## Local runtime repair

The original3444 process was absent. One owned replacement accepted TCP connections but stalled at Turbopack proxy compilation. The dev cache was preserved under `.next/dev/cache/turbopack-g2-debug-20261111` for a cold comparison; cold startup progressed to sign-in but still timed out. The Tailwind loader itself produced the required utilities independently in about 300 ms.

The installed Next.js guide documents `--webpack`. The same existing Tailwind loader now runs as a nested CSS preprocessor rule, retaining Next's built-in CSS handling. An initial top-level rule disabled that handling and failed on raw CSS; the observed error was corrected. Webpack sign-in then returned HTTP200 with styled rendered pages. The standard local dev command now selects this working mode; production build remains the existing Turbopack command and passed.

Only owned servers were stopped during controlled comparisons. No system security setting, package version, global configuration, provider scope or production deployment changed. The current server is unified exec session13071, port3444. The runtime-generated AGENTS footer removal was restored to its exact baseline bytes.

## Final scope and handback

The G1 connection UI and G2 manual read synchronization are accepted for the private development pilot. The live Google outage/revocation/expiry matrix was not artificially induced in full: malformed responses, insufficient scopes,401/403/404/429/5xx, timeout and retry cases have deterministic injected-provider coverage, separately from the actual teacher/student and disconnect/reconnect evidence. This is DEMO_READY, not a production release or G3–G6 submission acceptance.

The authenticated workspace is left on My Work with three real saved items: the revised Classroom assignment Done, the course-associated preparation task To do, and the original M2 task Done. Google Classroom still showed Assigned during the comparison; Kyu personal completion did not submit coursework.

The current source remains197 inputs/SHA2568889fd1347e100525bef511eed8d82c1cb91a4f90aa96267174fab7c83faf0fb. Current full automated checks and the supplementary browser-artifact scan passed. Post-reconnect real HTTP/RLS and simultaneous sync checks passed again. Final hosted readback records last_sync_at2026-11-11T01:29:13.310365Z, stable identities, one provider record and studyTaskAssociationPreserved=true. Timestamps in raw receipts are UTC; client observations use Asia/Manila.

No further implementation, migration or server restart is required for this accepted slice. Commit/push, merge and deployment remain unperformed. [Accepted checkpoint](checkpoints/M3A_G2_2026-11-11_ACCEPTED.md) owns resumption.
