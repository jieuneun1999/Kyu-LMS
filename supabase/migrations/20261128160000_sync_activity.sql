-- When a student last opened their Kyu workspace. The scheduler syncs recently active accounts about once a minute
-- and quiet accounts less often, so Classroom changes reach people using Kyu quickly without polling everyone.
begin;
alter table public.profiles add column if not exists last_seen_at timestamptz;
commit;
