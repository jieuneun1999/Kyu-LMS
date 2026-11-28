create table kyu_private.classroom_enrollment_opt_ins (
  account_id uuid primary key references public.connected_accounts(id) on delete cascade,
  generation uuid not null default gen_random_uuid(),
  observed_at timestamptz
);

create table kyu_private.classroom_enrollment_codes (
  account_id uuid not null references kyu_private.classroom_enrollment_opt_ins(account_id) on delete cascade,
  course_id uuid not null references public.courses(id) on delete cascade,
  digest text not null check (digest ~ '^[0-9a-f]{64}$'),
  key_version text not null check (key_version ~ '^[a-zA-Z0-9_-]{1,32}$'),
  expires_at timestamptz not null,
  primary key (account_id, course_id)
);
create index classroom_enrollment_digest on kyu_private.classroom_enrollment_codes (key_version, digest);

create table kyu_private.classroom_enrollment_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  window_start timestamptz not null default now(),
  attempts integer not null default 0,
  lease uuid,
  lease_until timestamptz
);

alter table kyu_private.classroom_enrollment_opt_ins enable row level security;
alter table kyu_private.classroom_enrollment_codes enable row level security;
alter table kyu_private.classroom_enrollment_attempts enable row level security;
revoke all on kyu_private.classroom_enrollment_opt_ins, kyu_private.classroom_enrollment_codes,
  kyu_private.classroom_enrollment_attempts from public, anon, authenticated, service_role;

create function public.kyu_classroom_enrollment(p_action text, p_user uuid, p_args jsonb)
returns jsonb language plpgsql security definer set search_path to ''
as $$
declare
  account uuid;
  current_window kyu_private.classroom_enrollment_attempts%rowtype;
  opt_in kyu_private.classroom_enrollment_opt_ins%rowtype;
  snapshot_time timestamptz;
  matches jsonb;
begin
  if p_user is null then return null; end if;

  if p_action in ('claim', 'resume') then
    insert into kyu_private.classroom_enrollment_attempts(user_id) values (p_user) on conflict do nothing;
    select * into current_window from kyu_private.classroom_enrollment_attempts where user_id = p_user for update;
    if current_window.lease_until > now() then return '{"status":"busy"}'; end if;
    if current_window.window_start < now() - interval '5 minutes' then
      current_window.window_start := now();
      current_window.attempts := 0;
    end if;
    if p_action = 'claim' and current_window.attempts >= 8 then return '{"status":"rate_limited"}'; end if;
    current_window.lease := gen_random_uuid();
    update kyu_private.classroom_enrollment_attempts
      set window_start = current_window.window_start, attempts = current_window.attempts + case when p_action = 'claim' then 1 else 0 end,
          lease = current_window.lease, lease_until = now() + interval '2 minutes'
      where user_id = p_user;
    return jsonb_build_object('lease', current_window.lease);
  end if;

  if p_action = 'release' then
    update kyu_private.classroom_enrollment_attempts set lease = null, lease_until = null
      where user_id = p_user and lease = (p_args->>'lease')::uuid;
    return to_jsonb(found);
  end if;

  if p_action = 'resolve' then
    select jsonb_agg(jsonb_build_object('courseId', matched.external_course_id,
      'teacherId', matched.user_id, 'accountId', matched.account_id)) into matches
    from (
      select distinct on (c.external_course_id) c.external_course_id, c.user_id, e.account_id
      from kyu_private.classroom_enrollment_codes e
      join public.courses c on c.id = e.course_id and c.connected_account_id = e.account_id
      join public.connected_accounts a on a.id = e.account_id and a.user_id = c.user_id
      where e.key_version = p_args->>'keyVersion' and e.digest = p_args->>'digest'
        and e.expires_at > now() and c.provider = 'google_classroom' and a.provider = c.provider
        and a.connection_status in ('connected','read_only') and not c.stale
        and c.classroom_role = 'teacher' and c.course_state = 'ACTIVE'
      and c.provider_metadata->>'ownerId' = a.provider_user_id
      order by c.external_course_id, e.expires_at desc, e.account_id
      limit 2
    ) matched;
    return case when jsonb_array_length(matches) = 1 then matches->0 else null end;
  end if;

  account := (p_args->>'accountId')::uuid;
  if not exists (select 1 from public.connected_accounts a
      where a.id = account and a.user_id = p_user and a.provider = 'google_classroom') then return null; end if;

  if p_action = 'disable' then
    delete from kyu_private.classroom_enrollment_opt_ins where account_id = account;
    return to_jsonb(false);
  end if;

  if p_action = 'enable' then
    if not exists (
      select 1 from public.courses c join public.connected_accounts a on a.id = c.connected_account_id
      where c.connected_account_id = account and c.user_id = p_user and c.provider = 'google_classroom'
        and a.connection_status in ('connected','read_only') and c.classroom_role = 'teacher'
        and c.course_state = 'ACTIVE' and not c.stale and c.provider_metadata->>'ownerId' = a.provider_user_id
    ) then return null; end if;
    insert into kyu_private.classroom_enrollment_opt_ins(account_id) values (account) on conflict do nothing;
  end if;

  if p_action in ('status','enable','replace') then
    select * into opt_in from kyu_private.classroom_enrollment_opt_ins where account_id = account for update;
    if not found then return null; end if;
    if p_action <> 'replace' then return jsonb_build_object('generation', opt_in.generation); end if;

    snapshot_time := coalesce((p_args->>'observedAt')::timestamptz, now());
    if opt_in.generation is distinct from (p_args->>'generation')::uuid
      or snapshot_time <= opt_in.observed_at or snapshot_time > now() + interval '1 minute'
      or snapshot_time < now() - interval '10 minutes'
      or jsonb_typeof(p_args->'mappings') is distinct from 'array'
      or jsonb_array_length(p_args->'mappings') > 500 then return null; end if;

    delete from kyu_private.classroom_enrollment_codes where account_id = account;
    insert into kyu_private.classroom_enrollment_codes (account_id, course_id, digest, key_version, expires_at)
    select account, c.id, entry->>'digest', p_args->>'keyVersion', snapshot_time + interval '40 minutes'
    from jsonb_array_elements(p_args->'mappings') entry
    join public.courses c on c.external_course_id = entry->>'courseId'
    where c.connected_account_id = account and c.user_id = p_user and c.provider = 'google_classroom'
      and c.classroom_role = 'teacher' and c.course_state = 'ACTIVE' and not c.stale;
    update kyu_private.classroom_enrollment_opt_ins set observed_at = snapshot_time where account_id = account;
    return to_jsonb(true);
  end if;

  return null;
end;
$$;

create function kyu_private.revoke_classroom_enrollment_on_disconnect()
returns trigger language plpgsql security definer set search_path to ''
as $$
begin
  delete from kyu_private.classroom_enrollment_opt_ins where account_id = new.id;
  return new;
end;
$$;
revoke all on function kyu_private.revoke_classroom_enrollment_on_disconnect() from public, anon, authenticated, service_role;
create trigger classroom_enrollment_disconnect
  after update of connection_status on public.connected_accounts for each row
  when (old.connection_status in ('connected','read_only') and new.connection_status not in ('connected','read_only'))
  execute function kyu_private.revoke_classroom_enrollment_on_disconnect();

revoke all on function public.kyu_classroom_enrollment(text,uuid,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.kyu_classroom_enrollment(text,uuid,jsonb) to service_role;
