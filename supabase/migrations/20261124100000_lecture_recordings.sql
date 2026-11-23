begin;

-- One published lecture keeps its Meet link and owns many dated recordings.
-- Segment sequences stay unique per lecture, so bookmarks and citations keep one meaning across recordings.
create table public.lecture_recordings (
  id uuid primary key default gen_random_uuid(),
  lecture_id uuid not null references public.lecture_sessions(id) on delete cascade,
  status text not null check (status in ('recording', 'processing', 'completed', 'incomplete', 'failed')),
  capture_source text not null check (capture_source in ('microphone', 'upload')),
  created_at timestamptz not null default now(),
  started_at timestamptz not null default now(),
  attempt_started_at timestamptz not null default now(),
  capture_deadline timestamptz not null,
  ended_at timestamptz,
  publisher_token uuid,
  attempts integer not null default 1 check (attempts between 1 and 100),
  audio_lost boolean not null default false,
  failed_clips integer not null default 0 check (failed_clips >= 0),
  legacy boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (id, lecture_id),
  check ((status = 'recording') = (ended_at is null))
);
create index lecture_recordings_lecture_created on public.lecture_recordings(lecture_id, created_at desc);
create unique index lecture_recordings_one_open on public.lecture_recordings(lecture_id)
  where status in ('recording', 'processing');
create unique index lecture_recordings_publisher on public.lecture_recordings(publisher_token)
  where publisher_token is not null;

alter table public.lecture_segments add column recording_id uuid;
alter table public.lecture_transcription_usage add column recording_id uuid;
alter table public.lecture_summaries add column recording_id uuid;
alter table public.lecture_transcription_usage drop constraint lecture_transcription_usage_status_check,
  add constraint lecture_transcription_usage_status_check check (status in ('pending', 'saved', 'empty', 'failed'));

-- Legacy capture history: one recording per lecture that ever captured audio. Nothing is deleted.
update public.lecture_transcription_usage set status = 'failed' where status = 'pending';
insert into public.lecture_recordings(lecture_id, status, capture_source, created_at, started_at, attempt_started_at,
  capture_deadline, ended_at, audio_lost, failed_clips, legacy, updated_at)
select l.id,
  case when saved.total = 0 then 'failed'
       when l.incomplete or failed.total > 0 or l.capture_ended_at is null then 'incomplete'
       else 'completed' end,
  coalesce(l.capture_source, saved.source, 'microphone'),
  coalesce(l.capture_started_at, saved.first_at, l.created_at),
  coalesce(l.capture_started_at, saved.first_at, l.created_at),
  coalesce(l.capture_started_at, saved.first_at, l.created_at),
  coalesce(l.capture_deadline, l.capture_ended_at, saved.last_at, l.updated_at),
  greatest(coalesce(l.capture_ended_at, least(l.capture_deadline, now()), saved.last_at, l.updated_at),
           coalesce(l.capture_started_at, saved.first_at, l.created_at)),
  l.incomplete or failed.total > 0 or l.capture_ended_at is null,
  failed.total,
  true,
  now()
from public.lecture_sessions l
cross join lateral (
  select count(*) as total, min(s.created_at) as first_at, max(s.created_at) as last_at, min(s.source) as source
  from public.lecture_segments s where s.lecture_id = l.id
) saved
cross join lateral (
  select count(*) as total from public.lecture_transcription_usage u where u.lecture_id = l.id and u.status = 'failed'
) failed
where l.capture_started_at is not null or saved.total > 0
   or exists (select 1 from public.lecture_transcription_usage u where u.lecture_id = l.id);

update public.lecture_segments s set recording_id = r.id from public.lecture_recordings r where r.lecture_id = s.lecture_id;
update public.lecture_transcription_usage u set recording_id = r.id from public.lecture_recordings r where r.lecture_id = u.lecture_id;
update public.lecture_summaries m set recording_id = r.id from public.lecture_recordings r where r.lecture_id = m.lecture_id;
-- An unfinished summary claim is a transient lock, not saved content.
delete from public.lecture_summaries where recording_id is null and generated_at is null;

alter table public.lecture_segments alter column recording_id set not null,
  add constraint lecture_segments_recording_fk foreign key (recording_id, lecture_id)
    references public.lecture_recordings(id, lecture_id) on delete cascade;
alter table public.lecture_transcription_usage alter column recording_id set not null,
  add constraint lecture_usage_recording_fk foreign key (recording_id, lecture_id)
    references public.lecture_recordings(id, lecture_id) on delete cascade;
alter table public.lecture_summaries alter column recording_id set not null,
  drop constraint lecture_summaries_pkey,
  add primary key (recording_id),
  add constraint lecture_summaries_recording_fk foreign key (recording_id, lecture_id)
    references public.lecture_recordings(id, lecture_id) on delete cascade;
