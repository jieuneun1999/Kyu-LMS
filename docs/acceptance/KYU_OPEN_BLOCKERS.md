# Kyu open blockers · November 24, 2026

## True blockers (need live evidence before the defense)

| ID | Gap | Smallest action |
|---|---|---|
| OB-1 | Lecture Companion on the current build: new recording, resume, history after refresh, End during upload, microphone release | Owner-assisted session, teacher plus physical microphone, temporary STT window |
| OB-2 | Two-student Realtime, private notes and bookmarks, outsider denial in the browser | Owner signs in Student A, Student B and an outsider in separate browsers (built-in pane, Edge and one private window) |
| OB-3 | Recording summary through Gemini | Temporarily enable `KYU_LECTURE_AI_ENABLED`, approve sharing on one recording, generate a summary, confirm both students see it |
| OB-4 | Google Meet admission with Kyu open alongside | Teacher and one student join the saved Meet link |
| OB-5 | CourseBridge submission, verified receipt and teacher feedback on this build | One synthetic submission by the approved student |

## External provider risk

| ID | Risk | Mitigation in place |
|---|---|---|
| EX-1 | Gemini 3.5 Flash-Lite stalls or returns 5xx from Azure Australia East on many first attempts | Bounded Gemini retry, Gemma fallback and app retry, all within a 34 s deadline. The UI shows "The study model is unavailable. Try again later." and keeps the draft. After the fix: 12 of 13 probes and 5 of 5 UI requests succeeded |
| EX-2 | The owner's ISP rotates the public IP, which breaks the SSH tunnel | Two /32 entries are allowed. A future rotation needs one rule update (see the runbook) |

## Deployment-only requirements

| ID | Requirement |
|---|---|
| DP-1 | Two owner-controlled HTTPS hostnames for Kyu and CourseBridge, with accepted Google, Supabase and CourseBridge callbacks |
| DP-2 | A CourseBridge asset-only packaging path to match Kyu's Cloudflare scripts |

## Housekeeping

| ID | Item |
|---|---|
| HK-1 | Remove the run-owned Classroom assignment "QA Routing Activity 0235bf6d" and its Drive file after the owner confirms. Classroom only offers delete, which is permanent |
| HK-2 | Remove VM working folders: `/home/briops/kyu-recordings-qa`, `/home/briops/kyu-release-recordings`, `/home/briops/kyu-release-defense` (keep its built release in `/srv/kyu/kyu/releases`) |
| HK-3 | The Classroom roster shows both approved students as "(invited)" although their Kyu workspaces sync the class. Confirm with the owner whether they joined with these accounts |
| HK-4 | n8n leaves orphan `running` rows in `execution_entity` when saving is disabled. These are bookkeeping only and hold no live work |

## Optional UI polish (deferred)

- Kyu mascot integration, using the approved cat-and-folder reference.
- Sign-in screen refinement within the Quiet Academic system.
