# M3B owner manual acceptance

Use the two loopback URLs throughout the test. Both applications expect `127.0.0.1` in the OAuth redirect.

| Application | Entry point | Health check |
| --- | --- | --- |
| Kyu | [Sign in](http://127.0.0.1:3444/sign-in) | [Application API](http://127.0.0.1:3444/api/me) |
| CourseBridge | [Sign in](http://127.0.0.1:3555/login) | [Provider health](http://127.0.0.1:3555/api/health) |

The November 12 handoff check returned HTTP 200 for both sign-in pages and CourseBridge health. The authenticated Kyu API returned an available CourseBridge connection with an empty account list and zero simulated items for QA B. The persistent CourseBridge database returned five teacher classes and served the consent form for Alex. The check stopped at the form.

## First connection

1. Open Kyu in a private browser window and sign in as the authorized Kyu QA student identified by `letter: b` in the local ignored `docs/evidence/local/m2/auth-fixture.json`. Use the fixture privately. The development database returned zero CourseBridge connections and zero simulated academic items for this account before the handoff.
2. Open [Settings → Account connections](http://127.0.0.1:3444/settings?tab=account-connections). Confirm **Teams-style Simulated LMS** shows **Not connected** and **Connect simulated LMS** is available.
3. Click **Connect simulated LMS**. Sign in to CourseBridge as **Alex Reyes**, `alex.reyes@coursebridge.test`. Get the demo password privately from `COURSEBRIDGE_SEED_PASSWORD` in the ignored `coursebridge/.env.local` file. The same local password is used by the demo teacher **Prof. Lea Navarro**, `teacher@coursebridge.test`. Use another browser profile for the teacher so the student consent flow keeps Alex's session.
4. Check the student name and the coursework, materials and submissions scopes. Click **Allow**. Kyu returns to Settings and shows Alex as the connected student. Click **Sync now**, then check Courses, My Work and Updates for imported CourseBridge records and their simulation labels.

## Publish, submit, and return

1. In CourseBridge as the teacher, open **Assignments**, choose a class that includes Alex, and publish a new assignment with a future deadline. Add a document from **Materials** and an announcement from **Announcements**. In Kyu, run **Sync now** and open the matching course and assignment. Confirm the deadline, material download and announcement.
2. In Kyu's assignment panel, choose a small PDF, DOCX or PPTX file, review the destination and confirm the turn-in. Expect **Simulation confirmed** with the file and receipt. The personal **To do** or **Done** setting stays independent of that receipt.
3. In CourseBridge, open the assignment's submissions as the teacher. Open the uploaded file and return the work with feedback. Edit the assignment's deadline. Sync Kyu again and reopen the same assignment. Confirm the feedback and new deadline on the original item, with one row for the assignment.
4. When you want to test disconnection, use **Disconnect** and **Confirm disconnect** on the CourseBridge card. Kyu keeps saved coursework and personal progress and marks the coursework stale. Use **Reconnect simulated LMS** and **Sync now** to recover the connection.

## Stop and restart

Stop each dev process with **Ctrl+C** in its own terminal. If PowerShell asks to terminate a batch job, enter `Y`. Start CourseBridge first from the LMS checkout in WSL, then start Kyu from the same checkout in Windows PowerShell.

```bash
pnpm --dir coursebridge dev
```

```powershell
pnpm dev
```

The running CourseBridge instance uses the existing Windows dependencies in the LMS checkout because WSL stalled while serving routes from `/mnt/c`. If you need the same fallback, open a separate PowerShell from the LMS checkout and run:

```powershell
Set-Location coursebridge
node ../node_modules/next/dist/bin/next dev --webpack --hostname 127.0.0.1 --port 3555
```

Keep the existing `coursebridge/.data` directory and ignored configuration. An ordinary restart reuses the seeded data. CourseBridge is a local simulation. The existing Google Classroom connection, if present, is separate. The owner's manual acceptance remains pending until the owner completes the steps.
