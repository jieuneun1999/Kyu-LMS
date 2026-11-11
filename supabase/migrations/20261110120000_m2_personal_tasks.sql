begin;

-- The immutable M1 migration remains the source of the original constraint.
insert into public.personal_task_states(user_id, item_id)
  select user_id, id from public.academic_items where provider = 'personal' and type = 'personal_task'
  on conflict (user_id, item_id) do nothing;
update public.personal_task_states set progress = 'todo' where progress = 'in_progress';
alter table public.personal_task_states drop constraint personal_task_states_progress_check;
alter table public.personal_task_states add constraint personal_task_states_progress_check check (progress in ('todo', 'done'));
alter table public.personal_task_states drop constraint personal_task_states_check;
alter table public.personal_task_states add constraint personal_task_completion_check
  check ((progress = 'done' and completed_at is not null) or (progress = 'todo' and completed_at is null));

alter table public.academic_items
  add column personal_version integer not null default 1 check (personal_version >= 1),
  add column personal_request_id uuid,
  add column personal_request_hash text,
  add constraint personal_request_owner_unique unique (user_id, personal_request_id),
  add constraint personal_request_shape check (
    (personal_request_id is null and personal_request_hash is null)
    or (provider = 'personal' and type = 'personal_task' and personal_request_id is not null and personal_request_hash is not null)
  );

create table public.personal_task_courses (
  user_id uuid not null,
  item_id uuid not null,
  course_id uuid not null,
  provider text not null default 'personal' check (provider = 'personal'),
  primary key (user_id, item_id),
  foreign key (item_id, user_id, provider) references public.academic_items(id, user_id, provider) on delete cascade,
  foreign key (course_id, user_id) references public.courses(id, user_id) on delete cascade
);
alter table public.personal_task_courses enable row level security;
revoke all on public.personal_task_courses from public, anon, authenticated;
grant select, insert, update, delete on public.personal_task_courses to authenticated;
create policy own_task_course on public.personal_task_courses to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create index personal_task_courses_course_idx on public.personal_task_courses(course_id, user_id);

create function public.m2_task_json(p_id uuid) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id', a.id, 'title', a.title, 'description', a.description, 'due_at', a.due_at,
    'created_at', a.created_at, 'updated_at', a.updated_at, 'version', a.personal_version,
    'progress', s.progress, 'priority', s.priority, 'completed_at', s.completed_at,
    'course_id', c.id, 'course_name', c.name, 'course_code', c.code
  ) from public.academic_items a
  join public.personal_task_states s on s.item_id = a.id and s.user_id = a.user_id
  left join public.personal_task_courses tc on tc.item_id = a.id and tc.user_id = a.user_id
  left join public.courses c on c.id = tc.course_id and c.user_id = tc.user_id
  where a.id = p_id and a.user_id = (select auth.uid()) and a.provider = 'personal' and a.type = 'personal_task';
$$;
create function public.m2_list_personal_tasks() returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(public.m2_task_json(a.id) order by a.created_at desc, a.id), '[]'::jsonb)
  from public.academic_items a where a.user_id = (select auth.uid()) and a.provider = 'personal' and a.type = 'personal_task';
$$;
create function public.m2_validate_task(p_title text, p_description text, p_due_date date, p_priority text, p_progress text, p_course_id uuid) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_title is null or length(trim(p_title)) not between 1 and 300 or p_description is null or length(p_description) > 10000
    or p_priority is null or p_priority not in ('low', 'normal', 'high')
    or p_progress is null or p_progress not in ('todo', 'done')
    or (p_due_date is not null and (not isfinite(p_due_date) or p_due_date < date '1900-01-01' or p_due_date > date '9999-12-31')) then
    raise exception 'Invalid task input' using errcode = '22023';
  end if;
  if p_course_id is not null and not exists(select 1 from public.courses where id = p_course_id and user_id = auth.uid()) then
    raise exception 'Course unavailable' using errcode = '22023';
  end if;
