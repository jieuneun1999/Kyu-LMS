begin;

alter table public.academic_items drop constraint academic_items_title_check;
alter table public.academic_items add constraint academic_items_title_check
  check (length(trim(title)) between 1 and (case when provider = 'google_classroom' then 3000 else 300 end));
alter table public.connected_accounts
  add column sync_state text not null default 'idle' check (sync_state in ('idle','syncing','succeeded','partial','failed')),
  add column last_sync_error text,
  add column last_attempt_at timestamptz;
alter table public.courses
  add column provider_metadata jsonb not null default '{}' check (jsonb_typeof(provider_metadata) = 'object'),
  add column synced_at timestamptz,
  add column stale boolean not null default true;
alter table public.academic_items
  add column provider_metadata jsonb not null default '{}' check (jsonb_typeof(provider_metadata) = 'object'),
  add column synced_at timestamptz,
  add column stale boolean not null default true;
alter table public.personal_task_states add column progress_version integer not null default 1 check (progress_version >= 1);

create table kyu_private.google_sync_leases (
  account_id uuid primary key,
  user_id uuid not null,
  provider text not null default 'google_classroom' check (provider = 'google_classroom'),
  run_id uuid not null references public.sync_runs(id) on delete cascade,
  credential_version uuid not null,
  expires_at timestamptz not null,
  foreign key (account_id,user_id,provider) references public.connected_accounts(id,user_id,provider) on delete cascade
);
alter table kyu_private.google_sync_leases enable row level security;
revoke all on kyu_private.google_sync_leases from public, anon, authenticated, service_role;

