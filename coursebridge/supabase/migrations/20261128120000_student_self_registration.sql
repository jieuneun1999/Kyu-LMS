-- Student-only self-service registration and DB-backed auth rate limits inside coursebridge schema.
set local search_path = coursebridge, pg_catalog, pg_temp;

grant insert (email, password_hash, role, display_name) on coursebridge.cb_people to cb_runtime;

drop policy if exists cbp_register_student_runtime on coursebridge.cb_people;
create policy cbp_register_student_runtime on coursebridge.cb_people
  for insert to cb_runtime
  with check (role = 'student');

create table if not exists coursebridge.cb_auth_rate_limits (
  key text primary key check (length(key) between 1 and 128),
  attempts integer not null check (attempts >= 1),
  window_started_at timestamptz not null default now()
);

alter table coursebridge.cb_auth_rate_limits enable row level security;
alter table coursebridge.cb_auth_rate_limits force row level security;

revoke all on coursebridge.cb_auth_rate_limits from public, anon, authenticated, cb_app;
grant select, insert, update, delete on coursebridge.cb_auth_rate_limits to cb_runtime;

drop policy if exists cbp_auth_rate_limits_runtime on coursebridge.cb_auth_rate_limits;
create policy cbp_auth_rate_limits_runtime on coursebridge.cb_auth_rate_limits
  for all to cb_runtime
  using (true)
  with check (true);
