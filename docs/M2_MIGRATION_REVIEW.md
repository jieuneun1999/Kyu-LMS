# M2 hosted migration review

Candidate: [20261110120000_m2_personal_tasks.sql](../supabase/migrations/20261110120000_m2_personal_tasks.sql). Apply only after owner approval of this exact file. Do not edit/reapply historical M1 or M3A SQL.

## Observed hosted preflight, November 10

CLI read-only query against Kyu cfabhdbbbwutzgjuplps confirmed both original constraints by name and definition, existing owner policies, no views consuming task states, and migration ledger containing only 20261107143000 and 20261108110000. Hosted Data API independently confirmed zero academic items, personal states and courses. Raw receipt: ignored docs/evidence/local/m2/hosted-sql-preflight.json.

Affected existing rows: zero legacy in_progress rows; zero missing personal states to initialize; zero invalid completion rows. No existing item IDs, ownership, priorities or completion timestamps change. Recheck counts immediately before applying; stop on drift.

## Exact effects

- Initialize missing same-owner personal states, normalize any reviewed legacy in_progress to todo, replace the progress CHECK with todo/done and explicitly enforce completed_at semantics. Zero current records affected.
- Add per-item personal_version, personal_request_id and personal_request_hash for stale-write detection and idempotent creates. DB-generated item UUIDs remain canonical.
- Add personal_task_courses, RLS and composite owner FKs. Personal academic_items.course_id stays NULL; provider ownership constraints stay intact. Removing a course drops only the optional association, not its task.
- Add seven authenticated-only SECURITY INVOKER functions for validation, safe task serialization, list/create/update/complete/delete. RLS applies throughout. No service-role application CRUD, new task table, external provider writes or OAuth storage changes.
- Functions execute within the caller transaction. Version conflicts roll back and return reload feedback; create-request replay does not duplicate a task.

## Validation and recovery

A real PostgreSQL WASM sandbox applies all three migrations, exercises two-user isolation, atomic rollback after injected failure, course ownership, duplicate create, completion/reopen timestamps, stale edits and cascading deletion. Existing M1 RLS and M3A SQL suites pass against the extended schema. Sandbox auth.uid is an explicitly bootstrapped fixture, not live Supabase Auth. Browser/hosted acceptance remains open.

Migration is transaction-wrapped. On an application regression, stop this new local server and retain the source/rows; do not revert historical migrations or drop/reset the hosted database. Any database reversal must be a separately reviewed forward corrective migration. Existing old clients writing in_progress will be rejected deliberately; deploy/release remains closed. No other schema or billing change is included.

## CLI transport boundary

The normal Supabase CLI db push dry run reached the remote connection step, then failed with LegacyDbConnectError / connection timeout. No migration was applied. CLI db query through the authenticated Management API succeeded for the complete read-only preflight. If separately approved, use that existing CLI Management API path to execute the exact candidate once and record its migration ledger entry in the same transaction. This changes no other migration. An untracked reviewable wrapper is linked below; it is only the candidate plus ledger bookkeeping.

[Exact transactional CLI wrapper](evidence/local/m2/apply-reviewed-m2.sql). It inserts only ledger version20261110120000 and fails atomically if that version already exists.

## Observed application and corrective forward migration

The owner separately approved the reviewed M2 transaction; it applied successfully and its schema/permissions/ledger were read back. Live tests then found that business conflict SQLSTATE40001 causes PostgREST14 serialization retries. The original applied migration is preserved. Owner separately approved new forward migration20261110130000_m2_nonretryable_conflicts.sql; it changes only three business-conflict codes to PT409 and adds its own ledger entry. Hosted readback confirms four ledger versions, no retry-code occurrence in those functions, SECURITY INVOKER retained, no row/ACL changes.

All ten named real hosted HTTP/Auth/RLS checks then passed, including immediate409 handling, insertion/edit/completion/reopen/deletion and two-user isolation. The WASM suite now applies all four migrations and still verifies historical M1/M3A security tests. Real-course association has SQL ownership proof; no live Google course sync or real courses exist in this milestone.