create index lecture_segments_recording_sequence on public.lecture_segments(recording_id, sequence);
create index lecture_usage_recording on public.lecture_transcription_usage(recording_id, status);

alter table public.lecture_recordings enable row level security;
revoke all on public.lecture_recordings from public, anon, authenticated;
grant select (id, lecture_id, status, capture_source, created_at, started_at, attempt_started_at, capture_deadline,
  ended_at, attempts, audio_lost, failed_clips, legacy, updated_at) on public.lecture_recordings to authenticated;
grant select (recording_id) on public.lecture_summaries to authenticated;
grant all on public.lecture_recordings to service_role;
create policy lecture_recording_read on public.lecture_recordings for select to authenticated
  using (public.kyu_lecture_member(lecture_id));

create trigger lecture_notify_recording after insert or update of status, ended_at, capture_deadline, attempts, audio_lost
  on public.lecture_recordings for each row execute function public.kyu_lecture_notify();

-- Closes a recording once no clip is in flight. Status is derived from clip outcomes, never asserted by a client.
create function public.kyu_lecture_recording_finalize(p_recording uuid) returns text
language plpgsql security invoker set search_path = ''
as $$
declare rec public.lecture_recordings%rowtype; pending integer; failed integer; saved integer;
begin
  select * into rec from public.lecture_recordings where id = p_recording for update;
  if not found or rec.status <> 'processing' then return rec.status; end if;
  select count(*) filter (where status = 'pending'), count(*) filter (where status = 'failed'),
         count(*) filter (where status = 'saved')
    into pending, failed, saved from public.lecture_transcription_usage where recording_id = p_recording;
  if pending > 0 then return 'processing'; end if;
  update public.lecture_recordings set
    status = case when saved = 0 then 'failed' when failed > 0 or rec.audio_lost then 'incomplete' else 'completed' end,
    failed_clips = failed, audio_lost = rec.audio_lost or failed > 0, updated_at = clock_timestamp()
    where id = p_recording returning status into rec.status;
  return rec.status;
end;
$$;

-- Time-based convergence: abandoned clips fail after their processing lease and abandoned captures close.
create function public.kyu_lecture_sweep(p_lecture uuid) returns void
language plpgsql security invoker set search_path = ''
as $$
declare open_recording uuid;
begin
  with stale as (
    update public.lecture_transcription_usage set status = 'failed'
      where lecture_id = p_lecture and status = 'pending' and reserved_at < clock_timestamp() - interval '120 seconds'
      returning recording_id
  )
  update public.lecture_recordings r set audio_lost = true, failed_clips = r.failed_clips + 1, updated_at = clock_timestamp()
    from stale where r.id = stale.recording_id;
  update public.lecture_recordings set status = 'processing', ended_at = capture_deadline, audio_lost = true,
      updated_at = clock_timestamp()
    where lecture_id = p_lecture and status = 'recording' and capture_deadline + interval '135 seconds' < clock_timestamp();
  for open_recording in select id from public.lecture_recordings where lecture_id = p_lecture and status = 'processing' loop
    perform public.kyu_lecture_recording_finalize(open_recording);
  end loop;
end;
$$;

