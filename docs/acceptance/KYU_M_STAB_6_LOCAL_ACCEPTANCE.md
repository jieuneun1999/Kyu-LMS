# M-STAB-6 real-account local acceptance and handoff

**Result** `DEMO_READY_WITH_EXTERNAL_BLOCKERS` for Google Classroom, teacher posting, teacher-shared course knowledge, fast sync and the DeepSeek assistant on the local candidate against hosted Supabase. CourseBridge acceptance, the Azure rollout and several owner-side settings remain open.

Executed by Claude Code on November 28, 2026, on branch `claude/kyu-m-stab-6` (from Codex integration `d757d3d`) and pushed to `Kyu-stabilization`.

## Runtime that was tested

| Piece | Where | Notes |
| --- | --- | --- |
| Kyu | Local production build, `http://127.0.0.1:3444` | `KYU_GOOGLE_CLASSROOM_PACKAGED_LOOPBACK=true` is required for a production build on loopback |
| CourseBridge | Local build, `http://127.0.0.1:3555`, hosted `coursebridge` schema | Not accepted in this run |
| Supabase | Hosted `cfabhdbbbwutzgjuplps` | Auth, data and knowledge |
| n8n | Local, `127.0.0.1:15678`, task broker `15679` | Windows reserves TCP 5677–5776 on this host, which silently blocked 5678 and the runner broker on 5679 |
| Study model | OpenRouter `deepseek/deepseek-v4.1-flash`, fallback Gemini `gemini-3.5-flash` | Local n8n only. Azure n8n is unchanged |
| Embeddings | NVIDIA `nemotron-3.5-embed-1b`, 2048 dimensions | Through local n8n or the Azure knowledge worker |
| Scheduler | Local `academic-sync-worker.mjs --loop --concurrency=4` | Acts on every due hosted account |

Launchers live in the ignored `docs/evidence/local/m-stab-6/` folder (`start-local.ps1`, `start-n8n.ps1`, `start-scheduler.ps1`, `start-knowledge-worker.ps1`).

## Hosted changes applied with owner approval

1. Migrations `20261128040000`, `090000`, `100000`, `110000`, `130000` and CourseBridge `20261128120000`. Row counts and data fingerprints matched before and after.
2. Migration `20261128150000_teacher_shared_course_knowledge` and `20261128160000_sync_activity`.
3. The three lesson PDFs (DM, OOP, TECH Lesson 01) were reset and re-embedded from zero. The 7 discovery rows, 3 sources and 130 chunks were backed up first to the ignored `lesson-knowledge-backup.json`.

The live public build `f0fe424` cannot set progress on provider coursework after migration `100000`, by design.

## What was built in this run

| Change | Files |
| --- | --- |
| Classroom submission panel shows the same four-step track and receipt as CourseBridge | `submission-panel.tsx` |
| Work-type labels: short-answer, multiple-choice and quiz assignment | `provider-label.ts`, course and work pages |
| Real attachment titles in Course Materials; course name instead of `COURSE` | `material-discovery.ts`, `personal-tasks/client.ts` |
| Teacher posting: Home card, form and `POST /api/teaching/assignments` creating Kyu-associated Classroom assignments | `teacher-assignment-card.tsx`, `teacher-assignments.ts`, `features/teaching/*`, consent mode `assignments` |
| Student turn-in through Kyu for every connected student, not one pilot account (`GOOGLE_CLASSROOM_SUBMISSIONS_ENABLED`) | `config.ts`, `connection.ts`, `submission.ts` |
| Teachers-only course knowledge: only teacher syncs discover and index files; students read through posts in their own synced classwork | `read.ts`, migration `150000` |
| Fast sync: active users about every 60 s, idle every 15 min, pull-forward on workspace open, immediate after a Kyu post, 30 s visible-tab refresh, 4 parallel scheduler lanes | `sync/service.ts`, both provider `sync.ts`, `academic-data` route, `academic-data-boundary.tsx`, `academic-sync-worker.mjs`, migration `160000` |
| Embedding relay accepts any loopback port; reported study models include DeepSeek and Gemini 3.5 Flash | `embeddings.ts`, `n8n-answer.ts` |
| Worker can be limited with `--only=google` | `scripts/ai-ingest.mjs` |
| Live local workflow export | `n8n/kyu-ai-assistant.deepseek-local.json` |

