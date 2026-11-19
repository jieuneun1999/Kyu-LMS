begin;

create table public.lecture_scopes (
  id uuid primary key default gen_random_uuid(),
  label text not null check (length(trim(label)) between 1 and 200)
);

create table public.lecture_memberships (
  scope_id uuid not null references public.lecture_scopes(id),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  course_id uuid not null,
  role text not null check (role in ('instructor', 'student')),
  granted_at timestamptz not null default now(),
  granted_by uuid not null references public.profiles(user_id),
  revoked_at timestamptz,
  primary key (scope_id, user_id),
  unique (course_id, user_id),
  foreign key (course_id, user_id) references public.courses(id, user_id) on delete cascade
);

create table public.lecture_sessions (
  id uuid primary key default gen_random_uuid(),
  scope_id uuid not null references public.lecture_scopes(id),
  instructor_id uuid not null references public.profiles(user_id),
  title text not null check (length(trim(title)) between 1 and 160),
  starts_at timestamptz not null,
  ends_at timestamptz check (ends_at > starts_at),
  meet_url text not null check (meet_url ~ '^https://meet[.]google[.]com/[a-z]{3}-[a-z]{4}-[a-z]{3}$'),
  status text not null default 'published' check (status in ('published', 'cancelled')),
  ai_shared boolean not null default false,
  incomplete boolean not null default false,
  cancelled_at timestamptz,
  capture_started_at timestamptz,
  capture_deadline timestamptz,
  capture_ended_at timestamptz,
  publisher_token uuid,
  capture_source text check (capture_source in ('microphone', 'upload')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index lecture_sessions_scope_start on public.lecture_sessions(scope_id, starts_at);

create table public.lecture_segments (
  lecture_id uuid not null references public.lecture_sessions(id) on delete cascade,
  sequence integer not null check (sequence > 0),
  offset_ms integer not null check (offset_ms >= 0),
  duration_ms integer not null check (duration_ms between 1 and 30000),
  content text not null check (length(trim(content)) between 1 and 8000),
  model text not null,
  source text not null check (source in ('microphone', 'upload')),
  created_at timestamptz not null default now(),
  primary key (lecture_id, sequence)
);

create table public.lecture_notes (
  lecture_id uuid not null references public.lecture_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(user_id) on delete cascade,
  body text not null check (length(body) <= 40000),
  updated_at timestamptz not null default now(),
  primary key (lecture_id, user_id)
);

create table public.lecture_bookmarks (
  lecture_id uuid not null references public.lecture_sessions(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(user_id) on delete cascade,
  id uuid not null,
  segment_sequence integer,
  note_text text,
  created_at timestamptz not null default now(),
  check ((segment_sequence is not null and note_text is null)
      or (segment_sequence is null and length(trim(note_text)) between 1 and 1000 and note_text is not null)),
  foreign key (lecture_id, segment_sequence) references public.lecture_segments(lecture_id, sequence),
  primary key (lecture_id, user_id, id)
);

create table public.lecture_summaries (
  lecture_id uuid primary key references public.lecture_sessions(id) on delete cascade,
  requested_at timestamptz not null default now(),
  claim_id uuid not null,
  generated_at timestamptz,
  content text check (length(content) between 1 and 8000),
  citations integer[],
  model text
);

create table public.lecture_transcription_usage (
  lecture_id uuid not null references public.lecture_sessions(id) on delete cascade,
  sequence integer not null check (sequence between 1 and 360),
  clip_id uuid not null,
  duration_ms integer not null check (duration_ms between 1 and 30000),
  offset_ms integer not null check (offset_ms >= 0),
  model text not null,
  status text not null default 'pending' check (status in ('pending', 'saved', 'failed')),
  provider_seconds numeric check (provider_seconds >= 0),
  provider_cost_usd numeric check (provider_cost_usd >= 0),
  generation_id text check (length(generation_id) <= 160),
  reserved_at timestamptz not null default now(),
  primary key (lecture_id, sequence),
  unique (lecture_id, clip_id)
);

alter table public.lecture_scopes enable row level security;
alter table public.lecture_memberships enable row level security;
alter table public.lecture_sessions enable row level security;
alter table public.lecture_segments enable row level security;
alter table public.lecture_notes enable row level security;
alter table public.lecture_bookmarks enable row level security;
alter table public.lecture_summaries enable row level security;
alter table public.lecture_transcription_usage enable row level security;

revoke all on public.lecture_scopes, public.lecture_memberships, public.lecture_sessions,
  public.lecture_segments, public.lecture_notes, public.lecture_bookmarks, public.lecture_summaries,
  public.lecture_transcription_usage from public, anon, authenticated;
grant select (scope_id, user_id, course_id, role, revoked_at) on public.lecture_memberships to authenticated;
grant select (id, scope_id, instructor_id, title, starts_at, ends_at, meet_url, status, ai_shared, incomplete, cancelled_at,
  capture_started_at, capture_deadline, capture_ended_at, capture_source, created_at, updated_at)
  on public.lecture_sessions to authenticated;
grant select on public.lecture_segments, public.lecture_notes, public.lecture_bookmarks to authenticated;
grant select (lecture_id, generated_at, content, citations, model) on public.lecture_summaries to authenticated;
grant insert, update on public.lecture_notes to authenticated;
grant insert, delete on public.lecture_bookmarks to authenticated;
grant all on public.lecture_scopes, public.lecture_memberships, public.lecture_sessions,
  public.lecture_segments, public.lecture_notes, public.lecture_bookmarks, public.lecture_summaries,
  public.lecture_transcription_usage to service_role;

create function public.kyu_lecture_member(p_lecture uuid) returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.lecture_sessions l
    join public.lecture_memberships m using (scope_id)
    where l.id = p_lecture and m.user_id = (select auth.uid()) and m.revoked_at is null
      and (l.status = 'published' or (m.role = 'instructor' and l.instructor_id = m.user_id))
  );
$$;
revoke all on function public.kyu_lecture_member(uuid) from public, anon;
grant execute on function public.kyu_lecture_member(uuid) to authenticated;

create policy lecture_members_own on public.lecture_memberships for select to authenticated
  using (user_id = (select auth.uid()) and revoked_at is null);
create policy lecture_read on public.lecture_sessions for select to authenticated
  using (public.kyu_lecture_member(id));
create policy lecture_transcript_read on public.lecture_segments for select to authenticated
  using (public.kyu_lecture_member(lecture_id));
create policy lecture_summary_read on public.lecture_summaries for select to authenticated
  using (generated_at is not null and public.kyu_lecture_member(lecture_id));
create policy lecture_notes_own on public.lecture_notes to authenticated
  using (user_id = (select auth.uid()) and public.kyu_lecture_member(lecture_id))
  with check (user_id = (select auth.uid()) and public.kyu_lecture_member(lecture_id));
create policy lecture_bookmarks_own on public.lecture_bookmarks to authenticated
  using (user_id = (select auth.uid()) and public.kyu_lecture_member(lecture_id))
  with check (user_id = (select auth.uid()) and public.kyu_lecture_member(lecture_id));

create function public.kyu_lecture_topic_allowed() returns boolean
language sql stable security definer set search_path = ''
as $$
  select case when realtime.topic() ~ '^kyu-lecture:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then public.kyu_lecture_member(substr(realtime.topic(), 13)::uuid) else false end;
$$;
revoke all on function public.kyu_lecture_topic_allowed() from public, anon;
grant execute on function public.kyu_lecture_topic_allowed() to authenticated;
create policy lecture_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and public.kyu_lecture_topic_allowed());
create policy lecture_restrict_receive on realtime.messages as restrictive for select to authenticated
  using (coalesce(realtime.topic(), '') not like 'kyu-lecture:%' or
         (extension = 'broadcast' and public.kyu_lecture_topic_allowed()));
create policy lecture_no_client_publish on realtime.messages as restrictive for insert to authenticated
  with check (coalesce(realtime.topic(), '') not like 'kyu-lecture:%');

create function public.kyu_lecture_notify() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare lecture uuid;
begin
  if tg_table_name = 'lecture_sessions' then lecture := new.id;
  else lecture := new.lecture_id; end if;
  perform realtime.send('{}'::jsonb, 'changed', 'kyu-lecture:' || lecture, true);
  return new;
end;
$$;
revoke all on function public.kyu_lecture_notify() from public, anon, authenticated;
create trigger lecture_notify_segment after insert on public.lecture_segments
  for each row execute function public.kyu_lecture_notify();
create trigger lecture_notify_state after update of capture_started_at, capture_ended_at, status, ai_shared on public.lecture_sessions
  for each row execute function public.kyu_lecture_notify();
create trigger lecture_notify_summary after update of generated_at on public.lecture_summaries
  for each row when (new.generated_at is not null) execute function public.kyu_lecture_notify();

create function public.kyu_lecture_manage(
  p_actor uuid, p_course uuid, p_id uuid, p_action text,
  p_title text default null, p_starts_at timestamptz default null, p_ends_at timestamptz default null,
  p_meet_url text default null, p_source text default null, p_session_seconds integer default null,
  p_publisher uuid default null, p_incomplete boolean default false
) returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare scope uuid; lecture public.lecture_sessions%rowtype;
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
  if p_action = 'edit' and lecture.capture_started_at is null then
    update public.lecture_sessions set title = p_title, starts_at = p_starts_at, ends_at = p_ends_at,
      meet_url = p_meet_url, updated_at = now() where id = p_id;
  elsif p_action = 'cancel' and lecture.capture_started_at is null then
    update public.lecture_sessions set status = 'cancelled', cancelled_at = now(), updated_at = now() where id = p_id;
  elsif p_action = 'start' and p_publisher = lecture.publisher_token
      and p_source = lecture.capture_source and lecture.capture_ended_at is null
      and lecture.capture_deadline > clock_timestamp() then
    return p_id;
  elsif p_action = 'start' and lecture.capture_started_at is null and p_publisher is not null
      and p_session_seconds between 20 and 3600 and p_source in ('microphone', 'upload') then
    perform pg_advisory_xact_lock(9817, 3);
    if exists (select 1 from public.lecture_sessions where status = 'published'
      and capture_ended_at is null and capture_deadline > now()) then
      raise exception 'An active recording already exists' using errcode = 'L0409';
    end if;
    update public.lecture_sessions set capture_started_at = now(),
      capture_deadline = now() + make_interval(secs => p_session_seconds),
      capture_source = p_source, publisher_token = p_publisher, updated_at = now() where id = p_id;
  elsif p_action = 'share' and lecture.capture_ended_at is not null then
    update public.lecture_sessions set ai_shared = true, updated_at = now() where id = p_id;
  elsif p_action = 'end' and lecture.capture_started_at is not null and (p_publisher is null or p_publisher = lecture.publisher_token) then
    update public.lecture_sessions set capture_ended_at = now(), updated_at = now(),
      incomplete = incomplete or p_incomplete or clock_timestamp() >= lecture.capture_deadline or exists (
        select 1 from public.lecture_transcription_usage where lecture_id = p_id and status in ('pending', 'failed')
      ) where id = p_id and capture_ended_at is null;
    update public.lecture_transcription_usage set status = 'failed'
      where lecture_id = p_id and status = 'pending';
  else
    raise exception 'Lecture action unavailable' using errcode = 'L0409';
  end if;
  return p_id;
end;
$$;
revoke all on function public.kyu_lecture_manage(uuid, uuid, uuid, text, text, timestamptz, timestamptz, text, text, integer, uuid, boolean)
  from public, anon, authenticated;
grant execute on function public.kyu_lecture_manage(uuid, uuid, uuid, text, text, timestamptz, timestamptz, text, text, integer, uuid, boolean) to service_role;

create function public.kyu_lecture_clip(
  p_actor uuid, p_lecture uuid, p_publisher uuid, p_clip uuid, p_sequence integer,
  p_duration_ms integer, p_model text, p_budget_ms integer, p_budget_usd numeric,
  p_outcome text default null, p_text text default null, p_seconds numeric default null,
  p_cost numeric default null, p_generation text default null
) returns text
language plpgsql security invoker set search_path = ''
as $$
declare lecture public.lecture_sessions%rowtype;
declare clip public.lecture_transcription_usage%rowtype;
declare last_sequence integer; total_ms integer; allocated_cost numeric; now_at timestamptz;
declare eligible boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 19));
  select l.* into lecture from public.lecture_sessions l where l.id = p_lecture
    and l.instructor_id = p_actor and l.publisher_token = p_publisher for update;
  if not found then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  perform 1 from public.lecture_memberships m where m.scope_id = lecture.scope_id
    and m.user_id = p_actor and m.role = 'instructor' and m.revoked_at is null for share;
  eligible := found and lecture.status = 'published';
  now_at := clock_timestamp();
  select * into clip from public.lecture_transcription_usage
    where lecture_id = p_lecture and clip_id = p_clip;
  if p_outcome is not null then
    if not found or clip.status = 'saved' then return coalesce(clip.status, 'closed'); end if;
    if p_outcome = 'saved' and eligible and clip.status = 'pending'
        and lecture.capture_ended_at is null and now_at < lecture.capture_deadline then
      insert into public.lecture_segments(lecture_id, sequence, offset_ms, duration_ms, content, model, source)
        values (p_lecture, clip.sequence, clip.offset_ms, clip.duration_ms, p_text, clip.model, lecture.capture_source);
    else p_outcome := 'failed'; end if;
    update public.lecture_transcription_usage set
      status = p_outcome,
      provider_seconds = coalesce(p_seconds, provider_seconds),
      provider_cost_usd = coalesce(p_cost, provider_cost_usd),
      generation_id = coalesce(p_generation, generation_id)
      where lecture_id = p_lecture and clip_id = p_clip;
    return p_outcome;
  end if;
  if not eligible then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  if found then
    if clip.sequence <> p_sequence then raise exception 'Clip conflict' using errcode = 'L0409'; end if;
    return clip.status;
  end if;
  if lecture.capture_ended_at is not null or now_at >= lecture.capture_deadline then return 'closed'; end if;
  if exists (select 1 from public.lecture_transcription_usage where lecture_id = p_lecture and status = 'pending') then return 'busy'; end if;
  select coalesce(max(sequence), 0), coalesce(sum(duration_ms), 0),
    coalesce(sum(greatest(coalesce(provider_cost_usd, 0), duration_ms * 0.00000002)), 0)
    into last_sequence, total_ms, allocated_cost
    from public.lecture_transcription_usage where lecture_id = p_lecture;
  if p_sequence <> last_sequence + 1 or p_sequence > 360 then raise exception 'Clip sequence conflict' using errcode = 'L0409'; end if;
  if total_ms + p_duration_ms > p_budget_ms or allocated_cost + p_duration_ms * 0.00000002 > p_budget_usd then return 'budget'; end if;
  insert into public.lecture_transcription_usage(lecture_id, sequence, clip_id, duration_ms, offset_ms, model)
    values (p_lecture, p_sequence, p_clip, p_duration_ms, total_ms, p_model);
  return 'reserved';
end;
$$;
revoke all on function public.kyu_lecture_clip(uuid, uuid, uuid, uuid, integer, integer, text, integer, numeric, text, text, numeric, numeric, text)
  from public, anon, authenticated;
grant execute on function public.kyu_lecture_clip(uuid, uuid, uuid, uuid, integer, integer, text, integer, numeric, text, text, numeric, numeric, text) to service_role;

commit;