create function public.kyu_lecture_recording(
  p_actor uuid, p_course uuid, p_lecture uuid, p_action text, p_recording uuid default null,
  p_source text default null, p_publisher uuid default null, p_budget_ms integer default null, p_lost boolean default false
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare scope uuid; lecture public.lecture_sessions%rowtype; rec public.lecture_recordings%rowtype;
declare used_ms bigint; remaining_ms bigint; now_at timestamptz := clock_timestamp();
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 19));
  select m.scope_id into scope from public.lecture_memberships m
    where m.course_id = p_course and m.user_id = p_actor and m.role = 'instructor' and m.revoked_at is null for share;
  if not found then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  select * into lecture from public.lecture_sessions
    where id = p_lecture and scope_id = scope and instructor_id = p_actor for update;
  if not found then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  if lecture.status <> 'published' then raise exception 'Lecture cancelled' using errcode = 'L0409'; end if;
  perform public.kyu_lecture_sweep(p_lecture);

  if p_action = 'end' then
    select * into rec from public.lecture_recordings where id = p_recording and lecture_id = p_lecture for update;
    if not found then raise exception 'Recording unavailable' using errcode = 'L0404'; end if;
    if rec.status = 'recording' and (p_publisher is null or p_publisher = rec.publisher_token) then
      update public.lecture_recordings set status = 'processing', ended_at = least(now_at, capture_deadline + interval '15 seconds'),
        audio_lost = audio_lost or p_lost, updated_at = now_at where id = rec.id;
      rec.status := public.kyu_lecture_recording_finalize(rec.id);
    end if;
    return jsonb_build_object('recording', rec.id, 'status', rec.status);
  end if;

  if coalesce(p_action, '') not in ('start', 'resume') or p_publisher is null
      or coalesce(p_source, '') not in ('microphone', 'upload') or coalesce(p_budget_ms, 0) not between 20000 and 3600000
      or (p_action = 'resume' and p_recording is null) then
    raise exception 'Recording action unavailable' using errcode = 'L0409';
  end if;
  select * into rec from public.lecture_recordings where publisher_token = p_publisher;
  if found then
    if rec.lecture_id = p_lecture and rec.status = 'recording' and rec.capture_deadline > now_at
        and (p_action = 'start' or rec.id = p_recording) then
      return jsonb_build_object('recording', rec.id, 'status', rec.status, 'deadline', rec.capture_deadline);
    end if;
    raise exception 'Recording attempt already used' using errcode = 'L0409';
  end if;
  if exists (select 1 from public.lecture_recordings where lecture_id = p_lecture and status in ('recording', 'processing')) then
    raise exception 'A recording is still active or processing' using errcode = 'L0409';
  end if;
  perform pg_advisory_xact_lock(9817, 3);
  if exists (select 1 from public.lecture_recordings r join public.lecture_sessions l on l.id = r.lecture_id
      where r.status = 'recording' and r.capture_deadline > now_at and l.status = 'published') then
    raise exception 'An active recording already exists' using errcode = 'L0409';
  end if;
  select coalesce(sum(duration_ms), 0) into used_ms from public.lecture_transcription_usage where lecture_id = p_lecture;
  remaining_ms := p_budget_ms - used_ms;
  if remaining_ms < 5000 then return jsonb_build_object('status', 'budget'); end if;

  if p_action = 'start' then
    insert into public.lecture_recordings(id, lecture_id, status, capture_source, started_at, attempt_started_at,
        capture_deadline, publisher_token)
      values (coalesce(p_recording, gen_random_uuid()), p_lecture, 'recording', p_source, now_at, now_at,
        now_at + remaining_ms * interval '1 millisecond', p_publisher)
      returning * into rec;
  else
    select * into rec from public.lecture_recordings where id = p_recording and lecture_id = p_lecture for update;
    if not found then raise exception 'Recording unavailable' using errcode = 'L0404'; end if;
    if rec.status not in ('completed', 'incomplete', 'failed') then
      raise exception 'Recording is not resumable' using errcode = 'L0409';
    end if;
    update public.lecture_recordings set status = 'recording', ended_at = null, attempt_started_at = now_at,
      capture_deadline = now_at + remaining_ms * interval '1 millisecond', capture_source = p_source,
      publisher_token = p_publisher, attempts = attempts + 1, updated_at = now_at
      where id = rec.id returning * into rec;
  end if;
  return jsonb_build_object('recording', rec.id, 'status', rec.status, 'deadline', rec.capture_deadline);
end;
$$;