create function public.kyu_google_sync(p_action text, p_user_id uuid, p_account_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential kyu_private.google_connections%rowtype;
  account public.connected_accounts%rowtype;
  lease kyu_private.google_sync_leases%rowtype;
  run uuid;
  course jsonb;
  item jsonb;
  course_uuid uuid;
  item_uuid uuid;
  complete boolean;
  stamp timestamptz := clock_timestamp();
  course_count integer := 0;
  item_count integer := 0;
begin
  if p_user_id is null or p_account_id is null or jsonb_typeof(p_args) is distinct from 'object' then return null; end if;
  select * into credential from kyu_private.google_connections where user_id=p_user_id for update;
  if not found or credential.account_id is distinct from p_account_id or credential.token_ciphertext is null then return null; end if;
  select * into account from public.connected_accounts where id=p_account_id and user_id=p_user_id and provider='google_classroom' for update;
  if not found or account.connection_status not in ('read_only','connected') then return null; end if;
  select * into lease from kyu_private.google_sync_leases where account_id=p_account_id for update;
  if p_action='begin' then
    if credential.version is distinct from (p_args->>'version')::uuid then return null; end if;
    if lease.expires_at > stamp then return jsonb_build_object('busy',true); end if;
    if lease.run_id is not null then
      update public.sync_runs set status='failed',error_code='INTERRUPTED',finished_at=stamp where id=lease.run_id and status='running';
    end if;
    insert into public.sync_runs(user_id,connected_account_id,provider,status)
      values(p_user_id,p_account_id,'google_classroom','running') returning id into run;
    insert into kyu_private.google_sync_leases(account_id,user_id,run_id,credential_version,expires_at)
      values(p_account_id,p_user_id,run,credential.version,stamp+interval '2 minutes')
      on conflict(account_id) do update set run_id=excluded.run_id,credential_version=excluded.credential_version,expires_at=excluded.expires_at;
    update public.connected_accounts set sync_state='syncing',last_sync_error=null,last_attempt_at=stamp where id=p_account_id;
    return jsonb_build_object('runId',run);
  end if;
  if lease.run_id is null or lease.run_id is distinct from (p_args->>'runId')::uuid or
    lease.user_id is distinct from p_user_id or lease.expires_at<=stamp or credential.version is distinct from lease.credential_version then return null; end if;
  if p_action='fail' then
    update public.sync_runs set status='failed',error_code='PROVIDER_READ_FAILED',finished_at=stamp where id=lease.run_id;
    update public.connected_accounts set sync_state='failed',last_sync_error='PROVIDER_READ_FAILED' where id=p_account_id;
    update public.courses set stale=true where connected_account_id=p_account_id and user_id=p_user_id;
    update public.academic_items set stale=true where connected_account_id=p_account_id and user_id=p_user_id;
    delete from kyu_private.google_sync_leases where account_id=p_account_id;
    return jsonb_build_object('status','failed');
  end if;
  if p_action<>'finish' then return null; end if;
  if jsonb_typeof(p_args->'courses') is distinct from 'array' or jsonb_typeof(p_args->'items') is distinct from 'array' or
    jsonb_typeof(p_args->'completedCourseIds') is distinct from 'array' or jsonb_typeof(p_args->'issues') is distinct from 'array' then raise exception 'Invalid sync batch' using errcode='22023'; end if;
  if jsonb_array_length(p_args->'courses')>10000 or jsonb_array_length(p_args->'items')>10000 or octet_length(p_args::text)>16000000 then raise exception 'Sync batch too large' using errcode='22023'; end if;
  complete := jsonb_array_length(p_args->'issues')=0;
  update public.courses set stale=true where connected_account_id=p_account_id and user_id=p_user_id;
  update public.academic_items set stale=true where connected_account_id=p_account_id and user_id=p_user_id;
  for course in select value from jsonb_array_elements(p_args->'courses') loop
    if coalesce(course->>'externalId','') !~ '^[A-Za-z0-9_-]+$' or length(course->>'externalId')>256 or length(trim(course->>'name')) not between 1 and 750 then raise exception 'Invalid course' using errcode='22023'; end if;
    insert into public.courses(user_id,connected_account_id,provider,external_course_id,name,code,provider_metadata,synced_at,stale)
      values(p_user_id,p_account_id,'google_classroom',course->>'externalId',course->>'name',nullif(course->>'section',''),course,stamp,
        course->>'state'<>'ACTIVE' or not (p_args->'completedCourseIds' ? (course->>'externalId')))
      on conflict(connected_account_id,external_course_id) do update set name=excluded.name,code=excluded.code,
        provider_metadata=excluded.provider_metadata,synced_at=excluded.synced_at,stale=excluded.stale;
    course_count:=course_count+1;
  end loop;
  for item in select value from jsonb_array_elements(p_args->'items') loop
    if coalesce(item->>'courseExternalId','') !~ '^[A-Za-z0-9_-]+$' or coalesce(item->>'workId','') !~ '^[A-Za-z0-9_-]+$' or
      length(item->>'courseExternalId')>256 or length(item->>'workId')>256 or item->>'externalId' is distinct from ('['||to_json(item->>'courseExternalId')::text||','||to_json(item->>'workId')::text||']') or
      not (p_args->'completedCourseIds' ? (item->>'courseExternalId')) or length(coalesce(item->>'description',''))>30000 then raise exception 'Invalid coursework' using errcode='22023'; end if;
    select id into course_uuid from public.courses where connected_account_id=p_account_id and user_id=p_user_id and external_course_id=item->>'courseExternalId';
    if course_uuid is null then raise exception 'Course not in batch' using errcode='22023'; end if;
    if item->>'sourceUrl' is not null and item->>'sourceUrl' !~ '^https://classroom\.google\.com/' then raise exception 'Invalid source URL' using errcode='22023'; end if;
    insert into public.academic_items(user_id,course_id,connected_account_id,provider,external_id,type,title,description,due_at,source_url,provider_metadata,synced_at,stale,created_at)
      values(p_user_id,course_uuid,p_account_id,'google_classroom',item->>'externalId','assignment',item->>'title',coalesce(item->>'description',''),
        (item->>'dueAt')::timestamptz,item->>'sourceUrl',item,stamp,false,(item->>'createdAt')::timestamptz)
      on conflict(connected_account_id,external_id) do update set title=excluded.title,description=excluded.description,due_at=excluded.due_at,
        source_url=excluded.source_url,provider_metadata=excluded.provider_metadata,synced_at=excluded.synced_at,stale=false
      returning id into item_uuid;
    insert into public.personal_task_states(user_id,item_id) values(p_user_id,item_uuid) on conflict do nothing;
    item_count:=item_count+1;
  end loop;
  update public.sync_runs set status=case when complete then 'succeeded' else 'failed' end,
    error_code=case when complete then null else 'PARTIAL' end,finished_at=stamp where id=lease.run_id;
  update public.connected_accounts set sync_state=case when complete then 'succeeded' else 'partial' end,
    last_sync_error=case when complete then null else 'PARTIAL' end,last_sync_at=case when complete then stamp else last_sync_at end where id=p_account_id;
  delete from kyu_private.google_sync_leases where account_id=p_account_id;
  return jsonb_build_object('status',case when complete then 'succeeded' else 'partial' end,'courseCount',course_count,'itemCount',item_count,
    'syncedAt',case when complete then stamp else null end,'canSubmit',false);
end;
$$;
revoke all on function public.kyu_google_sync(text,uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.kyu_google_sync(text,uuid,uuid,jsonb) to service_role;

create function public.m3a_set_provider_progress(p_item_id uuid,p_version integer,p_progress text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare state public.personal_task_states%rowtype;
begin
  if p_progress not in ('todo','done') or p_progress is null or p_version is null or p_version<1 then raise exception 'Invalid progress' using errcode='22023'; end if;
  if not exists(select 1 from public.academic_items where id=p_item_id and user_id=auth.uid() and provider='google_classroom') then return null; end if;
  select * into state from public.personal_task_states where user_id=auth.uid() and item_id=p_item_id for update;
  if not found then return null; end if;
  if state.progress=p_progress then return jsonb_build_object('id',p_item_id,'progress',state.progress,'completed_at',state.completed_at,'version',state.progress_version); end if;
  if state.progress_version<>p_version then raise exception 'Progress changed' using errcode='PT409'; end if;
  update public.personal_task_states set progress=p_progress,completed_at=case when p_progress='done' then clock_timestamp() else null end,
    progress_version=progress_version+1 where user_id=auth.uid() and item_id=p_item_id returning * into state;
  return jsonb_build_object('id',p_item_id,'progress',state.progress,'completed_at',state.completed_at,'version',state.progress_version);
end;
$$;
revoke all on function public.m3a_set_provider_progress(uuid,integer,text) from public,anon;
grant execute on function public.m3a_set_provider_progress(uuid,integer,text) to authenticated;

create function public.m3a_academic_snapshot()
returns jsonb language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
  'tasks',public.m2_list_personal_tasks(),
  'courses',coalesce((select jsonb_agg(jsonb_build_object(
    'id',c.id,'name',c.name,'code',c.code,'provider',c.provider,'provider_metadata',c.provider_metadata,'synced_at',c.synced_at,
    'stale',c.stale or a.connection_status not in ('read_only','connected') or a.sync_state in ('partial','failed')) order by c.id)
    from public.courses c join public.connected_accounts a on a.id=c.connected_account_id and a.user_id=c.user_id where c.user_id=auth.uid()),'[]'::jsonb),
  'providerItems',coalesce((select jsonb_agg(jsonb_build_object(
    'id',i.id,'course_id',i.course_id,'title',i.title,'description',i.description,'due_at',i.due_at,'source_url',i.source_url,
    'created_at',i.created_at,'updated_at',i.updated_at,'provider_metadata',i.provider_metadata,'synced_at',i.synced_at,
    'stale',i.stale or a.connection_status not in ('read_only','connected') or a.sync_state in ('partial','failed'),
    'progress',s.progress,'priority',s.priority,'completed_at',s.completed_at,'version',s.progress_version) order by i.id)
    from public.academic_items i join public.connected_accounts a on a.id=i.connected_account_id and a.user_id=i.user_id
    join public.personal_task_states s on s.item_id=i.id and s.user_id=i.user_id
    where i.user_id=auth.uid() and i.provider='google_classroom'),'[]'::jsonb),
  'providerReady',true);
$$;
revoke all on function public.m3a_academic_snapshot() from public,anon;
grant execute on function public.m3a_academic_snapshot() to authenticated;

commit;
