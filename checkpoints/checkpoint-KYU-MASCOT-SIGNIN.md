# Checkpoint — KYU-MASCOT-SIGNIN

- **Project & Workspace:** Kyu (`Projects/LMS`), isolated worktree `LMS-mascot`, branch `claude/kyu-mascot-signin`, merged to `main`.
- **Baseline Commit:** `ee6e2a7` (main before this work). Mae's `refinement/ui-ux-polish` (`b861014`) is merged in the same push.
- **Active Milestone:** Sticker mascot, sign-in redesign and Mae's UI/UX polish, shipped together.
- **Status:** DEMO_READY. Live on private Azure staging, the public Azure runtime and Cloudflare Pages production.

## What changed

- **Mascot assets.** Eighteen poses were cut from the approved sticker sheets into `public/kyu/*.webp` (largest side 320 px, about 20 KB each). `src/components/mascot/kyu-mascot.tsx` exposes `KyuMascot` and `KyuEmptyState`. Both are decorative (`alt=""`, `aria-hidden`), and the surrounding copy carries the meaning.
- **Sign-in.** `AuthFrame` ports the approved Card choreography from the Claude design artifact. Kyu drops into the card and the three source chips light up while slips file into the folder. Kyu then wakes and waves, and **Open your folder** (or tapping Kyu) makes Kyu hop onto the card edge as the form fields reveal in a stagger. The spring rig is in `src/components/auth/kyu-rig.ts`.
- **How Kyu reacts on sign-in:**
  - Email: reads, and wiggles while you type.
  - Password: covers its eyes ("not peeking!").
  - Show password: looks curious.
  - Server error: the card shakes and Kyu looks surprised.
  - While signing in: the form hands off to the filing pane and fanned source cards.
- **Sign-in options.** The Google Classroom and Microsoft Teams sign-in buttons and the development badge are removed.
- **Entrance replays.** The entrance plays once per browser session. Reduced motion skips it, and the other auth pages drop Kyu straight onto the card.
- **Scattered placements:**
  - Empty states: this week (coffee), no outstanding work (confetti), announcements (bell), course materials (magnifier), lectures (calendar), transcript (headphones), My Work filter (clipboard).
  - AI assistant:
    - The header avatar crossfades between waving and working.
    - A welcome hop.
    - A tilting "thinking" Kyu with bouncing dots.
    - A Kyu launcher button.
  - Other places: the workspace loading skeleton ("Opening your folder…"), a perched Kyu on the desktop sidebar's Connected classes card, and a new 404 page.
- **Mae's branch.** All 11 commits were merged. For conflicting files, Mae's version is kept and the mascot additions are reapplied on top: the course page, AI drawer, sidebar, Next Up and this-week card. `auth-frame.tsx` keeps the new sign-in.
- **Claude design artifact.** "Kyu Sign In" (version 9) was republished with the new poses and the same Card choreography. It has no Classroom or Teams buttons.

## Verified truth

Each claim below lists the exact command or observation behind it.

- On the merged tree, `npx tsc --noEmit` exited 0, `npx eslint src` exited 0, and `npm test` passed 111 of 111 contract tests.
- A local `next dev` run from this worktree rendered `/sign-in` at 1366×860 and 390×844. The full entrance was observed: sleeping Kyu, filing slips, lit chips, then the wave with "hi! open me?". Open your folder moved Kyu onto the card edge and revealed the form. Focusing the password showed the eyes-covered pose with "not peeking!". The new 404 page rendered with the thinking pose.
- Not observed locally, because they need a signed-in session: the in-app empty states, the assistant, the sidebar perch and the loading skeleton. These are type-checked and lint-clean. They are first visible on the deployed staging build.
- The server-error shake was not exercised, because that would need a real sign-in attempt against hosted Supabase.
- Two e2e scripts now click **Open your folder** before filling the form: `tests/e2e/stage3-local-browser.mjs` and `tests/e2e/stage3-local-recordings-browser.mjs`.

## Protected gates

- Push to `main`, plus deploys to Azure staging and Cloudflare Pages, were authorized by the owner in this session.
- No database migration, credential change or firewall change is part of this work.

## Deployment readback · November 27, 2026

The source archive was taken from `a434ddd`. It was built on the existing VM against the unchanged dependency tree, which shares the same `package.json` and `pnpm-lock.yaml` as release `ca18427`.

