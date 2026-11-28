begin;

-- Route validation is mandatory for writes. Browser sessions retain only owner-scoped RPCs.
revoke all on table public.personal_task_attachments from public, anon, authenticated;
revoke all on function public.m2_add_personal_task_attachment(uuid, uuid, text, text, integer, text)
  from public, anon, authenticated, service_role;

create or replace function public.m2_task_attachments_meta(p_item_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', att.id,
        'item_id', att.item_id,
        'file_name', att.file_name,
        'mime_type', att.mime_type,
        'size_bytes', att.size_bytes,
        'created_at', att.created_at
      )
      order by att.created_at asc, att.id asc
    ),
    '[]'::jsonb
  )
  from public.personal_task_attachments att
  where att.item_id = p_item_id and att.user_id = (select auth.uid());
$$;

create or replace function public.m2_get_personal_task_attachment(p_item_id uuid, p_attachment_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', att.id,
    'item_id', att.item_id,
    'file_name', att.file_name,
    'mime_type', att.mime_type,
    'size_bytes', att.size_bytes,
    'content_base64', att.content_base64,
    'created_at', att.created_at
  )
  from public.personal_task_attachments att
  join public.academic_items a on a.id = att.item_id and a.user_id = att.user_id
  where att.id = p_attachment_id
    and att.item_id = p_item_id
    and att.user_id = (select auth.uid())
    and a.provider = 'personal'
    and a.type = 'personal_task';
$$;

create or replace function public.m2_delete_personal_task_attachment(p_item_id uuid, p_attachment_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
begin
  if v_owner is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;

  perform 1 from public.academic_items
    where id = p_item_id and user_id = v_owner and provider = 'personal' and type = 'personal_task'
    for update;
  if not found then
    return null;
  end if;

  delete from public.personal_task_attachments
    where id = p_attachment_id and item_id = p_item_id and user_id = v_owner;
  if not found then
    return null;
  end if;

  update public.academic_items
    set personal_version = personal_version + 1
    where id = p_item_id and user_id = v_owner;

  return public.m2_task_json(p_item_id);
end;
$$;

create or replace function public.m2_owned_task_json(p_id uuid, p_owner uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'title', a.title, 'description', a.description, 'due_at', a.due_at,
    'created_at', a.created_at, 'updated_at', a.updated_at, 'version', a.personal_version,
    'progress', s.progress, 'priority', s.priority, 'completed_at', s.completed_at,
    'course_id', c.id, 'course_name', c.name, 'course_code', c.code,
    'attachments', coalesce((select jsonb_agg(jsonb_build_object('id', att.id, 'item_id', att.item_id, 'file_name', att.file_name, 'mime_type', att.mime_type, 'size_bytes', att.size_bytes, 'created_at', att.created_at) order by att.created_at, att.id) from public.personal_task_attachments att where att.item_id = a.id and att.user_id = p_owner), '[]'::jsonb)
  ) from public.academic_items a
  join public.personal_task_states s on s.item_id = a.id and s.user_id = a.user_id
  left join public.personal_task_courses tc on tc.item_id = a.id and tc.user_id = a.user_id
  left join public.courses c on c.id = tc.course_id and c.user_id = tc.user_id
  where a.id = p_id and a.user_id = p_owner and a.provider = 'personal' and a.type = 'personal_task';
$$;

revoke all on function public.m2_owned_task_json(uuid, uuid) from public, anon, authenticated, service_role;

create or replace function public.m2_task_json(p_id uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.m2_owned_task_json(p_id, auth.uid());
$$;

create function public.m2_add_validated_task_attachment(
  p_owner uuid,
  p_item_id uuid,
  p_request_id uuid,
  p_file_name text,
  p_mime_type text,
  p_size_bytes integer,
  p_content_base64 text
) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_existing public.personal_task_attachments%rowtype;
  v_count integer;
begin
  if p_owner is null or p_request_id is null or p_file_name is null
    or length(trim(p_file_name)) not between 1 and 200 or p_mime_type is null
    or p_size_bytes is null or p_size_bytes not between 1 and 5242880
    or p_content_base64 is null or length(p_content_base64) not between 1 and 7000000
    or octet_length(decode(p_content_base64, 'base64')) <> p_size_bytes then
    raise exception 'Invalid attachment input' using errcode = '22023';
  end if;

  perform 1 from public.academic_items
    where id = p_item_id and user_id = p_owner and provider = 'personal' and type = 'personal_task'
    for update;
  if not found then
    return null;
  end if;

  -- Serialize the request key even when two valid tasks are targeted concurrently.
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text || ':' || p_request_id::text, 0));
  select * into v_existing from public.personal_task_attachments
    where user_id = p_owner and request_id = p_request_id;
  if found then
    if v_existing.item_id is distinct from p_item_id
      or v_existing.file_name is distinct from trim(p_file_name)
      or v_existing.mime_type is distinct from p_mime_type
      or v_existing.size_bytes is distinct from p_size_bytes
      or decode(v_existing.content_base64, 'base64') is distinct from decode(p_content_base64, 'base64') then
      raise exception 'Request ID reused with different attachment' using errcode = 'PT409';
    end if;
    return public.m2_owned_task_json(p_item_id, p_owner);
  end if;

  select count(*) into v_count from public.personal_task_attachments
    where item_id = p_item_id and user_id = p_owner;
  if v_count >= 10 then
    raise exception 'Maximum attachments reached' using errcode = '22023';
  end if;

  insert into public.personal_task_attachments(
    user_id, item_id, provider, request_id, file_name, mime_type, size_bytes, content_base64
  ) values (
    p_owner, p_item_id, 'personal', p_request_id, trim(p_file_name), p_mime_type, p_size_bytes, p_content_base64
  );
  update public.academic_items set personal_version = personal_version + 1
    where id = p_item_id and user_id = p_owner;
  return public.m2_owned_task_json(p_item_id, p_owner);
end;
$$;
revoke all on function public.m2_add_validated_task_attachment(uuid, uuid, uuid, text, text, integer, text)
  from public, anon, authenticated;
grant execute on function public.m2_add_validated_task_attachment(uuid, uuid, uuid, text, text, integer, text)
  to service_role;

create or replace function public.kyu_enforce_personal_task_states()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_item_id uuid := case when tg_op = 'DELETE' then old.item_id else new.item_id end;
begin
  if current_user in ('authenticated', 'anon')
     or coalesce(current_setting('role', true), '') in ('authenticated', 'anon') then
    -- The task is already absent during its foreign-key cascade.
    if tg_op = 'DELETE' and pg_trigger_depth() > 1 and not exists (
      select 1 from public.academic_items a where a.id = old.item_id and a.user_id = old.user_id
    ) then
      return old;
    end if;
    if not exists (
      select 1 from public.academic_items a
      where a.id = v_item_id and a.provider = 'personal' and a.type = 'personal_task'
    ) then
      raise exception 'Provider coursework progress is read-only' using errcode = '42501';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end;
$$;

revoke all on function public.kyu_enforce_personal_task_states() from public, anon, authenticated;

commit;
