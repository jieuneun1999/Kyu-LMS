# Hosted migration approval packet — semi-final integration

Prepared by Claude Code on November 29, 2026, for owner approval. Nothing in this packet has been applied.

## What is being asked

Apply four forward migrations to hosted Supabase `cfabhdbbbwutzgjuplps`, in this order:

| # | Root | Migration | Needed by |
| --- | --- | --- | --- |
| 1 | Kyu | `supabase/migrations/20261128170000_classroom_teacher_post_requests.sql` | Teacher posting from Kyu with stable request IDs |
| 2 | Kyu | `supabase/migrations/20261129100000_classroom_enrollment.sql` | Google class-code enrollment |
| 3 | CourseBridge | `coursebridge/supabase/migrations/20261129110000_submission_grades.sql` | Structured CourseBridge grades. The integrated CourseBridge app reads this table, so it cannot run without it |
| 4 | Kyu | `supabase/migrations/20261129120000_classroom_grade_leases.sql` | Send grade from Kyu (one grading request per submission at a time) |

Read-only check on November 29, 02:42 Manila: the hosted Kyu ledger ends at `20261128160000` and the CourseBridge ledger at `20261128120000`. None of the objects above exist yet. Codex's interrupted session did not apply anything.

## What each one changes

| # | Creates | Touches existing data? |
| --- | --- | --- |
| 1 | Table `kyu_private.classroom_teacher_post_requests` (RLS on, revoked from all roles). Function `public.kyu_classroom_teacher_post_request`, `security definer`, executable by `service_role` only | No |
| 2 | Tables `kyu_private.classroom_enrollment_opt_ins`, `classroom_enrollment_codes` (HMAC digests only, never raw codes) and `classroom_enrollment_attempts`, all RLS on and revoked. Function `public.kyu_classroom_enrollment`, `service_role` only. Trigger `classroom_enrollment_disconnect` on `public.connected_accounts` | The trigger only deletes the new opt-in row when an account moves from connected to disconnected. It never changes `connected_accounts` |
| 3 | Table `coursebridge.cb_submission_grades` (score from 0 to `max_points`, teacher attribution), forced RLS, insert and select for `cb_app` only under teacher and owning-student policies | No. Existing feedback-only returns stay valid |
| 4 | Table `kyu_private.classroom_grade_leases`, revoked. Function `public.kyu_classroom_grade_lease`, `service_role` only | No |

## Compatibility

- **Older deployed apps** (Azure and Cloudflare builds) never call these functions or tables, so all four are safe to apply while they keep running.
- **The integrated candidate** needs all four. Its CourseBridge server queries `cb_submission_grades`, so it must not start against the current schema.
- **Rehearsal:** every Kyu migration, including these, runs in order on PGlite with populated fixtures in `npm run test:db`. CourseBridge's grade migration runs in its own suite. Results for the integrated commit are in the acceptance report.

## Data preservation evidence

Row counts taken read-only before applying (November 29, 02:4x Manila). The same query runs again afterwards and must match:

| Table | Rows |
| --- | --- |
| `public.connected_accounts` | 15 |
| `public.courses` | 62 |
| `public.academic_items` | 222 |
| `public.provider_submissions` | 109 |
| `public.personal_task_states` | 200 |
| `kyu_private.ai_material_sources` | 47 |
| `kyu_private.ai_document_chunks` | 497 |
| `coursebridge.cb_people` | 7 |
| `coursebridge.cb_classes` | 13 |
| `coursebridge.cb_enrollments` | 23 |
| `coursebridge.cb_submissions` | 10 |
| `coursebridge.cb_submission_files` | 10 |

## How it would be applied

1. Kyu migrations 1, 2 and 4 go through the Supabase migration tool, one per call, which records each in `supabase_migrations.schema_migrations`.
2. CourseBridge migration 3 runs inside one transaction that executes the file and inserts its name and sha256 into `coursebridge.cb_schema_migrations`, refusing if a different checksum is already recorded.
3. Then: re-run the row-count query, list the new objects, run the security advisor, and confirm the ledgers.

## Rollback

All four are additive. If something goes wrong:

- Drop the new trigger, the new functions and the new tables, in reverse order, and delete their ledger rows.
- No existing row needs restoring, because none is modified.
- The class-code registry holds only HMAC digests, so dropping it loses nothing a teacher cannot re-register.

## Configuration provisioned locally

`KYU_GOOGLE_CLASS_ENROLLMENT_KEY` (32 random bytes, hex) and `KYU_GOOGLE_CLASS_ENROLLMENT_KEY_VERSION=1` were added to the integration worktree's git-ignored `.env.local`. No key existed anywhere before, and no mappings exist, so nothing is invalidated. Hosted deployment will need the same key in its own secret store when the owner approves the rollout. Rotating the key requires teachers to re-register their codes.
