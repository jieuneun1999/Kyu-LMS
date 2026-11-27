begin;

create table public.personal_task_attachments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid(),
  item_id uuid not null,
  provider text not null default 'personal' check (provider = 'personal'),
  request_id uuid not null,
  file_name text not null check (length(trim(file_name)) between 1 and 200),
  mime_type text not null check (
    mime_type in (
      'image/png',
      'image/jpeg',
      'image/gif',
      'image/webp',
      'application/pdf',
      'text/plain',
      'text/markdown',
      'text/csv',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    )
  ),
  size_bytes integer not null check (size_bytes between 1 and 5242880),
  content_base64 text not null check (length(content_base64) between 1 and 7000000),
  created_at timestamptz not null default now(),
  unique (user_id, request_id),
  foreign key (item_id, user_id, provider)
    references public.academic_items(id, user_id, provider) on delete cascade
);

alter table public.personal_task_attachments enable row level security;
revoke all on public.personal_task_attachments from public, anon, authenticated;
grant select, insert, delete on public.personal_task_attachments to authenticated;

create policy own_personal_task_attachments
  on public.personal_task_attachments
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create index personal_task_attachments_item_idx
  on public.personal_task_attachments(item_id, user_id, created_at, id);

create function public.m2_task_attachments_meta(p_item_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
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

create or replace function public.m2_task_json(p_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'title', a.title, 'description', a.description, 'due_at', a.due_at,
    'created_at', a.created_at, 'updated_at', a.updated_at, 'version', a.personal_version,
    'progress', s.progress, 'priority', s.priority, 'completed_at', s.completed_at,
    'course_id', c.id, 'course_name', c.name, 'course_code', c.code,
    'attachments', public.m2_task_attachments_meta(a.id)
  ) from public.academic_items a
  join public.personal_task_states s on s.item_id = a.id and s.user_id = a.user_id
  left join public.personal_task_courses tc on tc.item_id = a.id and tc.user_id = a.user_id
  left join public.courses c on c.id = tc.course_id and c.user_id = tc.user_id
  where a.id = p_id and a.user_id = (select auth.uid()) and a.provider = 'personal' and a.type = 'personal_task';
$$;

create function public.m2_add_personal_task_attachment(
  p_item_id uuid,
  p_request_id uuid,
  p_file_name text,
  p_mime_type text,
  p_size_bytes integer,
  p_content_base64 text
) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare
  v_owner uuid := auth.uid();
  v_count integer;
  v_existing_item uuid;
  v_existing_name text;
begin
  if v_owner is null then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  if p_request_id is null or p_file_name is null or length(trim(p_file_name)) not between 1 and 200
    or p_mime_type is null or p_size_bytes is null or p_size_bytes not between 1 and 5242880
    or p_content_base64 is null or length(p_content_base64) not between 1 and 7000000 then
    raise exception 'Invalid attachment input' using errcode = '22023';
  end if;

  perform 1 from public.academic_items
    where id = p_item_id and user_id = v_owner and provider = 'personal' and type = 'personal_task'
    for update;
  if not found then
    return null;
  end if;

  select item_id, file_name into v_existing_item, v_existing_name
    from public.personal_task_attachments
    where user_id = v_owner and request_id = p_request_id;
  if found then
    if v_existing_item is distinct from p_item_id or v_existing_name is distinct from trim(p_file_name) then
      raise exception 'Request ID reused with different attachment' using errcode = '22023';
    end if;
    return public.m2_task_json(p_item_id);
  end if;

  select count(*) into v_count
    from public.personal_task_attachments
    where item_id = p_item_id and user_id = v_owner;
  if v_count >= 10 then
    raise exception 'Maximum attachments reached' using errcode = '22023';
  end if;

  insert into public.personal_task_attachments(
    user_id, item_id, provider, request_id, file_name, mime_type, size_bytes, content_base64
  ) values (
    v_owner, p_item_id, 'personal', p_request_id, trim(p_file_name), p_mime_type, p_size_bytes, p_content_base64
  );

  update public.academic_items
    set personal_version = personal_version + 1
    where id = p_item_id and user_id = v_owner;

  return public.m2_task_json(p_item_id);
end;
$$;

create function public.m2_get_personal_task_attachment(p_item_id uuid, p_attachment_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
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

create function public.m2_delete_personal_task_attachment(p_item_id uuid, p_attachment_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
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

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in (
      'm2_task_attachments_meta',
      'm2_add_personal_task_attachment',
      'm2_get_personal_task_attachment',
      'm2_delete_personal_task_attachment'
    ) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    execute format('grant execute on function %s to authenticated', f.signature);
  end loop;
end;
$$;

commit;
