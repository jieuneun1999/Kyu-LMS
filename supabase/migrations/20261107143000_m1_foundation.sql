begin;

create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '' check (length(full_name) <= 100),
  timezone text not null default 'Asia/Manila',
  onboarding_completed boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.connected_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  provider text not null check (provider in ('google_classroom', 'microsoft_teams')),
  provider_user_id text not null,
  display_name text,
  connection_status text not null default 'not_connected'
    check (connection_status in ('not_connected', 'connected', 'read_only', 'needs_consent', 'expired', 'error')),
  scopes text[] not null default '{}',
  environment text not null default 'development' check (environment in ('development', 'pilot', 'production')),
  last_sync_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id, provider),
  unique (user_id, provider, provider_user_id)
);

create table public.courses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  connected_account_id uuid not null,
  provider text not null check (provider in ('google_classroom', 'microsoft_teams')),
  external_course_id text not null,
  name text not null,
  code text,
  created_at timestamptz not null default now(),
  unique (id, user_id),
  unique (id, user_id, provider),
  unique (id, user_id, provider, connected_account_id),
  unique (connected_account_id, external_course_id),
  foreign key (connected_account_id, user_id, provider)
    references public.connected_accounts(id, user_id, provider) on delete cascade
);

create table public.academic_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  course_id uuid,
  connected_account_id uuid,
  provider text not null check (provider in ('google_classroom', 'microsoft_teams', 'personal', 'imported')),
  external_id text,
  type text not null check (type in ('assignment', 'activity', 'announcement', 'resource', 'personal_task')),
  title text not null check (length(trim(title)) between 1 and 300),
  description text not null default '',
  due_at timestamptz,
  source_url text check (source_url is null or source_url ~ '^https://'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (id, user_id, provider),
  unique (id, user_id, provider, connected_account_id),
  unique (connected_account_id, external_id),
  foreign key (course_id, user_id) references public.courses(id, user_id),
  foreign key (course_id, user_id, provider) references public.courses(id, user_id, provider),
  foreign key (course_id, user_id, provider, connected_account_id)
    references public.courses(id, user_id, provider, connected_account_id),
  foreign key (connected_account_id, user_id, provider)
    references public.connected_accounts(id, user_id, provider),
  check (
    (provider in ('google_classroom', 'microsoft_teams') and connected_account_id is not null and external_id is not null)
    or (provider in ('personal', 'imported') and connected_account_id is null and external_id is null and course_id is null)
  )
);

create table public.resource_links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid not null,
  title text not null,
  url text not null check (url ~ '^https://'),
  foreign key (item_id, user_id) references public.academic_items(id, user_id) on delete cascade
);

create table public.personal_task_states (
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid not null,
  progress text not null default 'todo' check (progress in ('todo', 'in_progress', 'done')),
  priority text not null default 'normal' check (priority in ('low', 'normal', 'high')),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, item_id),
  foreign key (item_id, user_id) references public.academic_items(id, user_id) on delete cascade,
  check ((progress = 'done' and completed_at is not null) or (progress <> 'done' and completed_at is null))
);

create table public.sync_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  connected_account_id uuid not null,
  provider text not null,
  status text not null check (status in ('pending', 'running', 'succeeded', 'failed')),
  error_code text,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  foreign key (connected_account_id, user_id, provider)
    references public.connected_accounts(id, user_id, provider) on delete cascade
);

create table public.activity_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid,
  kind text not null,
  summary text not null,
  created_at timestamptz not null default now(),
  foreign key (item_id, user_id) references public.academic_items(id, user_id) on delete cascade
);

create table public.submission_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid not null,
  connected_account_id uuid not null,
  provider text not null check (provider in ('google_classroom', 'microsoft_teams')),
  idempotency_key uuid not null,
  stage text not null default 'created' check (stage in (
    'created', 'validating', 'uploading', 'attached', 'submitting', 'verification_pending',
    'verified_submitted', 'failed', 'unsupported'
  )),
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  unique (user_id, idempotency_key),
  foreign key (item_id, user_id, provider) references public.academic_items(id, user_id, provider) on delete cascade,
  foreign key (item_id, user_id, provider, connected_account_id)
    references public.academic_items(id, user_id, provider, connected_account_id) on delete cascade,
  foreign key (connected_account_id, user_id, provider)
    references public.connected_accounts(id, user_id, provider)
);

create table public.submission_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  attempt_id uuid not null,
  provider_resource_id text not null,
  attachment_state text not null check (attachment_state in ('uploaded', 'attached', 'failed')),
  created_at timestamptz not null default now(),
  foreign key (attempt_id, user_id) references public.submission_attempts(id, user_id) on delete cascade,
  unique (attempt_id, provider_resource_id)
);

create table public.provider_submissions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  item_id uuid not null,
  provider text not null check (provider in ('google_classroom', 'microsoft_teams')),
  provider_submission_id text not null,
  official_state text not null check (official_state in ('not_submitted', 'submitted', 'returned', 'unknown')),
  last_verified_at timestamptz not null,
  submitted_at timestamptz,
  foreign key (item_id, user_id, provider) references public.academic_items(id, user_id, provider) on delete cascade,
  unique (item_id, user_id),
  check (official_state <> 'submitted' or submitted_at is not null)
);

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke all on function public.touch_updated_at() from public, anon, authenticated;

create function public.create_student_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles(user_id, full_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', ''), 100));
  return new;
end;
$$;
revoke all on function public.create_student_profile() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.create_student_profile();

do $$
declare table_name text;
begin
  foreach table_name in array array[
    'profiles', 'connected_accounts', 'courses', 'academic_items', 'resource_links',
    'personal_task_states', 'sync_runs', 'activity_events', 'submission_attempts',
    'submission_resources', 'provider_submissions'
  ] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on public.%I from anon, authenticated', table_name);
    execute format('grant select on public.%I to authenticated', table_name);
    execute format('create policy own_read on public.%I for select to authenticated using ((select auth.uid()) = user_id)', table_name);
    if table_name <> 'profiles' then
      execute format('create index %I on public.%I (user_id)', table_name || '_owner_idx', table_name);
    end if;
  end loop;
  foreach table_name in array array['profiles', 'academic_items', 'personal_task_states', 'submission_attempts'] loop
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', table_name);
  end loop;
end;
$$;

grant update(full_name, timezone, onboarding_completed) on public.profiles to authenticated;
create policy own_profile_update on public.profiles for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

grant insert, update, delete on public.academic_items, public.personal_task_states to authenticated;
create policy own_manual_insert on public.academic_items for insert to authenticated
with check ((select auth.uid()) = user_id and provider in ('personal', 'imported') and type = 'personal_task');
create policy own_manual_update on public.academic_items for update to authenticated
using ((select auth.uid()) = user_id and provider in ('personal', 'imported'))
with check ((select auth.uid()) = user_id and provider in ('personal', 'imported') and type = 'personal_task');
create policy own_manual_delete on public.academic_items for delete to authenticated
using ((select auth.uid()) = user_id and provider in ('personal', 'imported'));
create policy own_progress_insert on public.personal_task_states for insert to authenticated
with check ((select auth.uid()) = user_id);
create policy own_progress_update on public.personal_task_states for update to authenticated
using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy own_progress_delete on public.personal_task_states for delete to authenticated
using ((select auth.uid()) = user_id);

commit;
