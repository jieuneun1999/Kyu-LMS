begin;

alter table public.provider_submissions add column google_state text
  check (google_state is null or (provider = 'google_classroom' and google_state in
    ('NEW','CREATED','TURNED_IN','RETURNED','RECLAIMED_BY_STUDENT')));

create table kyu_private.google_submission_slots (
  item_id uuid primary key,
  user_id uuid not null,
  account_id uuid not null,
  provider text not null default 'google_classroom' check (provider = 'google_classroom'),
  attempt_id uuid not null unique,
  lease_id uuid,
  lease_until timestamptz,
  lease_version uuid,
  drive_id text check (drive_id ~ '^[A-Za-z0-9_-]+$' and length(drive_id)<=256),
  file_name text check (length(file_name) between 1 and 150),
  file_mime text check (file_mime in ('application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document')),
  file_sha text check (file_sha ~ '^[a-f0-9]{64}$'),
  file_size integer check (file_size between 1 and 2097152),
  in_doubt text check (in_doubt in ('attach','turn_in')),
  foreign key (item_id,user_id,provider,account_id)
    references public.academic_items(id,user_id,provider,connected_account_id) on delete cascade,
  foreign key (attempt_id,user_id) references public.submission_attempts(id,user_id) on delete cascade
);
alter table kyu_private.google_submission_slots enable row level security;
revoke all on kyu_private.google_submission_slots from public, anon, authenticated, service_role;

