# Checkpoint — KYU-MASCOT-SIGNIN

- **Project & Workspace:** Kyu (`Projects/LMS`), isolated worktree `LMS-mascot`, branch `claude/kyu-mascot-signin`, merged to `main`.
- **Baseline Commit:** `ee6e2a7` (main before this work). Mae's `refinement/ui-ux-polish` (`b861014`) is merged in the same push.
- **Active Milestone:** Sticker mascot, sign-in redesign and Mae's UI/UX polish, shipped together.
- **Status:** VERIFYING until the Azure and Cloudflare readback below is recorded.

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

## Exact next action

Read back the deployed build IDs on Azure (private and public Kyu services) and the Cloudflare Pages deployment, then sign in once on desktop and phone width to watch the entrance.
