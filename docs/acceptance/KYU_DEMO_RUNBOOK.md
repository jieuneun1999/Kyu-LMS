# Kyu defense demo runbook

## Before the demo

1. Check the public IP with `curl -s https://api.ipify.org`. If it is not in the `Allow-Kyu-Staging-SSH` rule, add it as a /32 to that rule and to the `from=` list of the forwarding-only key you use. Nothing else needs to change.
2. Open the tunnel. Kyu is at `127.0.0.1:3444` and CourseBridge at `127.0.0.1:3555`:
   `ssh -N -i ~/.ssh/kyu-staging-claude -o StrictHostKeyChecking=yes -o UserKnownHostsFile=~/.ssh/kyu-staging-claude.known_hosts -o ServerAliveInterval=30 -L 127.0.0.1:3444:127.0.0.1:3445 -L 127.0.0.1:3555:127.0.0.1:3555 briops@20.58.172.64`
3. Confirm `http://127.0.0.1:3444/sign-in` and `http://localhost:3555/login` both load.
4. Space AI questions by about 10 seconds. The app also enforces a 5 s cooldown per student.

## Demonstration

1. **Workspace.** Sign in as the approved student. Home shows the sync status and deadlines. The drawer lists the 7 subjects and 2 QA courses.
2. **Cross-platform.** Open Discrete Mathematics (Classroom) and Networking Fundamentals (CourseBridge). Open a course PDF.
3. **Academic AI.** In Learn, ask a lesson question from an indexed PDF, then a follow-up. In Practice, ask for one question. Show a scope refusal.
4. **Lecture Companion.** The teacher opens Teaching, then the reusable lecture, and opens Meet in a new tab. Start a recording, speak, and both students see the passages. End, start a second recording, resume the first, and open History.
5. **Privacy.** The outsider cannot open the lecture. Student B cannot see Student A's notes.
6. **Persistence.** Refresh. Tasks, recordings, notes and transcripts remain.

## Backup actions (state plainly that each is a backup)

| Situation | Action |
|---|---|
| Google OAuth expired | Settings → reconnect Google Classroom, then use the Home Sync chip |
| Study model unavailable | The drawer keeps the draft. Wait about 10 s and resend. If it repeats, show Plan (no model call) and the indexed PDF itself |
| Microphone denied | Use **Upload audio** with a short consented WAV |
| Tunnel drop | Re-run step 2. If it times out, recheck the IP (step 1) |
| Azure restart | `systemctl restart kyu-app@kyu kyu-app@coursebridge kyu-n8n` through Run Command, then check health |

## Owner-assisted acceptance session

About 45 minutes, before the defense.

1. Open a temporary capture window (120 s lecture limit, 1 cent cap, 60 min expiry), as done on Nov 23. Enable `KYU_LECTURE_AI_ENABLED` for the same window.
2. Teacher in the built-in pane, Student A in Edge and Student B in an Edge InPrivate window. Use an outsider account in a fourth context, or sign out of one student.
3. Run Lecture Companion steps 1 to 24 from the run packet. End during an in-flight clip and confirm the browser's microphone indicator turns off.
4. Teacher and Student A join the saved Meet link. Admit Student A. Keep Kyu recording in its own tab.
5. Approve AI sharing on one finished recording, generate the summary, and confirm Student B sees it after refresh.
6. CourseBridge: Student A submits one synthetic PDF. Confirm the Kyu receipt hash and teacher feedback.
7. Close the window. Confirm the STT and lecture AI flags are back off.
