begin;

-- User edit conflicts must not trigger PostgREST serialization retries.
create or replace function public.m2_update_personal_task(p_id uuid, p_expected_version integer, p_title text, p_description text, p_due_date date, p_priority text, p_progress text, p_course_id uuid) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_version integer;
begin
  perform public.m2_validate_task(p_title, p_description, p_due_date, p_priority, p_progress, p_course_id);
  select personal_version into v_version from public.academic_items where id = p_id and user_id = auth.uid()
    and provider = 'personal' and type = 'personal_task' for update;
  if not found then return null; end if;
  if p_expected_version is null or v_version <> p_expected_version then raise exception 'Task changed; reload' using errcode = 'PT409'; end if;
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

create or replace function public.m2_set_personal_progress(p_id uuid, p_expected_version integer, p_progress text) returns jsonb
language plpgsql security invoker set search_path = '' as $$
declare v_version integer; v_progress text;
begin
  if p_progress is null or p_progress not in ('todo', 'done') then raise exception 'Invalid progress' using errcode = '22023'; end if;
  select personal_version into v_version from public.academic_items where id = p_id and user_id = auth.uid()
    and provider = 'personal' and type = 'personal_task' for update;
  if not found then return null; end if;
  select progress into v_progress from public.personal_task_states where item_id = p_id and user_id = auth.uid();
  if v_progress = p_progress then return public.m2_task_json(p_id); end if;
  if p_expected_version is null or v_version <> p_expected_version then raise exception 'Task changed; reload' using errcode = 'PT409'; end if;
  update public.personal_task_states set progress = p_progress,
    completed_at = case when p_progress = 'done' then now() else null end where item_id = p_id and user_id = auth.uid();
  update public.academic_items set personal_version = personal_version + 1 where id = p_id and user_id = auth.uid();
  return public.m2_task_json(p_id);
end;
$$;

create or replace function public.m2_delete_personal_task(p_id uuid, p_expected_version integer) returns boolean
language plpgsql security invoker set search_path = '' as $$
declare v_version integer;
begin
  select personal_version into v_version from public.academic_items where id = p_id and user_id = auth.uid()
    and provider = 'personal' and type = 'personal_task' for update;
  if not found then return false; end if;
  if p_expected_version is null or v_version <> p_expected_version then raise exception 'Task changed; reload' using errcode = 'PT409'; end if;
  delete from public.academic_items where id = p_id and user_id = auth.uid();
  return true;
end;
$$;

commit;