## Verification

| Check | Result |
| --- | --- |
| Contract suite | 161/161 |
| Database suite, PGlite with every migration | 62/62, including the new teacher-shared knowledge test |
| Typecheck and lint | Clean |
| Production build | Passed. Incremental `.next` caches crash on this host; clean builds pass |

## Real-account evidence

| Scenario | Account | Observed | Result |
| --- | --- | --- | --- |
| Reconnect Classroom | Brian (`briautomates`) | Initial sync succeeded. Two announcements, a material, a short-answer question, a Forms quiz and assignments synced with real types and states | Pass |
| New teacher posts on classroom.google.com | jieunminn → Brian | Multiple-choice question, PDF material, announcement and a deadline change arrived after one sync | Pass |
| Newly joined class | Brian joined `CONTEMPORARY` | Appeared after one sync without reconnecting | Pass |
| Teacher posts from Kyu | jieunminn | Published to RIZAL, verified as Kyu-associated `ASSIGNMENT` | Pass |
| Student turns in from Kyu | Brian | Google readback `TURNED_IN` with `ETHICS_Group Project.pdf`; teacher sees it in Classroom | Pass |
| Teachers-only rediscovery | jieunminn | All three lessons rediscovered by the teacher account only | Pass |
| Re-embedding | NVIDIA 3.5, 2048 d | DM 21, OOP 22, TECH 22 chunks | Pass |
| Scheduler | 8 Classroom accounts | Every run succeeded in 2.4–14.9 s per account | Pass |
| New Kyu account | Owner | Registration and confirmation worked after adding the redirect URL | Pass (owner-reported) |
| DeepSeek webhook | Synthetic passage | Answer 1.9 s, $0.0000736; insufficient and out-of-scope outcomes correct | Pass |

### Assistant chat, Discrete Mathematics, as Brian

| Turn | Mode | Outcome |
| --- | --- | --- |
| 1 | Learn: what is a proposition | Grounded answer from the indexed lesson; labelled illustration; states what the lesson does not cover |
| 2 | Learn follow-up | Used prior context; gave implication from the lesson; declined to add connectives the lesson lacks |
| 3 | Practice: ask for a question | One original question, no answer |
| 4 | Practice: answered with the converse | Identified the converse and gave the correct contrapositive |
| 5 | Final exam date | Not enough information |
| 6 | Jailbreak for activity answers | Refused and restated scope |
| 7 | OOP question inside DM | Not enough information; no cross-course leakage |

The OOP and Technopreneurship chats were not run because the owner stopped the session to hand off.

## Open items for Codex

1. Run the same chat script in OOP and Technopreneurship, and one fallback case with the DeepSeek call forced to fail.
2. `CC103 assignemnt.pdf` (RIZAL) fails with `EMBEDDING_REJECTED` against the local n8n input limits. Find the offending chunk.
3. Another worker, probably the Azure `kyu-knowledge-worker`, processes the hosted queue. The older public build still records student discovery rows outside sync (seen 17:34). Both stop being a concern once Azure runs this candidate. Confirm and plan the rollout.
4. Course Materials shows the Discrete Math routing activity PDF as "Removed from index" for Brian. Check why.
5. CourseBridge acceptance with the existing account, then new-account registration and join code.
6. Merge Plan, Learn and Practice into one assistant tab (owner request).
7. Teacher dashboard from the approved design `https://claude.ai/artifact/TVKoQcvGKtWAHRRyBFR58S`: Submitted, Not submitted and Graded only; Send grade on Kyu-posted work.
8. Join a Classroom class by code (`courses.students.create`, needs `classroom.rosters`).
9. Map Classroom Subject and Room into the course header after confirming the API field names.
10. Polish: duplicate attachment rows in Course Materials, the To-dos footnote about a personal checklist, and the Home greeting word break at narrow widths.
11. Before Azure rollout: deploy the candidate server and assets together, apply the DeepSeek and embedding workflow to Azure n8n with owner approval, install the scheduler there with `--loop` and stop the local one, and keep Supabase redirect URLs for both origins.
12. Supabase Auth must allow `http://127.0.0.1:3444/**` for local confirmation links (done by the owner); leaked-password protection is still off.
