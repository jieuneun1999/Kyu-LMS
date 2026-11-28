create table kyu_private.classroom_teacher_post_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  course_id uuid not null references public.courses(id) on delete cascade,
  draft_hash text not null check (draft_hash ~ '^[0-9a-f]{64}$'),
  state text not null check (state in ('posting', 'retryable', 'posted')),
  work_id text,
  primary key (user_id, request_id),
  check ((state = 'posted') = (work_id is not null)),
  check (work_id is null or (length(work_id) <= 256 and work_id ~ '^[A-Za-z0-9_-]+$'))
);

alter table kyu_private.classroom_teacher_post_requests enable row level security;
revoke all on kyu_private.classroom_teacher_post_requests from public, anon, authenticated, service_role;

create function public.kyu_classroom_teacher_post_request(
  p_action text, p_owner uuid, p_course uuid, p_request uuid, p_hash text, p_work_id text default null
) returns jsonb
language plpgsql security definer set search_path to ''
as $$
declare
  prior kyu_private.classroom_teacher_post_requests%rowtype;
begin
  if p_action is null or p_action not in ('reserve', 'record', 'reject')
    or p_owner is null or p_course is null or p_request is null
    or coalesce(p_hash, '') !~ '^[0-9a-f]{64}$'
    or (p_action = 'record' and (coalesce(length(p_work_id), 0) > 256 or coalesce(p_work_id, '') !~ '^[A-Za-z0-9_-]+$')) then
    raise exception 'INVALID_TEACHER_POST_REQUEST' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.courses c join public.connected_accounts a on a.id = c.connected_account_id
    where c.id = p_course and c.user_id = p_owner and a.user_id = p_owner
      and c.provider = 'google_classroom' and a.provider = c.provider
      and c.classroom_role = 'teacher' and not c.stale and a.connection_status in ('connected','read_only')
  ) then return '{"status":"denied"}'; end if;

  if p_action = 'reserve' then
    insert into kyu_private.classroom_teacher_post_requests(user_id,request_id,course_id,draft_hash,state)
      values (p_owner,p_request,p_course,p_hash,'posting')
      on conflict (user_id,request_id) do nothing;
    if found then return '{"status":"reserved"}'; end if;
  end if;

  select * into prior from kyu_private.classroom_teacher_post_requests
    where user_id = p_owner and request_id = p_request for update;
  if not found or prior.course_id <> p_course or prior.draft_hash <> p_hash then
    return '{"status":"conflict"}';
  end if;

  if prior.state = 'posted' then return jsonb_build_object('status','posted','workId',prior.work_id); end if;
  if p_action = 'reserve' then
    if prior.state = 'posting' then return '{"status":"pending"}'; end if;
    update kyu_private.classroom_teacher_post_requests set state = 'posting'
      where user_id = p_owner and request_id = p_request;
    return '{"status":"reserved"}';
  end if;
  if prior.state <> 'posting' then return '{"status":"conflict"}'; end if;

  if p_action = 'record' then
    update kyu_private.classroom_teacher_post_requests set state = 'posted', work_id = p_work_id
      where user_id = p_owner and request_id = p_request;
    return jsonb_build_object('status','posted','workId',p_work_id);
  end if;

  update kyu_private.classroom_teacher_post_requests set state = 'retryable'
    where user_id = p_owner and request_id = p_request;
  return '{"status":"retryable"}';
end;
$$;

revoke all on function public.kyu_classroom_teacher_post_request(text,uuid,uuid,uuid,text,text)
  from public,anon,authenticated,service_role;
grant execute on function public.kyu_classroom_teacher_post_request(text,uuid,uuid,uuid,text,text)
  to service_role;
