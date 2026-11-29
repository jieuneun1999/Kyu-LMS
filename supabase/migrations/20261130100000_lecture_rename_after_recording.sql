-- A recorded lecture keeps its schedule and Meet link, because its transcript and history depend on them,
-- but its instructor can still correct the title. Same as 20261129160000 plus 'rename'. Additive.
begin;

create or replace function public.kyu_lecture_manage(
  p_actor uuid, p_course uuid, p_id uuid, p_action text,
  p_title text default null, p_starts_at timestamptz default null, p_ends_at timestamptz default null,
  p_meet_url text default null, p_source text default null, p_session_seconds integer default null,
  p_publisher uuid default null, p_incomplete boolean default false
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare scope uuid; lecture public.lecture_sessions%rowtype; captured boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 19));
  select m.scope_id into scope from public.lecture_memberships m
    where m.course_id = p_course and m.user_id = p_actor and m.role = 'instructor'
      and m.revoked_at is null for share;
  if not found then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  if p_action = 'publish' then
    insert into public.lecture_sessions(id, scope_id, instructor_id, title, starts_at, ends_at, meet_url)
      values (p_id, scope, p_actor, p_title, p_starts_at, p_ends_at, p_meet_url);
    return p_id;
  end if;
  select * into lecture from public.lecture_sessions
    where id = p_id and scope_id = scope and instructor_id = p_actor for update;
  if not found then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  if lecture.status <> 'published' then raise exception 'Lecture cancelled' using errcode = 'L0409'; end if;
  captured := lecture.capture_started_at is not null
    or exists (select 1 from public.lecture_recordings where lecture_id = p_id);
  if p_action = 'edit' and not captured then
    update public.lecture_sessions set title = p_title, starts_at = p_starts_at, ends_at = p_ends_at,
      meet_url = p_meet_url, updated_at = now() where id = p_id;
  elsif p_action = 'rename' then
    update public.lecture_sessions set title = p_title, updated_at = now() where id = p_id;
  elsif p_action = 'cancel' and not captured then
    update public.lecture_sessions set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = p_id;
  elsif p_action = 'share' and exists (select 1 from public.lecture_recordings
      where lecture_id = p_id and status in ('completed', 'incomplete')) then
    update public.lecture_sessions set ai_shared = true, updated_at = now() where id = p_id;
  elsif p_action = 'unshare' then
    update public.lecture_sessions set ai_shared = false, updated_at = now() where id = p_id;
  else
    raise exception 'Lecture action unavailable' using errcode = 'L0409';
  end if;
  return p_id;
end;
$$;

commit;
