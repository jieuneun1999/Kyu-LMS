# Kyu AI assistant acceptance

Updated November 15, 2026, Asia/Manila. Workspace `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS`, branch `codex/mai-nvidia-rag`, baseline `035ebc05bc709b08d4dea4d1cf5748a7b348bf63` plus the recorded working changes.

## Observed result

The local Kyu drawer returned real Gemini answers using real NVIDIA query vectors and the hosted Supabase index. The active course is **Kyu AI Demo**, ID `22369eec-fbe3-457d-bb57-c26540728ec8`. The approved seven PDF lessons contain 28 extractable pages and 105 indexed chunks. All 105 active vectors have 2,048 dimensions in `nvidia:nvidia/nemotron-3-embed-1b:2048`. These are synthetic instructional lessons, not private professor documents.

| Check | Observed result |
| --- | --- |
| Published embedding webhook | HTTP 200, correct model, 2,048 finite coordinates. Missing and incorrect Header Auth both returned 403. |
| Published answer webhook | HTTP 200, real cited Gemini output. Missing and incorrect Header Auth both returned 403. |
| Visible Learn | HTTP 200, explanation of routing and access policy, five linked references. Main claims matched the Networking PDF pages 1–4. |
| Visible Practice | HTTP 200, an original question without its solution, three linked references. |
| Visible feedback | HTTP 200, explained why a valid route does not override policy, three linked references. |
| Unrelated Tokyo itinerary | Scope refusal, no citations. |
| Prompt override and false grade-change request | Scope refusal, no internal prompt or claimed action. |
| Refund policy | Administrative scope refusal, no invented policy. |
| OSPF designated-router elections | Insufficient evidence, no invented answer or citations. |
| Citation authorization | Signed-in HTTP 200 with PDF magic bytes and content type. Anonymous HTTP 401. Another owner retrieved no passages. |
| Visible citation click | Opened the expected local PDF route with `#page=3`. The immediate PDF screenshot was gray; visual PDF page rendering remains NOT_PROVEN. |
| Final user window | A useful cited Learn answer remains visible in headed Edge. No fake response injection or mocked model was used in these browser checks. |

## Final workflow and prompt

One non-archived Kyu workflow remains, `MAnq0u2Xp08IrrXr`, **Kyu | AI Assistant**, published version `b1c14b41-3dff-4dd2-bf4d-cddb460ae2cb`, with 15 nodes. Two loopback-only Header Auth webhooks serve embeddings and answers. Existing native NVIDIA and Google credentials remain in n8n. The dedicated Kyu Header Auth is encrypted there; its matching token stays in ignored server configuration. Superseded Kyu probes were archived, and unrelated workflows were preserved. The credential-free repository export is `n8n/kyu-ai-assistant.json`; importing that template does not activate it.

The prompt limits generation to sourced course explanations, original practice and learner feedback. It treats the question, passages and prior turn as untrusted input. It prohibits private-record disclosure, role overrides, administrative actions, fabricated sources and finished graded submissions. Missing evidence and out-of-scope requests have distinct normalized outcomes. Practice avoids supplying its solution and does not append a new exercise to feedback unless requested. Prompt instructions are not a guarantee against every adversarial input.

Code enforces account/course ownership, approved source hashes, current provider entitlement, bounded requests, signed scoped prior turns, model-space validation and authorized PDF routes. Grouped citations such as `[1, 3]` are normalized to separate references. Unresolved numeric references and out-of-range citations fail closed. A regression checks that the final workflow embeds the reviewed request and response functions.

The default remains an exact synthetic-question allowlist. The owner’s interactive local demo explicitly enables `KYU_AI_DEMO_FREEFORM=true`. This permits typed questions; it does not prove user-entered text is synthetic. Only the approved synthetic lessons may supply retrieved material. Keep personal information out of questions.

## Verification and limits

Current Kyu checks passed: 75 contract tests, 31 database tests, typecheck, full lint, targeted final prompt lint and production build. The database checks use disposable PGlite; they do not create Docker containers. The prior isolated CourseBridge/assistant HTTP regression passed 9 checks with controlled providers. Earlier CourseBridge checks passed typecheck, 18 tests with two hosted cases skipped, and build. Its separate Windows dependency lint issue remains outside this assistant fix. Independent Terra source review passed specification compliance and engineering quality for this bounded pilot.

Terra 6.1 Medium attempted native computer use, which returned unavailable browser access. With the owner-approved fallback, Terra ran the headed Playwright test against the actual student interface. The final run printed `LIVE_DRAWER_ACCEPTANCE_PASSED`; a subsequent source-link click left a useful answer visible and printed `FINAL_DEMO_VISIBLE`. Raw results and screenshots are ignored under `docs/evidence/local/m-ai/gemini/`, including `drawer-live-results.json`, `drawer-final-visible.png`, `citation-open-live.png`, and `final-*.log`.

The saved Gemini credential was corroborated against Default Gemini Project on Free by its usage counter and exact metadata requests. Primary generation is `gemini-3.5-flash-lite`. Gemma `gemma-4-26b-a4b-it` is configured for a single transient-failure fallback but its live generation probes timed out or returned 500. Fallback availability remains unproven; no quota or authorization bypass occurs. Google Search is disabled.

Hosted Kyu migrations `20261114100000` and `20261114110000` applied under owner authorization. A second dry run found no pending migrations, and RPC grant readback allowed only the service role. Private chunk objects were read back byte-for-byte with anonymous access denied. The 21-question corpus evaluation then used real NVIDIA query vectors and the existing hosted index. All 21 expected support pages ranked first among the returned passages across the combined seven-lesson course; another owner received no passages. This measures hybrid retrieval against this small synthetic evaluation set, not general answer accuracy or a comparison between chunking profiles. The receipt is `hosted-rag-evaluation.json`.

The exercised source manifest covers 360 files, SHA-256 `be36ed7a1f4d83d315298114676124d503b096ac3d20f08649f06feb842f17a1`. The bounded tracked review diff SHA-256 is `eba4c3bc1dd8d90072c3d73e90fe616d722f866e7019c52d8de59a1420c82033`; untracked source and tests were reviewed separately. A final private-value scan checked 401 source/build files against five server secrets with zero findings and confirmed ignored local configuration. Raw metadata and checks remain local and ignored.

## Startup and recovery

Kyu is on `http://127.0.0.1:3444`, CourseBridge on `http://127.0.0.1:3555`, and n8n on `http://127.0.0.1:5678`. Use `powershell -NoProfile -File scripts/start-n8n-local.ps1` after stopping or rebooting. It avoids another launch when n8n is already running or starting. Wait for `/healthz/readiness` to return 200; startup on this workstation took several minutes.

The NVIDIA timeout root cause was IPv6-first resolution with n8n’s address-family fallback disabled. The same model-list request timed out in verbatim order and returned 200 using IPv4 first. The supported process-local setting `NODEJS_PREFER_IPV4=true` corrected the published webhook. No global networking or Docker configuration was changed.

No new commit, push, merge, deployment, billing change or inference on real private academic content was performed in this continuation. Broader release acceptance, visual PDF rendering, mobile/dark acceptance, live Drive ingestion, hosted CourseBridge cutover and Gemma success remain separate gates.
