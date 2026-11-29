-- Google Classroom push registrations: one per connected Google account and course, renewed before Google's 7-day expiry.
-- Only the server reads or writes it.

create table public.classroom_push_registrations (
  connected_account_id uuid not null references public.connected_accounts(id) on delete cascade,
  external_course_id text not null check (external_course_id ~ '^[0-9]{1,32}$'),
  registration_id text not null check (length(registration_id) between 1 and 200),
  expires_at timestamptz not null,
  updated_at timestamptz not null default now(),
  primary key (connected_account_id, external_course_id)
);

alter table public.classroom_push_registrations enable row level security;
revoke all on table public.classroom_push_registrations from public, anon, authenticated;
grant select, insert, update, delete on table public.classroom_push_registrations to service_role;
