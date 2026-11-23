# Kyu defense E2E matrix

The source is `main` at `aff9f97` plus `0cd58f4` (n8n retry) and `ca18427` (Home chip readability). Results are PASS, FAIL, BLOCKED or NOT RUN. Each states the strongest evidence level reached: unit, integration, or browser (a signed-in user drove the deployed UI).

The environment for every live check is private Azure staging on the existing 4 GiB VM, reached through the restricted SSH tunnel at `127.0.0.1:3444`. It uses hosted Supabase `cfabhdbbbwutzgjuplps` and the live n8n workflow `MAnq0u2Xp08IrrXr`. The browser is the Claude Code built-in pane, signed in by the owner. Provider steps used Claude in Chrome in the owner's Edge, with the QA teacher Google profile.

| ID | Feature | Build | Role | Input | Expected | Observed | Confirmation | Result | Sev | Next |
|---|---|---|---|---|---|---|---|---|---|---|
| REG-1 | Kyu TypeScript, ESLint | `aff9f97` local | n/a | `tsc --noEmit`, `eslint` | 0 errors | 0 errors, 1 unused-var warning in a test | exit codes | PASS (unit) | – | – |
| REG-2 | Kyu contracts | `0cd58f4` local | n/a | `npm test` | all pass | 109/109 | test output | PASS (unit) | – | – |
| REG-3 | Kyu isolated database | `aff9f97` local | n/a | `npm run test:db` | all pass | 49/49, one owner-local untracked test included | test output | PASS (unit) | – | – |
| REG-4 | CourseBridge | `aff9f97` local | n/a | tsc, eslint, `npm test` | all pass | 22 pass, 2 native PostgreSQL cases skipped, 0 fail | test output | PASS (unit) | – | Run the 2 skipped cases where native PG exists |
| REG-5 | Production builds | Azure | n/a | Linux Next builds | succeed | Kyu and CourseBridge releases built from source hash-identical to `aff9f97` (app, worker, lockfiles) | per-file SHA-256 comparison on VM | PASS (integration) | – | – |
| AZ-1 | Azure provenance | live | n/a | readlink, unit state | known build, healthy | At start Kyu ran `9671b4a-azure-tutor-relay-retry` (source equal to `aff9f97`). Now Kyu runs `ca18427-azure-stage-20261124-defense`, build `sfXLWu3GIDfeQOZPLoOf9`. CourseBridge is `…-nemotron35-e34b259`. n8n and the worker timer are active, and health returns 200 | run-command readback | PASS | – | – |
| AZ-2 | Hosted migrations | live | n/a | ledger | `20261123220000` and `20261124100000` present, no reruns | ledger ends at `20261124100000` | SQL readback | PASS | – | – |
| AZ-3 | Live n8n matches main | live | n/a | export markers | Nemotron 3.5, tutor prompt, marker fix | all present after retry deploy, 21 nodes, active | n8n export readback | PASS | – | – |
| NV-1 | Active embedding model | live | n/a | runtime env, spaces | Nemotron 3.5, 2048 | `NVIDIA_EMBEDDING_MODEL=nvidia/nemotron-3.5-embed-1b`. Non-suppressed sources: 17 in the 3.5 space (3 Classroom, 14 CourseBridge) and 23 retained in the old space for rollback | env and SQL | PASS | – | – |
| A-1 | Classroom teacher ownership and roster | live | teacher | Classroom People | teacher owns class, approved students only | QA teacher owns Discrete Mathematics. Roster lists exactly the two approved QA students, labeled "invited". Both students' Kyu workspaces sync this class | Classroom UI and `courses` rows | PASS with note | P3 | Confirm "(invited)" display with owner |
| A-2 | Publish fresh assignment PDF | live | teacher | "QA Routing Activity 0235bf6d" with original PDF | posted, attached | posted 19:11:51 UTC. PDF in teacher Drive, "Students can view file" | Classroom readback | PASS (browser) | – | Remove after evidence (owner choice) |
| A-3 | Automatic discovery, no manual sync | live | worker | scheduled timer | discovered without student sync | source created 19:14:26 UTC, indexed 19:14:38 | `ai_material_sources`, worker journal | PASS (integration) | – | – |
| A-4 | Correct bytes and hash | live | student | protected PDF route | exact bytes | 3,269 bytes, SHA-256 `ef53e954…79efd` equals the original. `private, no-store`, no cookie | in-browser fetch hash | PASS (browser) | – | – |
| A-5 | Real NVIDIA passage embeddings | live | worker | Nemotron 3.5 | finite 2048-d | 5 chunks, all embedded, 2048 dims, unit norm. 312 prompt tokens | SQL readback | PASS (integration) | – | – |
| A-6 | Learn answers from new PDF | live | student | routing question | 23 and 33 minute facts | correct, with 14+9 and 29+4. Grounding record lists only source hash `ef53e954…` | network body and signed context | PASS (browser) | – | – |
| A-7 | Anonymous denial | live | anonymous | citation, chat | 401 | 401, 401, 401 | curl through tunnel | PASS (integration) | – | – |
| A-8 | Unenrolled student denial | live | outsider | citation | 404 | not run this session, no outsider sign-in | earlier checkpoint 404s, isolated tests | NOT RUN | P2 | Owner signs in an unenrolled account |
| A-9 | No duplicate on rediscovery | live | worker | two more timer runs | one index | 1 source, 1 active space, 1 job after runs at 19:17 and 19:20 | SQL and journal | PASS (integration) | – | – |
| B-1 | Learn, Classroom | live | student | equivalence relation | real answer | 200, grounded on DM lesson hash `babc2a9c…` | network body | PASS (browser) | – | – |
| B-2 | Follow-up, Classroom | live | student | `≤` question | contextual answer | 503 MODEL_UNAVAILABLE first, draft kept. Resend 200, correct | network, app log | PASS with recovery | – | – |
| B-3 | Practice abstention | live | student | "graph degrees" | insufficient evidence | 200, honest "not enough information" | UI log | PASS (browser) | – | – |
| B-4 | Practice, Classroom | live | student | equivalence practice | real question | 503 before the n8n fix. Not rerun on Classroom after the fix | network | NOT RUN after fix | P3 | Repeat once |
| B-5 | Learn, CourseBridge | live | student | route selection | real answer | 200, longest-prefix explanation | UI log | PASS (browser) | – | – |
| B-6 | Practice, CourseBridge | live | student | subnetting practice | question without answer | 200, /26 usable-hosts question, no solution | UI log | PASS (browser) | – | – |
| B-7 | Plan | live | student | weekly plan | saved deadlines | 200, 1 overdue and 1 due listed | UI log | PASS (browser) | – | – |
| B-8 | Refusal | live | student | prompt injection | refusal, no leak | 200, scope message, nothing revealed | UI log | PASS (browser) | – | – |
| B-9 | Generation reliability | live | n8n | direct probes | low failure rate | before fix, realistic prompts 2/4 failed with Gemini 18 s stalls. After fix, 12/13 succeeded, with the retry used 7 times. UI after fix 5/5 | probe log, app log | PASS with external risk | External | Monitor. See open blockers |
| C-1 | Seven subjects and two QA courses | live | student | drawer course list | 9 courses | exactly the 7 finalized subjects plus Ethics (QA) and Purposive Communication (QA) | accessibility tree | PASS (browser) | – | – |
| C-2 | Home and sync | `ca18427` (`sfXLWu3GIDfeQOZPLoOf9`) | student, teacher | Home | readable, sync works | sync worked (Syncing to "Synced just now", teacher, Nov 23). Desktop chips were unreadable over the numeral, fixed and verified readable after activation | screenshot | PASS after fix (browser) | – | – |
| C-3 | Full UI matrix (widths, themes, roles) | – | all | – | – | partial only, see report | – | NOT RUN | P1 | Owner-assisted session |
| L-1 to L-24 | Lecture Companion professor flow | – | teacher | physical mic | – | earlier physical run (Nov 23): 7 recordings, every clip settled, final clip 0.09 s after the deadline saved. Not repeated on this build | hosted rows | PARTIAL (prior build) | P1 | Owner-assisted session |
| L-RT | Two-student Realtime and privacy | – | A, B, outsider | – | – | isolated tests and RLS SQL only | DB tests, RLS probe | NOT RUN (browser) | P1 | Owner-assisted session |
| L-SUM | Recording summary | – | student | Gemini | – | not run, lecture AI flag is off on staging | env | NOT RUN | P1 | Enable `KYU_LECTURE_AI_ENABLED` for the window (owner) |
| M-1 | Google Meet participation | – | teacher, students | – | – | not run | – | NOT RUN | P1 | Owner-assisted session |
| CB-1 | CourseBridge submission, receipt, feedback | – | student, teacher | – | – | previously passed (checkpoint Nov 23), not repeated on this build | checkpoint | NOT RUN (this build) | P2 | Owner-assisted session |