| Surface | Readback |
| --- | --- |
| Private Azure (`kyu-app@kyu`, :3445) | Release `mascot-a434ddd-5kQN-QoILKBUAzCYCYeib`. The process working directory matches. Sign-in 200, anonymous academic-data 401, `/kyu/wave.webp` 200, signed-out Home 307. The sign-in HTML contains the new entrance. |
| Public Azure (`kyu-app@kyu-pages`, :3447) | Release `mascot-a434ddd-vznkRv2QnDEFhUCb5punb`. The process working directory matches. Sign-in 200, academic-data 401, mascot image 200. Public transcription stayed enabled and the hidden-item map is still loaded. The previous release `3dHTL-4NAv4HSMdghmI2u` is kept for rollback. |
| Cloudflare Pages | Production deployment `cfac4b28` from source `a434ddd`. The package is the deployed `3dHTL` asset set plus 94 new build assets, 195 files in total, with unchanged `_headers`, `_worker.js` and `_routes.json`. All 94 new asset URLs matched their SHA-256. A sample of 10 prior assets still matched. Production sign-in 200, academic-data 401, signed-out My Work 307. The production sign-in rendered the new entrance at 390 px. |

The order followed the existing runbook: upload and verify Pages first, then switch the public Azure runtime. The activation script's health loop exited early on the first refused connection during the restart. The follow-up readback above confirmed that both services were active and healthy, so no rollback was needed. Rollback means pointing `current` back at the previous release and restarting only that unit.

## Student-page spread · November 27, 2026

The owner asked for Kyu to be more visible on the student side, without the mascot adding height. Changes:

- **Height taken back.**
  - The sidebar card keeps Mae's original top padding, and the perched Kyu overlaps the space above it instead.
  - Empty-state stickers are 48 px, and lecture/announcement stickers replace their icons at the same size.
  - The sign-in card only gains its top margin when Kyu hops onto its edge.
- **New placements**, each inside space the layout already had:
  - This-week card: Kyu sits in the empty right end of the header row. Its pose follows the day: coffee in the morning, laptop in the afternoon, reading in the evening, asleep late. The first version leaned on the hero date numeral and covered it, so it was moved after owner review.
  - Weekly Momentum: Kyu sits in the top-right corner, away from the floating assistant button, with the done pose when nothing is left.
  - Courses, My Work and Settings: a Kyu beside each title, sized to the title block.
  - Course folder: Kyu perches on the pocket edge beside the tab.
  - Assignment page: Kyu with a calendar closes the due-date row.

### Spread rollout readback

Source `96a1ac1` was built with the same procedure and verified with `npx tsc --noEmit` 0, `npx eslint src` 0 and `npm test` 111/111.

| Surface | Readback |
| --- | --- |
| Private Azure | `mascot-96a1ac1-wK7J9ezUMUi6pDpiLr7lv` active. Sign-in 200, academic-data 401, mascot image 200. The previous release `mascot-a434ddd-5kQN-QoILKBUAzCYCYeib` is kept. |
| Public Azure | `mascot-96a1ac1-_0xXUC6q-VK7WL7UVOoOJ` active, and transcription is still enabled. The previous release `mascot-a434ddd-vznkRv2QnDEFhUCb5punb` is kept. |
| Cloudflare Pages | Production `ed14048c` from `96a1ac1`. All 94 new assets matched by hash, and a sample of 10 previous assets still matched. Sign-in 200, academic-data 401, My Work 307. |

The new student-page placements need a signed-in session, so they have not been visually inspected by the agent.

### Placement fix readback

Source `f0fe424` passed `npx tsc --noEmit` 0, `npx eslint src` 0 and `npm test` 111/111.

| Surface | Readback |
| --- | --- |
| Private Azure | `mascot-f0fe424-TDHGpG4lkPMRjjphZjatw` active, health checks passed. |
| Public Azure | `mascot-f0fe424-0FuvzmvpFUvH9AZeQEvo-` active, and transcription is still enabled. |
| Cloudflare Pages | Production `1ba2fac3` from `f0fe424`. All 94 new assets matched, a sample of 10 previous assets matched. Sign-in 200, academic-data 401, My Work 307. |

## Exact next action

Owner: sign in on the public Pages URL on desktop and phone to see the in-app placements (empty states, assistant, sidebar perch, loading skeleton), which need a signed-in session.