create function public.kyu_google_submission(
  p_action text, p_user_id uuid, p_item_id uuid, p_account_id uuid, p_args jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential kyu_private.google_connections%rowtype;
  account public.connected_accounts%rowtype;
  slot kyu_private.google_submission_slots%rowtype;
  new_attempt uuid;
  lease uuid := (p_args->>'lease')::uuid;
  stamp timestamptz := clock_timestamp();
  observed timestamptz;
  state text;
  resource text;
begin
  if jsonb_typeof(p_args) is distinct from 'object' then return null; end if;
  select * into credential from kyu_private.google_connections where user_id=p_user_id for update;
  if not found or credential.account_id is distinct from p_account_id
    or credential.version is distinct from (p_args->>'version')::uuid or credential.token_ciphertext is null then return null; end if;
  select * into account from public.connected_accounts
    where id=p_account_id and user_id=p_user_id and provider='google_classroom' for update;
  if not found or account.connection_status not in ('read_only','connected')
    or account.provider_user_id is distinct from p_args->>'sub' then return null; end if;
  if p_action in ('claim','check','reserve','uploaded','mark','denied') and not (
    account.scopes @> array['https://www.googleapis.com/auth/classroom.coursework.me',
                            'https://www.googleapis.com/auth/drive.file']
  ) then return null; end if;
  perform 1 from public.academic_items
    where id=p_item_id and user_id=p_user_id and connected_account_id=p_account_id and provider='google_classroom';
  if not found then return null; end if;
  select * into slot from kyu_private.google_submission_slots where item_id=p_item_id for update;

  if p_action='claim' then
    if slot.lease_until > stamp then return jsonb_build_object('busy',true); end if;
    if slot.item_id is null then
      insert into public.submission_attempts(user_id,item_id,connected_account_id,provider,idempotency_key,stage)
        values(p_user_id,p_item_id,p_account_id,'google_classroom',gen_random_uuid(),'validating') returning id into new_attempt;
      insert into kyu_private.google_submission_slots(item_id,user_id,account_id,attempt_id)
        values(p_item_id,p_user_id,p_account_id,new_attempt);
    end if;
    update kyu_private.google_submission_slots
      set lease_id=gen_random_uuid(),lease_until=stamp+interval '3 minutes',lease_version=credential.version
      where item_id=p_item_id returning * into slot;
  elsif p_action='observe' then
    if slot.lease_until>stamp and (lease is distinct from slot.lease_id or slot.lease_version is distinct from credential.version) then
      return jsonb_build_object('busy',true);
    end if;
    if lease is not null and (slot.lease_until is null or slot.lease_until<=stamp or lease is distinct from slot.lease_id) then return null; end if;
    state := p_args->>'state';
    observed := (p_args->>'verifiedAt')::timestamptz;
    if state is null or state not in ('NEW','CREATED','TURNED_IN','RETURNED','RECLAIMED_BY_STUDENT')
      or observed is null or observed>stamp+interval '10 seconds' or observed<stamp-interval '3 minutes'
      or coalesce(p_args->>'submissionId','') !~ '^[A-Za-z0-9_-]+$'
      or length(p_args->>'submissionId')>256 then return null; end if;
    insert into public.provider_submissions(user_id,item_id,provider,provider_submission_id,official_state,google_state,last_verified_at,submitted_at)
      values(p_user_id,p_item_id,'google_classroom',p_args->>'submissionId',
        case state when 'TURNED_IN' then 'submitted' when 'RETURNED' then 'returned' else 'not_submitted' end,
        state,observed,case when state='TURNED_IN' then observed end)
      on conflict(item_id,user_id) do update set
        provider_submission_id=excluded.provider_submission_id, official_state=excluded.official_state,
        google_state=excluded.google_state, last_verified_at=excluded.last_verified_at,
        submitted_at=case when excluded.google_state='TURNED_IN' and provider_submissions.google_state='TURNED_IN'
          and provider_submissions.provider_submission_id=excluded.provider_submission_id
          then provider_submissions.submitted_at else excluded.submitted_at end
      where provider_submissions.last_verified_at<=excluded.last_verified_at;
    if not found then return jsonb_build_object('superseded',true); end if;
    if slot.drive_id is not null and p_args->'attachmentIds' ? slot.drive_id then
      insert into public.submission_resources(user_id,attempt_id,provider_resource_id,attachment_state)
        values(p_user_id,slot.attempt_id,slot.drive_id,'attached')
        on conflict(attempt_id,provider_resource_id) do update set attachment_state='attached';
    elsif slot.drive_id is not null then
      update public.submission_resources set attachment_state='uploaded'
        where attempt_id=slot.attempt_id and provider_resource_id=slot.drive_id and attachment_state='attached';
    end if;
    if slot.attempt_id is not null then
      update kyu_private.google_submission_slots set in_doubt=null where item_id=p_item_id
        and ((in_doubt='attach' and p_args->'attachmentIds' ? slot.drive_id)
          or (in_doubt='turn_in' and state='TURNED_IN'));
      select * into slot from kyu_private.google_submission_slots where item_id=p_item_id;
      update public.submission_attempts set stage=case
        when state='TURNED_IN' then 'verified_submitted'
        when slot.in_doubt is not null then 'verification_pending'
        when error_code is not null then 'failed'
        when p_args->'attachmentIds' ? slot.drive_id then 'attached'
        when slot.drive_id is not null then 'uploading' else 'validating' end,
        error_code=case when state='TURNED_IN' then null else error_code end
        where id=slot.attempt_id;
    end if;
  elsif p_action<>'inspect' then
    if lease is null or lease is distinct from slot.lease_id or slot.lease_until<=stamp or
      slot.lease_version is distinct from credential.version then return null; end if;
    case p_action
    when 'check' then null;
    when 'reserve' then
      if slot.drive_id is not null or coalesce(p_args->>'id','') !~ '^[A-Za-z0-9_-]+$' or length(p_args->>'id')>256
        or nullif(p_args->>'name','') is null or nullif(p_args->>'mime','') is null
        or nullif(p_args->>'hash','') is null or nullif(p_args->>'size','') is null then return null; end if;
      update kyu_private.google_submission_slots set drive_id=p_args->>'id',file_name=p_args->>'name',
        file_mime=p_args->>'mime',file_sha=p_args->>'hash',file_size=(p_args->>'size')::integer
        where item_id=p_item_id returning * into slot;
      update public.submission_attempts set stage='uploading' where id=slot.attempt_id;
    when 'uploaded' then
      if slot.drive_id is null then return null; end if;
      insert into public.submission_resources(user_id,attempt_id,provider_resource_id,attachment_state)
        values(p_user_id,slot.attempt_id,slot.drive_id,'uploaded') on conflict do nothing;
    when 'mark' then
      if slot.in_doubt is not null or slot.drive_id is null or
        coalesce(p_args->>'operation','') not in ('attach','turn_in') then return null; end if;
      update kyu_private.google_submission_slots set in_doubt=p_args->>'operation' where item_id=p_item_id returning * into slot;
      update public.submission_attempts set stage=case when slot.in_doubt='turn_in' then 'submitting' else 'verification_pending' end,
        error_code=null
        where id=slot.attempt_id;
    when 'denied' then
      update kyu_private.google_submission_slots set in_doubt=null where item_id=p_item_id returning * into slot;
      update public.submission_attempts set stage='failed',error_code='PROVIDER_DENIED' where id=slot.attempt_id;
    when 'release' then
      update kyu_private.google_submission_slots set lease_id=null,lease_until=null,lease_version=null
        where item_id=p_item_id returning * into slot;
    else return null;
    end case;
  end if;

  if slot.attempt_id is not null then
    select attachment_state into resource from public.submission_resources
      where attempt_id=slot.attempt_id and provider_resource_id=slot.drive_id;
  end if;
  return jsonb_build_object('lease',case when p_action='claim' then slot.lease_id end,
    'driveId',slot.drive_id,'name',slot.file_name,'mime',slot.file_mime,'hash',slot.file_sha,
    'size',slot.file_size,'pending',slot.in_doubt is not null,'resource',resource);
end;
$$;
revoke all on function public.kyu_google_submission(text,uuid,uuid,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.kyu_google_submission(text,uuid,uuid,uuid,jsonb) to service_role;

commit;