end;
$$;
create function public.m2_create_personal_task(p_request_id uuid, p_title text, p_description text, p_due_date date, p_priority text, p_progress text, p_course_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid; v_hash text; v_saved_hash text;
begin
  perform public.m2_validate_task(p_title, p_description, p_due_date, p_priority, p_progress, p_course_id);
  if p_request_id is null then raise exception 'Request ID required' using errcode = '22023'; end if;
  v_hash := md5(jsonb_build_array(trim(p_title), p_description, p_due_date, p_priority, p_progress, p_course_id)::text);
  insert into public.academic_items(user_id, provider, type, title, description, due_at, personal_request_id, personal_request_hash)
    values (auth.uid(), 'personal', 'personal_task', trim(p_title), p_description,
      (p_due_date + time '23:59:59') at time zone 'Asia/Manila', p_request_id, v_hash)
    on conflict (user_id, personal_request_id) do nothing returning id into v_id;
  if v_id is null then
    select id, personal_request_hash into v_id, v_saved_hash from public.academic_items
      where user_id = auth.uid() and personal_request_id = p_request_id and provider = 'personal' and type = 'personal_task';
    if v_id is null or v_saved_hash is distinct from v_hash then raise exception 'Request ID reused with different task' using errcode = '22023'; end if;
    return public.m2_task_json(v_id);
  end if;
  insert into public.personal_task_states(user_id, item_id, progress, priority, completed_at)
    values (auth.uid(), v_id, p_progress, p_priority, case when p_progress = 'done' then now() else null end);
  if p_course_id is not null then
    insert into public.personal_task_courses(user_id, item_id, course_id) values (auth.uid(), v_id, p_course_id);
  end if;
  return public.m2_task_json(v_id);
end;
$$;
create function public.m2_update_personal_task(p_id uuid, p_expected_version integer, p_title text, p_description text, p_due_date date, p_priority text, p_progress text, p_course_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_version integer;
begin
  perform public.m2_validate_task(p_title, p_description, p_due_date, p_priority, p_progress, p_course_id);
  select personal_version into v_version from public.academic_items where id = p_id and user_id = auth.uid()
    and provider = 'personal' and type = 'personal_task' for update;
  if not found then return null; end if;
  if p_expected_version is null or v_version <> p_expected_version then raise exception 'Task changed; reload' using errcode = '40001'; end if;
  update public.academic_items set title = trim(p_title), description = p_description,
    due_at = (p_due_date + time '23:59:59') at time zone 'Asia/Manila', personal_version = personal_version + 1 where id = p_id and user_id = auth.uid();
  insert into public.personal_task_states(user_id, item_id, progress, priority, completed_at)
    values (auth.uid(), p_id, p_progress, p_priority, case when p_progress = 'done' then now() else null end)
    on conflict (user_id, item_id) do update set progress = excluded.progress, priority = excluded.priority,
      completed_at = case when excluded.progress = 'done' then coalesce(personal_task_states.completed_at, excluded.completed_at) else null end;
  delete from public.personal_task_courses where item_id = p_id and user_id = auth.uid();
  if p_course_id is not null then insert into public.personal_task_courses(user_id, item_id, course_id) values (auth.uid(), p_id, p_course_id); end if;
  return public.m2_task_json(p_id);
end;
$$;
create function public.m2_set_personal_progress(p_id uuid, p_expected_version integer, p_progress text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_version integer; v_progress text;
begin
  if p_progress is null or p_progress not in ('todo', 'done') then raise exception 'Invalid progress' using errcode = '22023'; end if;
  select personal_version into v_version from public.academic_items where id = p_id and user_id = auth.uid()
    and provider = 'personal' and type = 'personal_task' for update;
  if not found then return null; end if;
  select progress into v_progress from public.personal_task_states where item_id = p_id and user_id = auth.uid();
  if v_progress = p_progress then return public.m2_task_json(p_id); end if;
  if p_expected_version is null or v_version <> p_expected_version then raise exception 'Task changed; reload' using errcode = '40001'; end if;
  update public.personal_task_states set progress = p_progress,
    completed_at = case when p_progress = 'done' then now() else null end where item_id = p_id and user_id = auth.uid();
  update public.academic_items set personal_version = personal_version + 1 where id = p_id and user_id = auth.uid();
  return public.m2_task_json(p_id);
end;
$$;
create function public.m2_delete_personal_task(p_id uuid, p_expected_version integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare v_version integer;
begin
  select personal_version into v_version from public.academic_items where id = p_id and user_id = auth.uid()
    and provider = 'personal' and type = 'personal_task' for update;
  if not found then return false; end if;
  if p_expected_version is null or v_version <> p_expected_version then raise exception 'Task changed; reload' using errcode = '40001'; end if;
  delete from public.academic_items where id = p_id and user_id = auth.uid();
  return true;
end;
$$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname in ('m2_task_json', 'm2_list_personal_tasks', 'm2_validate_task', 'm2_create_personal_task', 'm2_update_personal_task', 'm2_set_personal_progress', 'm2_delete_personal_task') loop
    execute format('revoke all on function %s from public, anon, authenticated', f.signature);
    execute format('grant execute on function %s to authenticated', f.signature);
  end loop;
end;
$$;
commit;
