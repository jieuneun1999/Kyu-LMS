# Stage 3 local verification

The implementation starts from Antigravity’s Stage 2 tree at `b599fdf1bfdf8a08b0824c5448df19bc32521b6d`. The local test environment uses isolated test identities and PostgreSQL via PGlite. Auth REST is a test shim, and Realtime SQL is exercised with an isolated function stub. The test identities, generated lectures and fixture transcripts are confined to this environment. Production UI only reads persisted records for the active account.

## Reproduce the local preview

Run these commands from the Stage 3 worktree. They use only the two loopback ports named here and do not read the main worktree’s `.env.local`.

In the first PowerShell terminal:

```powershell
node tests/e2e/stage3-local-sandbox.mjs
```

In the second PowerShell terminal:

```powershell
$env:NEXT_PUBLIC_SITE_URL = 'http://127.0.0.1:3473'
$env:NEXT_PUBLIC_SUPABASE_URL = 'http://127.0.0.1:3474'
$env:NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_loopback_fixtures'
$env:SUPABASE_SECRET_KEY = 'stage3-loopback-service-fixture'
$env:KYU_LECTURE_STT_ENABLED = 'false'
$env:KYU_LECTURE_AI_ENABLED = 'false'
$env:KYU_AI_KNOWLEDGE_ENABLED = 'false'
$env:KYU_BUILD_TARGET = 'catalogue-local'
node node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3473
```

Open [Kyu sign-in](http://127.0.0.1:3473/sign-in) using `instructor@kyu.example.invalid`, `student-a@kyu.example.invalid`, `student-b@kyu.example.invalid`, or `outsider@kyu.example.invalid`. The disposable password is `Stage3SandboxOnly` for all four. Open Networking Fundamentals, then Lectures. The [sandbox identity map](http://127.0.0.1:3474/_sandbox) shows the course ID for each account. IDs change when the sandbox restarts. The normal `/api/health` route requires an HTTPS Supabase origin. The localhost smoke check uses the sign-in and lecture routes.

## Evidence

- Final source passed ESLint, TypeScript, 90 contract tests and 37 isolated database tests. The production build exited 0 with build ID `WF56wlavxV_RjIikM0k6o`. The client asset scan found zero private-key patterns or server-only fixture sentinels. Source hashes and logs are in ignored `docs/evidence/local/stage3/`.

- `node tests/e2e/stage3-local-http.mjs` verified through the Kyu HTTP routes that the assigned instructor could publish, edit and cancel a lecture. The two students could read it through their own mapped course IDs. The outsider, a student using the instructor’s course ID, a student mutation, an invalid Meet URL and a wrong-origin write were denied. Notes and bookmarks persisted privately. Disabled STT blocked starting a session.
- GPT-6.1 Terra at medium drove isolated Playwright Edge after Unified CUA timed out before opening the page. Terra published a lecture, opened the companion, confirmed the Meet anchor’s new-tab attributes, and saved and reloaded notes. Both students saw the lecture and had no instructor controls. The outsider saw no lectures.
- Edge measured matching viewport and document widths at 1920, 1440, 1280, 768, 390 and 360. The 390 light check was repeated after the layout settled. Blueberry Sorbet dark was visually checked at 390 and 1440. Other theme variants were not replayed. Screenshots stay in ignored `docs/evidence/local/stage3/`.
- Settings showed Google Classroom and Teams-style Simulated LMS. The sandbox has no live connection metadata. The code and regression checks preserve those integrations.
- The audio contract decodes a complete WebM/Opus and WAV with real FFmpeg, detects malformed and overlong input, and sends the actual transcription JSON contract to a deterministic test transport. The isolated migration checks privacy, admission, idempotent clip replay, usage accounting and private notification records. Neither test opens a real Google Meet call, a real microphone or a hosted Realtime socket.

## Remaining verification

A second, provider-mocked development preview timed out before completing its HTTP smoke test. The tool then blocked the production-mode launch of the isolated mocked-provider runner. The combined audio and approved-summary HTTP test in `tests/e2e/stage3-local-audio-http.mjs` has not passed. The route tests above, PostgreSQL authorization and settlement tests, and imported transport tests are independent proof.

The standalone trace warned that 27 files in the shared Windows dependency junction fell outside the trace root. The production compilation succeeded. A portable standalone launch is unverified from this worktree.

## After approval

Use the authorized course mapping from the security handoff. The instructor must first create an ordinary Google Meet meeting and paste its URL into the lecture form. Use two student sessions and an outsider. Verify actual Meet join, one approved short OpenRouter clip, published transcript arrival to both students, reconnect catch-up, permitted AI summary with citations, and microphone stop on the demo workstation. Replay the existing provider and course-PDF paths against the authorized test workspace.
