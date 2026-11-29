-- Native Google Meet creation receipts, professor-controlled summary publication and study-access revocation.
-- Additive: existing lectures, recordings, segments and summaries are preserved. Summaries that students could
-- already read stay visible (they are backfilled as published by the lecture's instructor).
begin;

create schema if not exists kyu_private;

-- One receipt per professor publish request. The lecture id equals the request id, so a retried publish
-- converges on the same lecture row and a confirmed Meet space is never requested twice for one request.
create table kyu_private.lecture_meet_requests (
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  course_id uuid not null references public.courses(id) on delete cascade,
  draft_hash text not null check (draft_hash ~ '^[0-9a-f]{64}$'),
  google_sub text not null check (length(google_sub) between 1 and 255),
  state text not null check (state in ('creating', 'retryable', 'uncertain', 'created', 'published')),
  space_name text check (space_name ~ '^spaces/[A-Za-z0-9_-]{1,128}$'),
  meet_url text check (meet_url ~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, request_id),
  check ((state in ('created', 'published')) = (meet_url is not null and space_name is not null))
);
alter table kyu_private.lecture_meet_requests enable row level security;
revoke all on kyu_private.lecture_meet_requests from public, anon, authenticated, service_role;

create function public.kyu_lecture_meet_request(
  p_action text, p_owner uuid, p_course uuid, p_request uuid, p_hash text, p_sub text,
  p_space text default null, p_url text default null
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare prior kyu_private.lecture_meet_requests%rowtype;
begin
  if p_action is null or p_action not in ('reserve', 'record', 'publish', 'reject', 'uncertain')
    or p_owner is null or p_course is null or p_request is null or coalesce(p_hash, '') !~ '^[0-9a-f]{64}$'
    or coalesce(length(p_sub), 0) not between 1 and 255
    or (p_action = 'record' and (coalesce(p_space, '') !~ '^spaces/[A-Za-z0-9_-]{1,128}$'
      or coalesce(p_url, '') !~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$')) then
    raise exception 'INVALID_MEET_REQUEST' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.lecture_memberships m join public.courses c on c.id = m.course_id
    where m.course_id = p_course and m.user_id = p_owner and m.role = 'instructor' and m.revoked_at is null
      and c.user_id = p_owner and c.provider = 'google_classroom'
  ) then return '{"status":"denied"}'; end if;

  if p_action = 'reserve' then
    insert into kyu_private.lecture_meet_requests(user_id, request_id, course_id, draft_hash, google_sub, state)
      values (p_owner, p_request, p_course, p_hash, p_sub, 'creating')
      on conflict (user_id, request_id) do nothing;
    if found then return '{"status":"reserved"}'; end if;
  end if;

  select * into prior from kyu_private.lecture_meet_requests
    where user_id = p_owner and request_id = p_request for update;
  if not found or prior.course_id <> p_course or prior.draft_hash <> p_hash or prior.google_sub <> p_sub then
    return '{"status":"conflict"}';
  end if;
  if prior.state = 'published' then
    return jsonb_build_object('status', 'published', 'lectureId', prior.request_id, 'meetUrl', prior.meet_url);
  end if;
  if prior.state = 'created' and p_action <> 'publish' then
    return jsonb_build_object('status', 'created', 'meetUrl', prior.meet_url);
  end if;

  if p_action = 'reserve' then
    if prior.state = 'uncertain' then return '{"status":"uncertain"}'; end if;
    if prior.state = 'creating' then
      -- A create call that never reported back may have reached Google. It is not repeated.
      if prior.updated_at < now() - interval '90 seconds' then
        update kyu_private.lecture_meet_requests set state = 'uncertain', updated_at = now()
          where user_id = p_owner and request_id = p_request;
        return '{"status":"uncertain"}';
      end if;
      return '{"status":"pending"}';
    end if;
    update kyu_private.lecture_meet_requests set state = 'creating', updated_at = now()
      where user_id = p_owner and request_id = p_request;
    return '{"status":"reserved"}';
  end if;

  if p_action = 'publish' then
    if prior.state <> 'created' then return '{"status":"conflict"}'; end if;
    update kyu_private.lecture_meet_requests set state = 'published', updated_at = now()
      where user_id = p_owner and request_id = p_request;
    return jsonb_build_object('status', 'published', 'lectureId', prior.request_id, 'meetUrl', prior.meet_url);
  end if;

  if prior.state <> 'creating' then return '{"status":"conflict"}'; end if;
  if p_action = 'record' then
    update kyu_private.lecture_meet_requests set state = 'created', space_name = p_space, meet_url = p_url, updated_at = now()
      where user_id = p_owner and request_id = p_request;
    return jsonb_build_object('status', 'created', 'meetUrl', p_url);
  end if;
  update kyu_private.lecture_meet_requests set state = case when p_action = 'reject' then 'retryable' else 'uncertain' end,
    updated_at = now() where user_id = p_owner and request_id = p_request;
  return jsonb_build_object('status', case when p_action = 'reject' then 'retryable' else 'uncertain' end);
end;
$$;
revoke all on function public.kyu_lecture_meet_request(text, uuid, uuid, uuid, text, text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.kyu_lecture_meet_request(text, uuid, uuid, uuid, text, text, text, text) to service_role;

-- Summaries: generated privately for the instructor, then published to the lecture's members.
alter table public.lecture_summaries
  add column requested_by uuid,
  add column published_at timestamptz,
  add column published_by uuid,
  add column transcript_hash text check (transcript_hash ~ '^[0-9a-f]{64}$'),
  add column coverage text check (coverage in ('full', 'sampled')),
  add constraint lecture_summary_publish_requires_content check (published_at is null or generated_at is not null);

update public.lecture_summaries m set published_at = m.generated_at, published_by = l.instructor_id
  from public.lecture_sessions l where l.id = m.lecture_id and m.generated_at is not null;
delete from public.lecture_summaries where generated_at is null;

create function public.kyu_lecture_instructor(p_lecture uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lecture_sessions l
    join public.lecture_memberships m using (scope_id)
    where l.id = p_lecture and l.instructor_id = (select auth.uid()) and m.user_id = l.instructor_id
      and m.role = 'instructor' and m.revoked_at is null
  );
$$;
revoke all on function public.kyu_lecture_instructor(uuid) from public, anon;
grant execute on function public.kyu_lecture_instructor(uuid) to authenticated;

drop policy lecture_summary_read on public.lecture_summaries;
create policy lecture_summary_read on public.lecture_summaries for select to authenticated
  using (generated_at is not null and public.kyu_lecture_member(lecture_id)
    and (published_at is not null or public.kyu_lecture_instructor(lecture_id)));
grant select (published_at, coverage) on public.lecture_summaries to authenticated;

-- Only the lecture's managing instructor may reserve a summary. This also closes the earlier application path,
-- which reserved summaries for any lecture member and never set requested_by.
create function public.kyu_lecture_summary_guard() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.requested_by is null or not exists (
    select 1 from public.lecture_sessions l join public.lecture_memberships m using (scope_id)
    where l.id = new.lecture_id and l.instructor_id = new.requested_by and m.user_id = new.requested_by
      and m.role = 'instructor' and m.revoked_at is null
  ) then raise exception 'Summary unavailable' using errcode = 'L0404'; end if;
  if new.published_at is not null then raise exception 'Summary must be generated first' using errcode = 'L0409'; end if;
  return new;
end;
$$;
revoke all on function public.kyu_lecture_summary_guard() from public, anon, authenticated;
create trigger lecture_summary_guard before insert on public.lecture_summaries
  for each row execute function public.kyu_lecture_summary_guard();

drop trigger lecture_notify_summary on public.lecture_summaries;
create trigger lecture_notify_summary after update of generated_at, published_at on public.lecture_summaries
  for each row when (new.generated_at is not null) execute function public.kyu_lecture_notify();

-- Same as 20261124100000 plus 'unshare', which revokes transcript study access.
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
