# Checkpoint: SIMULATED-MICROSOFT-TEAMS

- **Project and workspace.** `jieuneun1999/Initial-Centralized-LMS`, worktree `LMS-semi-final-integration`, pushed to `main`.
- **Baseline.** `1330c6d`. The rename is commit `e04de78`.
- **Milestone.** The final product name of Kyu's second learning platform. The owner decided that "CourseBridge" is retired, and the platform is now called **Simulated Microsoft Teams**. The decision is final.
- **What it is.** Simulated Microsoft Teams is a complete, personalized learning environment that the Kyu team built to replicate the Microsoft Teams class experience end to end. It is not a placeholder, mock or demo stub. It has:
  - its own accounts and sign-in
  - teacher and student workspaces
  - classes with join codes
  - assignments with file turn-ins
  - grading with returned feedback
  - materials stored privately
  - announcements
  - an OAuth consent flow for Kyu
  - signed change signals that make Kyu sync within seconds

  It runs as its own app: Azure instances `coursebridge` (3555) and `coursebridge-pages` (3557), and Cloudflare Pages project `kyu-coursebridge`, on its own isolated schema in the shared Supabase project. Kyu connects to it exactly as it connects to Google Classroom.
- **Why "Simulated" stays in the name.** It is not Microsoft's service and never touches Microsoft or school accounts. The name and the consent screen say so, which is why it can use the Teams name and mark.
- **Changed.**
  - Every user-facing string in Kyu and in the app now says "Simulated Microsoft Teams".
  - The app's header logo and browser-tab icon are the Microsoft Teams mark on a white tile.
  - Page titles read "… — Simulated Microsoft Teams", with the subtitle "Kyu practice environment".
  - The consent note reads "a personalized environment built for Kyu to replicate the Microsoft Teams class experience. It is not Microsoft’s service and gives no Microsoft or school-account access."
- **Deliberately unchanged.** Internal identifiers stay, so stored data, grants and deployments keep working:
  - provider key `simulated_lms` and option value `coursebridge`
  - schemas, migrations, environment variables, service and folder names
  - class names such as `CourseBridgeClient`
  - the public URL `kyu-coursebridge.pages.dev`, because renaming it needs a new Pages project and new OAuth redirect settings
- **Verified truth.**
  - Tests: Kyu contracts 218/218, including a guard that fails if the word "CourseBridge" reappears in any user-facing file. App tests 35 passed, 2 skipped (no native PostgreSQL). Typecheck and lint clean for both apps.
  - Azure: `re04de78-*` on all four instances (Kyu 3445 and 3447: sign-in 200, anonymous chat 401; the app on 3555 and 3557: login 200).
  - Pages: Kyu `809db1f8` (117/117 assets matched by SHA-256) and the app `46bca450` (81/81 matched).
  - Live sign-in page: titled "Sign in — Simulated Microsoft Teams", with no "CourseBridge" text and `icon.svg` served as the Teams mark. The rendered page was inspected in the browser.
- **Rollback.** Point each `/srv/kyu/<app>/current` back to its previous release (`red9d6b3-*` for Kyu, `r4327231-sBnrPVlCKIC7iyVJsGoWR` for the app) and restart that unit. Roll Pages back to `3db69b84` (Kyu) and `53ac7087` (the app).
- **Protected gates.** None open for this change. There was no migration and no credential or settings change.
- **Exact next action.** None required. Optionally, the owner views the signed-in Settings connection card and the student and teacher workspaces under the new name.
