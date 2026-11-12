-- M3B: CourseBridge (Teams-style simulated LMS) as provider 'simulated_lms'. Forward-only and additive.
-- Google (google_classroom) behaviour, receipts and functions are unchanged except that the shared progress
-- function and academic snapshot now also accept simulated_lms rows. Simulated records can never carry an
-- official provider state: the database enforces official_state = 'unknown' for them.
begin;

-- 1. Widen every provider enumeration that lists microsoft_teams (constraint names are discovered, not assumed).
do $$
declare r record;
begin
  for r in
    select c.conrelid::regclass as tbl, c.conname
      from pg_constraint c
     where c.contype = 'c'
       and c.conrelid in ('public.connected_accounts'::regclass, 'public.courses'::regclass, 'public.academic_items'::regclass,
                          'public.submission_attempts'::regclass, 'public.provider_submissions'::regclass)
       and pg_get_constraintdef(c.oid) like '%microsoft_teams%'
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

alter table public.connected_accounts add constraint connected_accounts_provider_check
  check (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms'));
alter table public.courses add constraint courses_provider_check
  check (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms'));
alter table public.academic_items add constraint academic_items_provider_check
  check (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms', 'personal', 'imported'));
alter table public.academic_items add constraint academic_items_provider_identity_check check (
  (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms') and connected_account_id is not null and external_id is not null)
  or (provider in ('personal', 'imported') and connected_account_id is null and external_id is null and course_id is null));
alter table public.submission_attempts add constraint submission_attempts_provider_check
  check (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms'));
alter table public.provider_submissions add constraint provider_submissions_provider_check
  check (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms'));

-- 2. Simulated submission observations live in their own columns; official state stays unknown.
alter table public.provider_submissions
  add column simulated_state text check (simulated_state is null or simulated_state in ('assigned', 'turned_in', 'returned')),
  add column simulated_submission_id text check (simulated_submission_id is null or simulated_submission_id ~ '^[0-9a-f-]{36}$'),
  add column simulation_confirmed_at timestamptz,
  add column simulated_feedback jsonb check (simulated_feedback is null or jsonb_typeof(simulated_feedback) = 'object');
alter table public.provider_submissions add constraint provider_submissions_simulated_honesty check (
  (provider = 'simulated_lms' and official_state = 'unknown' and simulated_state is not null)
  or (provider <> 'simulated_lms' and simulated_state is null and simulated_submission_id is null
      and simulation_confirmed_at is null and simulated_feedback is null));

-- 3. Private encrypted CourseBridge credentials (mirrors kyu_private.google_connections).
create table kyu_private.simulated_lms_connections (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  account_id uuid,
  provider text not null default 'simulated_lms' check (provider = 'simulated_lms'),
  flow_id uuid,
  state_hash text check (state_hash is null or state_hash ~ '^[a-f0-9]{64}$'),
  flow_ciphertext text,
  flow_expires_at timestamptz,
  token_ciphertext text,
  version uuid not null default gen_random_uuid(),
  foreign key (account_id, user_id, provider) references public.connected_accounts(id, user_id, provider)
);
alter table kyu_private.simulated_lms_connections enable row level security;
revoke all on kyu_private.simulated_lms_connections from public, anon, authenticated, service_role;

create function public.kyu_simulated_lms_connection(p_action text, p_user_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  slot kyu_private.simulated_lms_connections%rowtype;
  account public.connected_accounts%rowtype;
  new_id uuid;
  granted_scopes text[];
begin
  if p_user_id is null then raise exception 'owner required'; end if;
  if p_args is null or jsonb_typeof(p_args) <> 'object' then return null; end if;
  if p_action in ('begin', 'save', 'refresh') and nullif(p_args->>'ciphertext', '') is null then return null; end if;
  if p_action in ('begin', 'consume') and coalesce(p_args->>'state_hash', '') !~ '^[a-f0-9]{64}$' then return null; end if;
  if p_action = 'save' and (coalesce(p_args->>'student_id', '') !~ '^[0-9a-f-]{36}$' or jsonb_typeof(p_args->'scopes') is distinct from 'array') then return null; end if;
  if p_action = 'begin' then
    insert into kyu_private.simulated_lms_connections (user_id) values (p_user_id) on conflict do nothing;
  end if;
  select * into slot from kyu_private.simulated_lms_connections where user_id = p_user_id for update;
  if not found then return null; end if;
  select * into account from public.connected_accounts where id = slot.account_id and user_id = p_user_id;

  case p_action
  when 'begin' then
    new_id := gen_random_uuid();
    update kyu_private.simulated_lms_connections set flow_id = new_id, state_hash = p_args->>'state_hash',
      flow_ciphertext = p_args->>'ciphertext', flow_expires_at = now() + interval '10 minutes' where user_id = p_user_id;
    return jsonb_build_object('flow_id', new_id);
  when 'consume' then
    if slot.state_hash is null or slot.state_hash is distinct from p_args->>'state_hash' or
      slot.flow_expires_at <= now() or slot.flow_ciphertext is null then return null; end if;
    update kyu_private.simulated_lms_connections set state_hash = null, flow_ciphertext = null where user_id = p_user_id;
    return jsonb_build_object('flow_id', slot.flow_id, 'ciphertext', slot.flow_ciphertext, 'expected_student', account.provider_user_id);
  when 'save' then
    if slot.flow_id is null or slot.flow_id is distinct from (p_args->>'flow_id')::uuid or
      slot.state_hash is not null or slot.flow_ciphertext is not null or slot.flow_expires_at <= now() then return null; end if;
    if account.provider_user_id is not null and account.connection_status <> 'not_connected'
       and account.provider_user_id is distinct from p_args->>'student_id' then return null; end if;
    select array_agg(value) into granted_scopes from jsonb_array_elements_text(p_args->'scopes');
    insert into public.connected_accounts (user_id, provider, provider_user_id, display_name, connection_status, scopes, environment)
    values (p_user_id, 'simulated_lms', p_args->>'student_id', p_args->>'display_name', 'connected', granted_scopes, 'development')
    on conflict (user_id, provider, provider_user_id) do update set
      display_name = excluded.display_name, connection_status = excluded.connection_status, scopes = excluded.scopes
    returning id into new_id;
    update kyu_private.simulated_lms_connections set account_id = new_id, token_ciphertext = p_args->>'ciphertext',
      version = gen_random_uuid(), flow_id = null, flow_expires_at = null where user_id = p_user_id;
    return jsonb_build_object('account_id', new_id);
  when 'read' then
    if slot.token_ciphertext is null or account.connection_status not in ('connected', 'expired') then return null; end if;
    return jsonb_build_object('ciphertext', slot.token_ciphertext, 'version', slot.version, 'account_id', slot.account_id,
      'student_id', account.provider_user_id, 'display_name', account.display_name, 'status', account.connection_status,
      'last_sync_at', account.last_sync_at, 'sync_state', account.sync_state);
  when 'refresh' then
    if slot.version is distinct from (p_args->>'version')::uuid or slot.token_ciphertext is null or account.connection_status <> 'connected' then return null; end if;
    update kyu_private.simulated_lms_connections set token_ciphertext = p_args->>'ciphertext', version = gen_random_uuid()
      where user_id = p_user_id returning version into new_id;
    return jsonb_build_object('version', new_id);
  when 'expire' then
    if slot.version is distinct from (p_args->>'version')::uuid then return null; end if;
    update public.connected_accounts set connection_status = 'expired' where id = slot.account_id and user_id = p_user_id;
    return jsonb_build_object('account_id', slot.account_id);
  when 'disconnect' then
    if slot.account_id is not null then
      update public.connected_accounts set connection_status = 'not_connected', scopes = '{}' where id = slot.account_id and user_id = p_user_id;
    end if;
    update kyu_private.simulated_lms_connections set account_id = null, token_ciphertext = null, flow_id = null, state_hash = null,
      flow_ciphertext = null, flow_expires_at = null, version = gen_random_uuid() where user_id = p_user_id;
    return jsonb_build_object('disconnected', true, 'ciphertext', slot.token_ciphertext, 'student_id', account.provider_user_id);
  else
    raise exception 'unsupported connection operation';
  end case;
end;
$$;
revoke all on function public.kyu_simulated_lms_connection(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_simulated_lms_connection(text, uuid, jsonb) to service_role;

-- 4. Atomic sync with a lease (mirrors kyu_google_sync). Missing items become stale; nothing is deleted.
create table kyu_private.simulated_lms_sync_leases (
  account_id uuid primary key,
  user_id uuid not null,
  provider text not null default 'simulated_lms' check (provider = 'simulated_lms'),
  run_id uuid not null references public.sync_runs(id) on delete cascade,
  credential_version uuid not null,
  expires_at timestamptz not null,
  foreign key (account_id, user_id, provider) references public.connected_accounts(id, user_id, provider) on delete cascade
);
alter table kyu_private.simulated_lms_sync_leases enable row level security;
revoke all on kyu_private.simulated_lms_sync_leases from public, anon, authenticated, service_role;

create function public.kyu_simulated_lms_sync(p_action text, p_user_id uuid, p_account_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential kyu_private.simulated_lms_connections%rowtype;
  account public.connected_accounts%rowtype;
  lease kyu_private.simulated_lms_sync_leases%rowtype;
  run uuid;
  course jsonb;
  item jsonb;
  sub jsonb;
  course_uuid uuid;
  item_uuid uuid;
  stamp timestamptz := clock_timestamp();
  course_count integer := 0;
  item_count integer := 0;
begin
  if p_user_id is null or p_account_id is null or jsonb_typeof(p_args) is distinct from 'object' then return null; end if;
  select * into credential from kyu_private.simulated_lms_connections where user_id = p_user_id for update;
  if not found or credential.account_id is distinct from p_account_id or credential.token_ciphertext is null then return null; end if;
  select * into account from public.connected_accounts where id = p_account_id and user_id = p_user_id and provider = 'simulated_lms' for update;
  if not found or account.connection_status <> 'connected' then return null; end if;
  select * into lease from kyu_private.simulated_lms_sync_leases where account_id = p_account_id for update;
  if p_action = 'begin' then
    if credential.version is distinct from (p_args->>'version')::uuid then return null; end if;
    if lease.expires_at > stamp then return jsonb_build_object('busy', true); end if;
    if lease.run_id is not null then
      update public.sync_runs set status = 'failed', error_code = 'INTERRUPTED', finished_at = stamp where id = lease.run_id and status = 'running';
    end if;
    insert into public.sync_runs (user_id, connected_account_id, provider, status) values (p_user_id, p_account_id, 'simulated_lms', 'running') returning id into run;
    insert into kyu_private.simulated_lms_sync_leases (account_id, user_id, run_id, credential_version, expires_at)
      values (p_account_id, p_user_id, run, credential.version, stamp + interval '2 minutes')
      on conflict (account_id) do update set run_id = excluded.run_id, credential_version = excluded.credential_version, expires_at = excluded.expires_at;
    update public.connected_accounts set sync_state = 'syncing', last_sync_error = null, last_attempt_at = stamp where id = p_account_id;
    return jsonb_build_object('runId', run);
  end if;
  if lease.run_id is null or lease.run_id is distinct from (p_args->>'runId')::uuid or lease.user_id is distinct from p_user_id
     or lease.expires_at <= stamp then return null; end if;
  if p_action = 'fail' then
    update public.sync_runs set status = 'failed', error_code = coalesce(nullif(p_args->>'code', ''), 'PROVIDER_READ_FAILED'), finished_at = stamp where id = lease.run_id;
    update public.connected_accounts set sync_state = 'failed', last_sync_error = coalesce(nullif(p_args->>'code', ''), 'PROVIDER_READ_FAILED') where id = p_account_id;
    delete from kyu_private.simulated_lms_sync_leases where account_id = p_account_id;
    return jsonb_build_object('status', 'failed');
  end if;
  if p_action <> 'finish' then return null; end if;
  if jsonb_typeof(p_args->'courses') is distinct from 'array' or jsonb_typeof(p_args->'items') is distinct from 'array'
     or jsonb_typeof(p_args->'submissions') is distinct from 'array' then raise exception 'Invalid sync batch' using errcode = '22023'; end if;
  if jsonb_array_length(p_args->'courses') > 1000 or jsonb_array_length(p_args->'items') > 10000 or octet_length(p_args::text) > 8000000 then
    raise exception 'Sync batch too large' using errcode = '22023';
  end if;
  update public.courses set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
  update public.academic_items set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
  for course in select value from jsonb_array_elements(p_args->'courses') loop
    if coalesce(course->>'externalId', '') !~ '^[0-9a-f-]{36}$' or length(trim(coalesce(course->>'name', ''))) not between 1 and 200 then
      raise exception 'Invalid course' using errcode = '22023';
    end if;
    insert into public.courses (user_id, connected_account_id, provider, external_course_id, name, code, provider_metadata, synced_at, stale)
      values (p_user_id, p_account_id, 'simulated_lms', course->>'externalId', course->>'name', nullif(course->>'code', ''), course - 'externalId', stamp, false)
      on conflict (connected_account_id, external_course_id) do update set name = excluded.name, code = excluded.code,
        provider_metadata = excluded.provider_metadata, synced_at = excluded.synced_at, stale = false;
    course_count := course_count + 1;
  end loop;
  for item in select value from jsonb_array_elements(p_args->'items') loop
    if coalesce(item->>'externalId', '') !~ '^(assignment|resource|announcement):[0-9a-f-]{36}$'
       or coalesce(item->>'type', '') not in ('assignment', 'resource', 'announcement')
       or length(trim(coalesce(item->>'title', ''))) not between 1 and 300 or length(coalesce(item->>'description', '')) > 10000 then
      raise exception 'Invalid item' using errcode = '22023';
    end if;
    select id into course_uuid from public.courses
     where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = item->>'courseExternalId';
    if course_uuid is null then raise exception 'Course not in batch' using errcode = '22023'; end if;
    if item->>'sourceUrl' is not null and item->>'sourceUrl' !~ '^https://' then raise exception 'Invalid source URL' using errcode = '22023'; end if;
    insert into public.academic_items (user_id, course_id, connected_account_id, provider, external_id, type, title, description, due_at,
                                       source_url, provider_metadata, synced_at, stale, created_at)
      values (p_user_id, course_uuid, p_account_id, 'simulated_lms', item->>'externalId', item->>'type', item->>'title', coalesce(item->>'description', ''),
              (item->>'dueAt')::timestamptz, item->>'sourceUrl', coalesce(item->'metadata', '{}'::jsonb), stamp, false,
              coalesce((item->>'createdAt')::timestamptz, stamp))
      on conflict (connected_account_id, external_id) do update set title = excluded.title, description = excluded.description,
        due_at = excluded.due_at, source_url = excluded.source_url, provider_metadata = excluded.provider_metadata, synced_at = excluded.synced_at, stale = false
      returning id into item_uuid;
    insert into public.personal_task_states (user_id, item_id) values (p_user_id, item_uuid) on conflict do nothing;
    item_count := item_count + 1;
  end loop;
  for sub in select value from jsonb_array_elements(p_args->'submissions') loop
    if coalesce(sub->>'submissionId', '') !~ '^[0-9a-f-]{36}$' or coalesce(sub->>'state', '') not in ('assigned', 'turned_in', 'returned') then
      raise exception 'Invalid submission' using errcode = '22023';
    end if;
    select id into item_uuid from public.academic_items
     where connected_account_id = p_account_id and user_id = p_user_id and external_id = 'assignment:' || (sub->>'assignmentExternalId');
    if item_uuid is null then continue; end if;
    insert into public.provider_submissions (user_id, item_id, provider, provider_submission_id, official_state, last_verified_at,
                                             simulated_state, simulated_submission_id, simulated_feedback)
      values (p_user_id, item_uuid, 'simulated_lms', sub->>'submissionId', 'unknown', stamp, sub->>'state', sub->>'submissionId',
              case when jsonb_typeof(sub->'feedback') = 'object' then sub->'feedback' else null end)
      on conflict (item_id, user_id) do update set provider_submission_id = excluded.provider_submission_id, last_verified_at = excluded.last_verified_at,
        simulated_state = excluded.simulated_state, simulated_submission_id = excluded.simulated_submission_id,
        simulated_feedback = excluded.simulated_feedback,
        -- a confirmation only stands while the provider still reports a turned-in or returned state for the same submission
        simulation_confirmed_at = case when excluded.simulated_state in ('turned_in', 'returned')
                                        and public.provider_submissions.simulated_submission_id = excluded.simulated_submission_id
                                       then public.provider_submissions.simulation_confirmed_at else null end;
  end loop;
  update public.sync_runs set status = 'succeeded', finished_at = stamp where id = lease.run_id;
  update public.connected_accounts set sync_state = 'succeeded', last_sync_error = null, last_sync_at = stamp where id = p_account_id;
  delete from kyu_private.simulated_lms_sync_leases where account_id = p_account_id;
  return jsonb_build_object('status', 'succeeded', 'courseCount', course_count, 'itemCount', item_count, 'syncedAt', stamp);
end;
$$;
revoke all on function public.kyu_simulated_lms_sync(text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_simulated_lms_sync(text, uuid, uuid, jsonb) to service_role;

-- 5. Submission context and independently verified simulated receipts (service-only).
create function public.kyu_simulated_lms_submission(p_action text, p_user_id uuid, p_item_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item public.academic_items%rowtype;
  account public.connected_accounts%rowtype;
begin
  if p_user_id is null or p_item_id is null or jsonb_typeof(p_args) is distinct from 'object' then return null; end if;
  select * into item from public.academic_items
   where id = p_item_id and user_id = p_user_id and provider = 'simulated_lms' and type = 'assignment';
  if not found then return null; end if;
  select * into account from public.connected_accounts where id = item.connected_account_id and user_id = p_user_id;
  if p_action = 'context' then
    return jsonb_build_object('accountId', account.id, 'externalId', item.external_id, 'status', account.connection_status, 'stale', item.stale);
  end if;
  if p_action <> 'confirm' then return null; end if;
  -- Called only after Kyu's own GET of the submission matched the student, assignment, file hash and state.
  if coalesce(p_args->>'submissionId', '') !~ '^[0-9a-f-]{36}$' or coalesce(p_args->>'state', '') not in ('assigned', 'turned_in', 'returned') then
    return null;
  end if;
  insert into public.provider_submissions (user_id, item_id, provider, provider_submission_id, official_state, last_verified_at,
                                           simulated_state, simulated_submission_id, simulation_confirmed_at, simulated_feedback)
    values (p_user_id, p_item_id, 'simulated_lms', p_args->>'submissionId', 'unknown', clock_timestamp(), p_args->>'state', p_args->>'submissionId',
            case when p_args->>'state' in ('turned_in', 'returned') then clock_timestamp() end,
            case when jsonb_typeof(p_args->'feedback') = 'object' then p_args->'feedback' end)
    on conflict (item_id, user_id) do update set provider_submission_id = excluded.provider_submission_id,
      last_verified_at = excluded.last_verified_at, simulated_state = excluded.simulated_state,
      simulated_submission_id = excluded.simulated_submission_id, simulation_confirmed_at = excluded.simulation_confirmed_at,
      simulated_feedback = excluded.simulated_feedback;
  return jsonb_build_object('itemId', p_item_id, 'state', p_args->>'state', 'confirmed', p_args->>'state' in ('turned_in', 'returned'));
end;
$$;
revoke all on function public.kyu_simulated_lms_submission(text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_simulated_lms_submission(text, uuid, uuid, jsonb) to service_role;

-- 6. Personal To do / Done for simulated items (same semantics as Google; never touches submissions).
create or replace function public.m3a_set_provider_progress(p_item_id uuid, p_version integer, p_progress text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare state public.personal_task_states%rowtype;
begin
  if p_progress not in ('todo','done') or p_progress is null or p_version is null or p_version < 1 then raise exception 'Invalid progress' using errcode = '22023'; end if;
  if not exists (select 1 from public.academic_items where id = p_item_id and user_id = auth.uid() and provider in ('google_classroom', 'simulated_lms')) then return null; end if;
  select * into state from public.personal_task_states where user_id = auth.uid() and item_id = p_item_id for update;
  if not found then return null; end if;
  if state.progress = p_progress then return jsonb_build_object('id', p_item_id, 'progress', state.progress, 'completed_at', state.completed_at, 'version', state.progress_version); end if;
  if state.progress_version <> p_version then raise exception 'Progress changed' using errcode = 'PT409'; end if;
  update public.personal_task_states set progress = p_progress, completed_at = case when p_progress = 'done' then clock_timestamp() else null end,
    progress_version = progress_version + 1 where user_id = auth.uid() and item_id = p_item_id returning * into state;
  return jsonb_build_object('id', p_item_id, 'progress', state.progress, 'completed_at', state.completed_at, 'version', state.progress_version);
end;
$$;

-- 7. Snapshot: Google rows are byte-for-byte the same objects plus 'provider' and 'type';
--    simulated rows come with their simulated submission observation.
create or replace function public.m3a_academic_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
select jsonb_build_object(
  'tasks', public.m2_list_personal_tasks(),
  'courses', coalesce((select jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'code', c.code, 'provider', c.provider, 'provider_metadata', c.provider_metadata, 'synced_at', c.synced_at,
    'stale', c.stale or a.connection_status not in ('read_only','connected') or a.sync_state in ('partial','failed')) order by c.id)
    from public.courses c join public.connected_accounts a on a.id = c.connected_account_id and a.user_id = c.user_id where c.user_id = auth.uid()), '[]'::jsonb),
  'providerItems', coalesce((select jsonb_agg(jsonb_build_object(
    'id', i.id, 'course_id', i.course_id, 'title', i.title, 'description', i.description, 'due_at', i.due_at, 'source_url', i.source_url,
    'created_at', i.created_at, 'updated_at', i.updated_at, 'provider_metadata', i.provider_metadata, 'synced_at', i.synced_at,
    'stale', i.stale or a.connection_status not in ('read_only','connected') or a.sync_state in ('partial','failed'),
    'progress', s.progress, 'priority', s.priority, 'completed_at', s.completed_at, 'version', s.progress_version,
    'provider', i.provider, 'type', i.type,
    'simulated', case when i.provider = 'simulated_lms' then (
      select jsonb_build_object('state', p.simulated_state, 'submissionId', p.simulated_submission_id, 'confirmedAt', p.simulation_confirmed_at,
                                'feedback', p.simulated_feedback, 'verifiedAt', p.last_verified_at, 'officialState', p.official_state)
        from public.provider_submissions p where p.item_id = i.id and p.user_id = i.user_id) end) order by i.id)
    from public.academic_items i join public.connected_accounts a on a.id = i.connected_account_id and a.user_id = i.user_id
    join public.personal_task_states s on s.item_id = i.id and s.user_id = i.user_id
    where i.user_id = auth.uid() and i.provider in ('google_classroom', 'simulated_lms')), '[]'::jsonb),
  'providerReady', true);
$$;

commit;
