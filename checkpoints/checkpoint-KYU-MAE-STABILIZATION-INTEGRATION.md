# Checkpoint — KYU-MAE-STABILIZATION-INTEGRATION

## Identity

- **Workspace and branch** `C:/Users/Papa/Desktop/Knowledgebase/Projects/LMS-mae-integration`, `codex/kyu-mae-stabilization-integration`.
- **Merge parents** Mae `3e0898a3cde0ce634329055262ee941d56cbca76` and verification `6e5035e3ff3eb968023467a6a827906703f4cd1c`. The backend baseline `Kyu-stabilization` is `89511955b3f1a1f8c1c4503f14587ab673d49f66`.
- **Status** Local regression passed. Sandbox preview is ready for review. Same-data visual comparison and live provider acceptance remain open.

## Verified truth

Native PostgreSQL preserved the sampled Kyu and CourseBridge records. Attachment ownership, request replay, version checks, cascade cleanup and concurrency passed. The verified integration tree before these checkpoint edits was `089fa4d727d04e032ea3bb35da357ac6604ddbb7` and the Kyu preview build was `yP9pBMMAgnkdBjc2gszE9`. Kyu reported 150 contract, 61 database and 11 lecture passes. CourseBridge reported 32 suite and 10 integrated HTTP passes. Both builds, lint and typecheck passed. Browser checks included attachments, Classroom material and receipt fixtures, CourseBridge OAuth and sync, and the lecture transcript and notes.

The isolated QA sign-in created a browser session and opened `http://127.0.0.1:3496/home`. CourseBridge is available at `http://127.0.0.1:3556/login`. The preview sign-in helper and private evidence remain in the ignored local evidence directory.

The checkpoint reran 18 auth, Classroom snapshot and work-status contracts, all passing. The pre-commit comparison checked the staged application and migration files against the verified tree. The checkpoint and its navigation are the only additional edits.

## Boundaries

The owner authorized a local integration commit on a separate branch. Reuse the existing integration branch to preserve both merge parents and keep the backend baseline available for comparison. Publishing the branch and applying hosted changes require separate authorization.

Classroom sync passed local contract tests. Live Google OAuth is disabled on this preview. Learn and Practice exercised controlled providers. Plan used the local workflow relay. Live email delivery, hosted n8n and AI, and live transcription were outside the local rehearsal. The visual captures used differing course and role fixtures.

## Exact next action

Repeat the before-and-after visual comparison with matching data, role, theme and viewport. For real Classroom sync on this candidate, use an approved private preview with Google OAuth and an enrolled test account.

See the [integration acceptance report](../docs/acceptance/KYU_MAE_STABILIZATION_INTEGRATION.md) for the Pstack closeout, verification commands and hosted rollout manifest.