-- Reserve, then settle, one clip. Validity is fixed at reservation; settlement is bounded by a processing lease,
-- so End and the capture deadline never invalidate a clip that was approved before them.
drop function public.kyu_lecture_clip(uuid, uuid, uuid, uuid, integer, integer, text, integer, numeric, text, text, numeric, numeric, text);
create function public.kyu_lecture_clip(
  p_actor uuid, p_lecture uuid, p_recording uuid, p_publisher uuid, p_clip uuid,
  p_duration_ms integer, p_model text, p_budget_ms integer, p_budget_usd numeric,
  p_outcome text default null, p_text text default null, p_seconds numeric default null,
  p_cost numeric default null, p_generation text default null
) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare lecture public.lecture_sessions%rowtype; rec public.lecture_recordings%rowtype;
declare clip public.lecture_transcription_usage%rowtype;
declare last_sequence integer; total_ms bigint; allocated_cost numeric; offset_ms bigint; now_at timestamptz;
declare eligible boolean; outcome text := p_outcome;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_actor::text, 19));
  select l.* into lecture from public.lecture_sessions l where l.id = p_lecture and l.instructor_id = p_actor for update;
  if not found then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  perform 1 from public.lecture_memberships m where m.scope_id = lecture.scope_id
    and m.user_id = p_actor and m.role = 'instructor' and m.revoked_at is null for share;
  eligible := found and lecture.status = 'published';
  select * into rec from public.lecture_recordings where id = p_recording and lecture_id = p_lecture for update;
  if not found then raise exception 'Recording unavailable' using errcode = 'L0404'; end if;
  now_at := clock_timestamp();
  select * into clip from public.lecture_transcription_usage where lecture_id = p_lecture and clip_id = p_clip;
  if found and clip.recording_id <> p_recording then raise exception 'Clip conflict' using errcode = 'L0409'; end if;

  if outcome is not null then
    if not found then return jsonb_build_object('status', 'closed'); end if;
    if clip.status <> 'pending' then
      update public.lecture_transcription_usage set
        provider_seconds = coalesce(provider_seconds, p_seconds), provider_cost_usd = coalesce(provider_cost_usd, p_cost),
        generation_id = coalesce(generation_id, p_generation)
        where lecture_id = p_lecture and clip_id = p_clip;
      return jsonb_build_object('status', clip.status, 'sequence', clip.sequence);
    end if;
    if outcome = 'saved' and length(trim(coalesce(p_text, ''))) = 0 then outcome := 'empty'; end if;
    if outcome not in ('saved', 'empty') or not eligible or rec.status not in ('recording', 'processing')
        or now_at >= clip.reserved_at + interval '120 seconds' then
      outcome := 'failed';
    end if;
    if outcome = 'saved' then
      insert into public.lecture_segments(lecture_id, recording_id, sequence, offset_ms, duration_ms, content, model, source)
        values (p_lecture, p_recording, clip.sequence, clip.offset_ms, clip.duration_ms, p_text, clip.model, rec.capture_source);
    end if;
    update public.lecture_transcription_usage set status = outcome,
      provider_seconds = coalesce(p_seconds, provider_seconds), provider_cost_usd = coalesce(p_cost, provider_cost_usd),
      generation_id = coalesce(p_generation, generation_id)
      where lecture_id = p_lecture and clip_id = p_clip;
    if outcome = 'failed' then
      update public.lecture_recordings set audio_lost = true, failed_clips = failed_clips + 1, updated_at = now_at
        where id = p_recording;
    end if;
    perform public.kyu_lecture_recording_finalize(p_recording);
    return jsonb_build_object('status', outcome, 'sequence', clip.sequence);
  end if;

  if not eligible then raise exception 'Lecture unavailable' using errcode = 'L0404'; end if;
  if found then return jsonb_build_object('status', clip.status, 'sequence', clip.sequence); end if;
  if rec.status <> 'recording' or rec.publisher_token is distinct from p_publisher
      or now_at >= rec.capture_deadline + interval '15 seconds'
      or p_duration_ms > extract(epoch from now_at - rec.attempt_started_at) * 1000 + 2000 then
    return jsonb_build_object('status', 'closed');
  end if;
  if exists (select 1 from public.lecture_transcription_usage where recording_id = p_recording and status = 'pending') then
    return jsonb_build_object('status', 'busy');
  end if;
  select coalesce(max(sequence), 0), coalesce(sum(duration_ms), 0),
    coalesce(sum(greatest(coalesce(provider_cost_usd, 0), duration_ms * 0.00000002)), 0)
    into last_sequence, total_ms, allocated_cost
    from public.lecture_transcription_usage where lecture_id = p_lecture;
  if last_sequence >= 360 or total_ms + p_duration_ms > p_budget_ms
      or allocated_cost + p_duration_ms * 0.00000002 > p_budget_usd then
    return jsonb_build_object('status', 'budget');
  end if;
  select coalesce(sum(duration_ms), 0) into offset_ms from public.lecture_transcription_usage where recording_id = p_recording;
  insert into public.lecture_transcription_usage(lecture_id, recording_id, sequence, clip_id, duration_ms, offset_ms, model)
    values (p_lecture, p_recording, last_sequence + 1, p_clip, p_duration_ms, offset_ms, p_model);
  return jsonb_build_object('status', 'reserved', 'sequence', last_sequence + 1);
end;
$$;

-- Lecture-level capture columns are retained for history; capture now lives on recordings.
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
  else
    raise exception 'Lecture action unavailable' using errcode = 'L0409';
  end if;
  return p_id;
end;
$$;

revoke all on function public.kyu_lecture_recording_finalize(uuid) from public, anon, authenticated;
revoke all on function public.kyu_lecture_sweep(uuid) from public, anon, authenticated;
revoke all on function public.kyu_lecture_recording(uuid, uuid, uuid, text, uuid, text, uuid, integer, boolean) from public, anon, authenticated;
revoke all on function public.kyu_lecture_clip(uuid, uuid, uuid, uuid, uuid, integer, text, integer, numeric, text, text, numeric, numeric, text)
  from public, anon, authenticated;
grant execute on function public.kyu_lecture_recording_finalize(uuid) to service_role;
grant execute on function public.kyu_lecture_sweep(uuid) to service_role;
grant execute on function public.kyu_lecture_recording(uuid, uuid, uuid, text, uuid, text, uuid, integer, boolean) to service_role;
grant execute on function public.kyu_lecture_clip(uuid, uuid, uuid, uuid, uuid, integer, text, integer, numeric, text, text, numeric, numeric, text)
  to service_role;

commit;
