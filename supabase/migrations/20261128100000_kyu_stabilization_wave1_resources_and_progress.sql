-- Kyu Stabilization Wave 1:
-- 1. Course metadata separation (section, course_state, classroom_role) & confidential enrollmentCode exclusion
-- 2. Course topics, resource-family completeness tracking, and Classroom coursework/materials/announcements persistence
-- 3. Submission evidence preservation on failed studentSubmissions reads + provider_submissions sync upsert
-- 4. Personal-only progress guard on personal_task_states & m3a_set_provider_progress (preserving historical rows)
-- 5. Backward-compatible m3a_academic_snapshot() extensions

begin;

-- 1. Courses: additive metadata columns (never store enrollmentCode).
alter table public.courses
  add column if not exists section text,
  add column if not exists course_state text,
  add column if not exists classroom_role text;

alter table public.courses
  drop constraint if exists courses_classroom_role_check;
alter table public.courses
  add constraint courses_classroom_role_check
  check (classroom_role is null or classroom_role in ('student', 'teacher'));

-- 2. Course topics table.
create table if not exists public.course_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(user_id) on delete cascade,
  course_id uuid not null,
  connected_account_id uuid not null,
  provider text not null check (provider in ('google_classroom', 'microsoft_teams', 'simulated_lms')),
  external_topic_id text not null,
  name text not null check (length(trim(name)) between 1 and 500),
  provider_updated_at timestamptz,
  provider_metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(provider_metadata) = 'object'),
  synced_at timestamptz,
  stale boolean not null default true,
  created_at timestamptz not null default now(),
  unique (id, user_id, course_id),
  unique (connected_account_id, course_id, external_topic_id),
  foreign key (course_id, user_id, provider, connected_account_id)
    references public.courses(id, user_id, provider, connected_account_id) on delete cascade
);

alter table public.course_topics enable row level security;
revoke all on public.course_topics from public, anon, authenticated;
grant select on public.course_topics to authenticated;
drop policy if exists own_read on public.course_topics;
create policy own_read on public.course_topics for select to authenticated
  using ((select auth.uid()) = user_id);
create index if not exists course_topics_owner_course_idx on public.course_topics (user_id, course_id);

-- 3. Per-course resource-family completeness table.
create table if not exists public.course_sync_families (
  course_id uuid not null,
  user_id uuid not null,
  connected_account_id uuid not null,
  family text not null check (family in ('course_work', 'student_submissions', 'materials', 'announcements', 'topics')),
  status text not null check (status in ('complete', 'partial', 'missing_scope', 'failed', 'skipped')),
  synced_at timestamptz,
  error_code text,
  primary key (course_id, family),
  foreign key (course_id, user_id) references public.courses(id, user_id) on delete cascade
);

alter table public.course_sync_families enable row level security;
revoke all on public.course_sync_families from public, anon, authenticated;
grant select on public.course_sync_families to authenticated;
drop policy if exists own_read on public.course_sync_families;
create policy own_read on public.course_sync_families for select to authenticated
  using ((select auth.uid()) = user_id);
create index if not exists course_sync_families_owner_idx on public.course_sync_families (user_id, course_id);

-- 4. Additive columns on academic_items and provider_submissions.
alter table public.academic_items
  add column if not exists topic_id uuid,
  add column if not exists external_post_id text,
  add column if not exists subtype text,
  add column if not exists max_points numeric,
  add column if not exists attachments jsonb not null default '[]'::jsonb,
  add column if not exists provider_updated_at timestamptz;

alter table public.academic_items
  drop constraint if exists academic_items_attachments_array_check;
alter table public.academic_items
  add constraint academic_items_attachments_array_check check (jsonb_typeof(attachments) = 'array');

alter table public.academic_items
  drop constraint if exists academic_items_topic_fk;
alter table public.academic_items
  add constraint academic_items_topic_fk
  foreign key (topic_id, user_id, course_id)
  references public.course_topics(id, user_id, course_id) on delete set null (topic_id);

create index if not exists academic_items_topic_idx on public.academic_items (topic_id) where topic_id is not null;

alter table public.provider_submissions
  add column if not exists late boolean,
  add column if not exists assigned_grade numeric,
  add column if not exists draft_grade numeric,
  add column if not exists alternate_link text;

alter table public.provider_submissions
  drop constraint if exists provider_submissions_alternate_link_check;
alter table public.provider_submissions
  add constraint provider_submissions_alternate_link_check
  check (alternate_link is null or alternate_link ~ '^https://');

-- 5. Personal-only progress guard (preserve all existing personal_task_states rows).
drop policy if exists own_progress_insert on public.personal_task_states;
drop policy if exists own_progress_update on public.personal_task_states;
drop policy if exists own_progress_delete on public.personal_task_states;

create policy own_progress_insert on public.personal_task_states for insert to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.academic_items a
      where a.id = item_id and a.user_id = (select auth.uid())
        and a.provider = 'personal' and a.type = 'personal_task'
    )
  );

create policy own_progress_update on public.personal_task_states for update to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.academic_items a
      where a.id = item_id and a.user_id = (select auth.uid())
        and a.provider = 'personal' and a.type = 'personal_task'
    )
  )
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.academic_items a
      where a.id = item_id and a.user_id = (select auth.uid())
        and a.provider = 'personal' and a.type = 'personal_task'
    )
  );

create policy own_progress_delete on public.personal_task_states for delete to authenticated
  using (
    (select auth.uid()) = user_id
    and exists (
      select 1 from public.academic_items a
      where a.id = item_id and a.user_id = (select auth.uid())
        and a.provider = 'personal' and a.type = 'personal_task'
    )
  );

create or replace function public.kyu_enforce_personal_task_states()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_item_id uuid := case when tg_op = 'DELETE' then old.item_id else new.item_id end;
begin
  if current_user in ('authenticated', 'anon')
     or coalesce(current_setting('role', true), '') in ('authenticated', 'anon') then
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

drop trigger if exists enforce_personal_task_states on public.personal_task_states;
create trigger enforce_personal_task_states
  before insert or update or delete on public.personal_task_states
  for each row execute function public.kyu_enforce_personal_task_states();

create or replace function public.m3a_set_provider_progress(p_item_id uuid, p_version integer, p_progress text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
begin
  raise exception 'Provider coursework progress is read-only' using errcode = '42501';
end;
$$;
revoke all on function public.m3a_set_provider_progress(uuid, integer, text) from public, anon, authenticated;

-- 6. Google Classroom sync RPC: resource families, topics, per-family completeness, and submission preservation.
create or replace function public.kyu_google_sync(p_action text, p_user_id uuid, p_account_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential kyu_private.google_connections%rowtype;
  account public.connected_accounts%rowtype;
  lease kyu_private.google_sync_leases%rowtype;
  run uuid;
  course jsonb;
  topic jsonb;
  item jsonb;
  mat jsonb;
  ann jsonb;
  fam jsonb;
  sub jsonb;
  course_meta jsonb;
  course_uuid uuid;
  topic_uuid uuid;
  item_uuid uuid;
  complete boolean;
  has_families boolean;
  course_stale boolean;
  sub_complete boolean;
  v_type text;
  v_ext_id text;
  v_title text;
  v_desc text;
  v_verified timestamptz;
  v_submitted timestamptz;
  v_attachments jsonb;
  stamp timestamptz := clock_timestamp();
  course_count integer := 0;
  item_count integer := 0;
  v_topics jsonb;
  v_materials jsonb;
  v_announcements jsonb;
  v_families jsonb;
begin
  if p_user_id is null or p_account_id is null or jsonb_typeof(p_args) is distinct from 'object' then return null; end if;
  select * into credential from kyu_private.google_connections where user_id = p_user_id for update;
  if not found or credential.account_id is distinct from p_account_id or credential.token_ciphertext is null then return null; end if;
  select * into account from public.connected_accounts
    where id = p_account_id and user_id = p_user_id and provider = 'google_classroom' for update;
  if not found or account.connection_status not in ('read_only', 'connected') then return null; end if;
  select * into lease from kyu_private.google_sync_leases where account_id = p_account_id for update;

  if p_action = 'begin' then
    if credential.version is distinct from (p_args->>'version')::uuid then return null; end if;
    if lease.expires_at > stamp then return jsonb_build_object('busy', true); end if;
    if lease.run_id is not null then
      update public.sync_runs set status = 'failed', error_code = 'INTERRUPTED', finished_at = stamp
        where id = lease.run_id and status = 'running';
    end if;
    insert into public.sync_runs(user_id, connected_account_id, provider, status)
      values (p_user_id, p_account_id, 'google_classroom', 'running') returning id into run;
    insert into kyu_private.google_sync_leases(account_id, user_id, run_id, credential_version, expires_at)
      values (p_account_id, p_user_id, run, credential.version, stamp + interval '2 minutes')
      on conflict (account_id) do update set
        run_id = excluded.run_id, credential_version = excluded.credential_version, expires_at = excluded.expires_at;
    update public.connected_accounts set sync_state = 'syncing', last_sync_error = null, last_attempt_at = stamp
      where id = p_account_id;
    return jsonb_build_object('runId', run);
  end if;

  if lease.run_id is null or lease.run_id is distinct from (p_args->>'runId')::uuid or
     lease.user_id is distinct from p_user_id or lease.expires_at <= stamp or
     credential.version is distinct from lease.credential_version then
    return null;
  end if;

  if p_action = 'fail' then
    update public.sync_runs set status = 'failed', error_code = 'PROVIDER_READ_FAILED', finished_at = stamp
      where id = lease.run_id;
    update public.connected_accounts set sync_state = 'failed', last_sync_error = 'PROVIDER_READ_FAILED'
      where id = p_account_id;
    update public.courses set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
    update public.academic_items set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
    update public.course_topics set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
    delete from kyu_private.google_sync_leases where account_id = p_account_id;
    return jsonb_build_object('status', 'failed');
  end if;

  if p_action <> 'finish' then return null; end if;

  v_topics := coalesce(p_args->'topics', '[]'::jsonb);
  v_materials := coalesce(p_args->'materials', '[]'::jsonb);
  v_announcements := coalesce(p_args->'announcements', '[]'::jsonb);
  v_families := coalesce(p_args->'familyStatuses', '[]'::jsonb);
  has_families := p_args ? 'familyStatuses';

  if jsonb_typeof(p_args->'courses') is distinct from 'array'
     or jsonb_typeof(p_args->'items') is distinct from 'array'
     or jsonb_typeof(p_args->'completedCourseIds') is distinct from 'array'
     or jsonb_typeof(p_args->'issues') is distinct from 'array'
     or jsonb_typeof(v_topics) is distinct from 'array'
     or jsonb_typeof(v_materials) is distinct from 'array'
     or jsonb_typeof(v_announcements) is distinct from 'array'
     or jsonb_typeof(v_families) is distinct from 'array' then
    raise exception 'Invalid sync batch' using errcode = '22023';
  end if;

  if jsonb_array_length(p_args->'courses') > 10000
     or jsonb_array_length(p_args->'items') > 10000
     or jsonb_array_length(v_topics) > 10000
     or jsonb_array_length(v_materials) > 10000
     or jsonb_array_length(v_announcements) > 10000
     or octet_length(p_args::text) > 16000000 then
    raise exception 'Sync batch too large' using errcode = '22023';
  end if;

  complete := jsonb_array_length(p_args->'issues') = 0;

  -- Mark courses stale before upserting refreshed courses.
  update public.courses set stale = true where connected_account_id = p_account_id and user_id = p_user_id;

  for course in select value from jsonb_array_elements(p_args->'courses') loop
    if coalesce(course->>'externalId', '') !~ '^[A-Za-z0-9_-]+$'
       or length(course->>'externalId') > 256
       or length(trim(coalesce(course->>'name', ''))) not between 1 and 750
       or (nullif(course->>'classroomRole', '') is not null and (course->>'classroomRole') not in ('student', 'teacher')) then
      raise exception 'Invalid course' using errcode = '22023';
    end if;

    course_meta := course - 'enrollmentCode';

    if coalesce(course->>'state', '') <> 'ACTIVE' then
      course_stale := true;
    elsif has_families then
      course_stale := exists (
        select 1 from jsonb_array_elements(v_families) f
        where f->>'courseExternalId' = course->>'externalId'
          and f->>'family' = 'course_work'
          and f->>'status' = 'failed'
      ) and not ((p_args->'completedCourseIds') ? (course->>'externalId'));
    else
      course_stale := not ((p_args->'completedCourseIds') ? (course->>'externalId'));
    end if;

    insert into public.courses(
      user_id, connected_account_id, provider, external_course_id, name, code,
      section, course_state, classroom_role, provider_metadata, synced_at, stale
    ) values (
      p_user_id, p_account_id, 'google_classroom', course->>'externalId', course->>'name',
      nullif(course->>'code', ''), nullif(course->>'section', ''), nullif(course->>'state', ''),
      nullif(course->>'classroomRole', ''), course_meta, stamp, course_stale
    )
    on conflict (connected_account_id, external_course_id) do update set
      name = excluded.name,
      code = excluded.code,
      section = excluded.section,
      course_state = excluded.course_state,
      classroom_role = coalesce(excluded.classroom_role, public.courses.classroom_role),
      provider_metadata = excluded.provider_metadata,
      synced_at = excluded.synced_at,
      stale = excluded.stale;
    course_count := course_count + 1;
  end loop;

  -- Scoped per-family stale sweep before upserting child resources.
  if has_families then
    for fam in select value from jsonb_array_elements(v_families) loop
      if coalesce(fam->>'courseExternalId', '') !~ '^[A-Za-z0-9_-]+$'
         or coalesce(fam->>'family', '') not in ('course_work', 'student_submissions', 'materials', 'announcements', 'topics')
         or coalesce(fam->>'status', '') not in ('complete', 'partial', 'missing_scope', 'failed', 'skipped') then
        raise exception 'Invalid family status' using errcode = '22023';
      end if;
      select id into course_uuid from public.courses
        where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = fam->>'courseExternalId';
      if course_uuid is null then continue; end if;

      if fam->>'status' = 'complete' then
        if fam->>'family' = 'topics' then
          update public.course_topics set stale = true
            where course_id = course_uuid and user_id = p_user_id;
        elsif fam->>'family' = 'course_work' then
          update public.academic_items set stale = true
            where course_id = course_uuid and user_id = p_user_id and provider = 'google_classroom' and type in ('assignment', 'activity');
        elsif fam->>'family' = 'materials' then
          update public.academic_items set stale = true
            where course_id = course_uuid and user_id = p_user_id and provider = 'google_classroom' and type = 'resource';
        elsif fam->>'family' = 'announcements' then
          update public.academic_items set stale = true
            where course_id = course_uuid and user_id = p_user_id and provider = 'google_classroom' and type = 'announcement';
        end if;
      end if;

      insert into public.course_sync_families(course_id, user_id, connected_account_id, family, status, synced_at, error_code)
      values (
        course_uuid, p_user_id, p_account_id, fam->>'family', fam->>'status',
        case when fam->>'status' in ('complete', 'partial') then stamp else null end,
        nullif(fam->>'errorCode', '')
      )
      on conflict (course_id, family) do update set
        status = excluded.status,
        synced_at = case when excluded.status in ('complete', 'partial') then stamp else public.course_sync_families.synced_at end,
        error_code = excluded.error_code;
    end loop;
  else
    update public.academic_items set stale = true
      where connected_account_id = p_account_id and user_id = p_user_id
        and provider = 'google_classroom' and type in ('assignment', 'activity');
  end if;

  -- Upsert topics.
  for topic in select value from jsonb_array_elements(v_topics) loop
    if coalesce(topic->>'courseExternalId', '') !~ '^[A-Za-z0-9_-]+$'
       or coalesce(topic->>'externalId', '') !~ '^[A-Za-z0-9_-]+$'
       or length(topic->>'courseExternalId') > 256
       or length(topic->>'externalId') > 256
       or length(trim(coalesce(topic->>'name', ''))) not between 1 and 500 then
      raise exception 'Invalid topic' using errcode = '22023';
    end if;
    select id into course_uuid from public.courses
      where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = topic->>'courseExternalId';
    if course_uuid is null then raise exception 'Topic course not in batch' using errcode = '22023'; end if;

    insert into public.course_topics(
      user_id, course_id, connected_account_id, provider, external_topic_id, name,
      provider_updated_at, provider_metadata, synced_at, stale
    ) values (
      p_user_id, course_uuid, p_account_id, 'google_classroom', topic->>'externalId', trim(topic->>'name'),
      (topic->>'updatedAt')::timestamptz, topic, stamp, false
    )
    on conflict (connected_account_id, course_id, external_topic_id) do update set
      name = excluded.name,
      provider_updated_at = excluded.provider_updated_at,
      provider_metadata = excluded.provider_metadata,
      synced_at = excluded.synced_at,
      stale = false;
  end loop;

  -- Upsert courseWork items (assignments & short-answer/multiple-choice activities).
  for item in select value from jsonb_array_elements(p_args->'items') loop
    if coalesce(item->>'courseExternalId', '') !~ '^[A-Za-z0-9_-]+$'
       or coalesce(item->>'workId', '') !~ '^[A-Za-z0-9_-]+$'
       or length(item->>'courseExternalId') > 256
       or length(item->>'workId') > 256
       or item->>'externalId' is distinct from ('[' || to_json(item->>'courseExternalId')::text || ',' || to_json(item->>'workId')::text || ']')
       or length(coalesce(item->>'description', '')) > 30000 then
      raise exception 'Invalid coursework' using errcode = '22023';
    end if;
    if not has_families and not ((p_args->'completedCourseIds') ? (item->>'courseExternalId')) then
      raise exception 'Invalid coursework' using errcode = '22023';
    end if;
    if has_families and not ((p_args->'completedCourseIds') ? (item->>'courseExternalId')) and not exists (
      select 1 from jsonb_array_elements(v_families) f
      where f->>'courseExternalId' = item->>'courseExternalId'
        and f->>'family' = 'course_work' and f->>'status' in ('complete', 'partial')
    ) then
      raise exception 'Invalid coursework' using errcode = '22023';
    end if;

    select id into course_uuid from public.courses
      where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = item->>'courseExternalId';
    if course_uuid is null then raise exception 'Course not in batch' using errcode = '22023'; end if;
    if item->>'sourceUrl' is not null and item->>'sourceUrl' !~ '^https://classroom\.google\.com/' then
      raise exception 'Invalid source URL' using errcode = '22023';
    end if;

    topic_uuid := null;
    if nullif(item->>'topicId', '') is not null then
      select id into topic_uuid from public.course_topics
        where connected_account_id = p_account_id and course_id = course_uuid and external_topic_id = item->>'topicId';
    end if;

    v_type := case
      when item->>'workType' in ('SHORT_ANSWER_QUESTION', 'MULTIPLE_CHOICE_QUESTION') then 'activity'
      else 'assignment'
    end;
    v_attachments := case when jsonb_typeof(item->'attachments') = 'array' then item->'attachments' else '[]'::jsonb end;

    if has_families then
      sub_complete := exists (
        select 1 from jsonb_array_elements(v_families) f
        where f->>'courseExternalId' = item->>'courseExternalId'
          and f->>'family' = 'student_submissions'
          and f->>'status' = 'complete'
      );
    else
      sub_complete := jsonb_typeof(item->'submission') = 'object' or not exists (
        select 1 from jsonb_array_elements(p_args->'issues') iss
        where iss->>'courseId' = item->>'courseExternalId'
      );
    end if;

    insert into public.academic_items(
      user_id, course_id, connected_account_id, provider, external_id, type, title, description,
      due_at, source_url, provider_metadata, synced_at, stale, created_at,
      topic_id, external_post_id, subtype, max_points, attachments, provider_updated_at
    ) values (
      p_user_id, course_uuid, p_account_id, 'google_classroom', item->>'externalId', v_type,
      item->>'title', coalesce(item->>'description', ''), (item->>'dueAt')::timestamptz, item->>'sourceUrl',
      item, stamp, false, coalesce((item->>'createdAt')::timestamptz, stamp),
      topic_uuid, item->>'workId', nullif(item->>'workType', ''), (item->>'maxPoints')::numeric,
      v_attachments, (item->>'updatedAt')::timestamptz
    )
    on conflict (connected_account_id, external_id) do update set
      type = excluded.type,
      title = excluded.title,
      description = excluded.description,
      due_at = excluded.due_at,
      source_url = excluded.source_url,
      provider_metadata = case
        when sub_complete then excluded.provider_metadata
        else (excluded.provider_metadata - 'submission') ||
             case when public.academic_items.provider_metadata ? 'submission'
                  then jsonb_build_object('submission', public.academic_items.provider_metadata->'submission')
                  else '{}'::jsonb end
      end,
      synced_at = excluded.synced_at,
      stale = false,
      topic_id = excluded.topic_id,
      external_post_id = excluded.external_post_id,
      subtype = excluded.subtype,
      max_points = excluded.max_points,
      attachments = excluded.attachments,
      provider_updated_at = excluded.provider_updated_at
    returning id into item_uuid;

    insert into public.personal_task_states(user_id, item_id) values (p_user_id, item_uuid) on conflict do nothing;

    if sub_complete and jsonb_typeof(item->'submission') = 'object' then
      sub := item->'submission';
      if coalesce(sub->>'id', '') ~ '^[A-Za-z0-9_-]+$'
         and length(sub->>'id') <= 256
         and coalesce(sub->>'state', '') in ('NEW', 'CREATED', 'TURNED_IN', 'RETURNED', 'RECLAIMED_BY_STUDENT') then
        v_verified := coalesce((sub->>'observedAt')::timestamptz, stamp);
        v_submitted := case
          when sub->>'state' = 'TURNED_IN' then coalesce((sub->>'submittedAt')::timestamptz, (sub->>'updatedAt')::timestamptz, v_verified)
          when sub->>'state' = 'RETURNED' then (sub->>'submittedAt')::timestamptz
          else null
        end;
        insert into public.provider_submissions(
          user_id, item_id, provider, provider_submission_id, official_state, google_state,
          last_verified_at, submitted_at, late, assigned_grade, draft_grade, alternate_link
        ) values (
          p_user_id, item_uuid, 'google_classroom', sub->>'id',
          case sub->>'state' when 'TURNED_IN' then 'submitted' when 'RETURNED' then 'returned' else 'not_submitted' end,
          sub->>'state', v_verified, v_submitted,
          case when jsonb_typeof(sub->'late') = 'boolean' then (sub->>'late')::boolean else null end,
          (sub->>'assignedGrade')::numeric, (sub->>'draftGrade')::numeric,
          case when sub->>'alternateLink' ~ '^https://' then sub->>'alternateLink' else null end
        )
        on conflict (item_id, user_id) do update set
          provider_submission_id = excluded.provider_submission_id,
          official_state = excluded.official_state,
          google_state = excluded.google_state,
          last_verified_at = excluded.last_verified_at,
          submitted_at = case
            when excluded.google_state = 'TURNED_IN' and public.provider_submissions.google_state = 'TURNED_IN'
                 and public.provider_submissions.provider_submission_id = excluded.provider_submission_id
            then coalesce(excluded.submitted_at, public.provider_submissions.submitted_at)
            else excluded.submitted_at
          end,
          late = excluded.late,
          assigned_grade = excluded.assigned_grade,
          draft_grade = excluded.draft_grade,
          alternate_link = excluded.alternate_link
        where public.provider_submissions.last_verified_at <= excluded.last_verified_at;
      end if;
    end if;

    item_count := item_count + 1;
  end loop;

  -- Upsert courseWorkMaterials (type = 'resource').
  for mat in select value from jsonb_array_elements(v_materials) loop
    if coalesce(mat->>'courseExternalId', '') !~ '^[A-Za-z0-9_-]+$'
       or coalesce(mat->>'materialId', '') !~ '^[A-Za-z0-9_-]+$'
       or length(mat->>'courseExternalId') > 256
       or length(mat->>'materialId') > 256
       or length(coalesce(mat->>'description', '')) > 30000 then
      raise exception 'Invalid material' using errcode = '22023';
    end if;
    select id into course_uuid from public.courses
      where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = mat->>'courseExternalId';
    if course_uuid is null then raise exception 'Material course not in batch' using errcode = '22023'; end if;
    if mat->>'sourceUrl' is not null and mat->>'sourceUrl' !~ '^https://classroom\.google\.com/' then
      raise exception 'Invalid source URL' using errcode = '22023';
    end if;

    topic_uuid := null;
    if nullif(mat->>'topicId', '') is not null then
      select id into topic_uuid from public.course_topics
        where connected_account_id = p_account_id and course_id = course_uuid and external_topic_id = mat->>'topicId';
    end if;

    v_ext_id := coalesce(nullif(mat->>'externalId', ''), 'material:' || (mat->>'courseExternalId') || ':' || (mat->>'materialId'));
    v_title := left(coalesce(nullif(trim(coalesce(mat->>'title', '')), ''), 'Course material'), 3000);
    v_attachments := case when jsonb_typeof(mat->'attachments') = 'array' then mat->'attachments' else '[]'::jsonb end;

    insert into public.academic_items(
      user_id, course_id, connected_account_id, provider, external_id, type, title, description,
      due_at, source_url, provider_metadata, synced_at, stale, created_at,
      topic_id, external_post_id, subtype, attachments, provider_updated_at
    ) values (
      p_user_id, course_uuid, p_account_id, 'google_classroom', v_ext_id, 'resource', v_title,
      coalesce(mat->>'description', ''), null, mat->>'sourceUrl', mat, stamp, false,
      coalesce((mat->>'createdAt')::timestamptz, stamp),
      topic_uuid, mat->>'materialId', 'COURSE_WORK_MATERIAL', v_attachments, (mat->>'updatedAt')::timestamptz
    )
    on conflict (connected_account_id, external_id) do update set
      title = excluded.title,
      description = excluded.description,
      source_url = excluded.source_url,
      provider_metadata = excluded.provider_metadata,
      synced_at = excluded.synced_at,
      stale = false,
      topic_id = excluded.topic_id,
      external_post_id = excluded.external_post_id,
      subtype = excluded.subtype,
      attachments = excluded.attachments,
      provider_updated_at = excluded.provider_updated_at;
    item_count := item_count + 1;
  end loop;

  -- Upsert announcements (type = 'announcement').
  for ann in select value from jsonb_array_elements(v_announcements) loop
    if coalesce(ann->>'courseExternalId', '') !~ '^[A-Za-z0-9_-]+$'
       or coalesce(ann->>'announcementId', '') !~ '^[A-Za-z0-9_-]+$'
       or length(ann->>'courseExternalId') > 256
       or length(ann->>'announcementId') > 256
       or length(coalesce(ann->>'description', ann->>'text', '')) > 30000 then
      raise exception 'Invalid announcement' using errcode = '22023';
    end if;
    select id into course_uuid from public.courses
      where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = ann->>'courseExternalId';
    if course_uuid is null then raise exception 'Announcement course not in batch' using errcode = '22023'; end if;
    if ann->>'sourceUrl' is not null and ann->>'sourceUrl' !~ '^https://classroom\.google\.com/' then
      raise exception 'Invalid source URL' using errcode = '22023';
    end if;

    v_ext_id := coalesce(nullif(ann->>'externalId', ''), 'announcement:' || (ann->>'courseExternalId') || ':' || (ann->>'announcementId'));
    v_desc := coalesce(ann->>'description', ann->>'text', '');
    v_title := left(coalesce(nullif(trim(coalesce(ann->>'title', '')), ''), nullif(trim(split_part(v_desc, E'\n', 1)), ''), 'Announcement'), 3000);
    v_attachments := case when jsonb_typeof(ann->'attachments') = 'array' then ann->'attachments' else '[]'::jsonb end;

    insert into public.academic_items(
      user_id, course_id, connected_account_id, provider, external_id, type, title, description,
      due_at, source_url, provider_metadata, synced_at, stale, created_at,
      external_post_id, subtype, attachments, provider_updated_at
    ) values (
      p_user_id, course_uuid, p_account_id, 'google_classroom', v_ext_id, 'announcement', v_title,
      v_desc, null, ann->>'sourceUrl', ann, stamp, false,
      coalesce((ann->>'createdAt')::timestamptz, stamp),
      ann->>'announcementId', 'ANNOUNCEMENT', v_attachments, (ann->>'updatedAt')::timestamptz
    )
    on conflict (connected_account_id, external_id) do update set
      title = excluded.title,
      description = excluded.description,
      source_url = excluded.source_url,
      provider_metadata = excluded.provider_metadata,
      synced_at = excluded.synced_at,
      stale = false,
      external_post_id = excluded.external_post_id,
      subtype = excluded.subtype,
      attachments = excluded.attachments,
      provider_updated_at = excluded.provider_updated_at;
    item_count := item_count + 1;
  end loop;

  update public.sync_runs set
    status = case when complete then 'succeeded' else 'failed' end,
    error_code = case when complete then null else 'PARTIAL' end,
    finished_at = stamp
    where id = lease.run_id;
  update public.connected_accounts set
    sync_state = case when complete then 'succeeded' else 'partial' end,
    last_sync_error = case when complete then null else 'PARTIAL' end,
    last_sync_at = case when complete then stamp else last_sync_at end
    where id = p_account_id;
  delete from kyu_private.google_sync_leases where account_id = p_account_id;
  return jsonb_build_object(
    'status', case when complete then 'succeeded' else 'partial' end,
    'courseCount', course_count,
    'itemCount', item_count,
    'syncedAt', case when complete then stamp else null end,
    'canSubmit', false
  );
end;
$$;
revoke all on function public.kyu_google_sync(text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_google_sync(text, uuid, uuid, jsonb) to service_role;

-- 7. Snapshot RPC: backward-compatible extensions + LEFT JOIN personal_task_states + optional lecture_role.
create or replace function public.m3a_academic_snapshot()
returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
  v_lecture_roles jsonb := '{}'::jsonb;
begin
  if to_regclass('public.lecture_memberships') is not null then
    execute 'select coalesce((select jsonb_object_agg(lm.course_id::text, lm.role) from public.lecture_memberships lm where lm.user_id = auth.uid() and lm.revoked_at is null), ''{}''::jsonb)'
      into v_lecture_roles;
  end if;

  return jsonb_build_object(
    'tasks', public.m2_list_personal_tasks(),
    'courses', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id,
      'name', c.name,
      'code', c.code,
      'section', c.section,
      'course_state', c.course_state,
      'classroom_role', c.classroom_role,
      'lecture_role', v_lecture_roles ->> c.id::text,
      'provider', c.provider,
      'provider_metadata', c.provider_metadata,
      'synced_at', c.synced_at,
      'stale', c.stale or a.connection_status not in ('read_only', 'connected') or a.sync_state = 'failed'
        or (c.provider <> 'google_classroom' and a.sync_state = 'partial'),
      'topics', coalesce((select jsonb_agg(jsonb_build_object(
        'id', t.id, 'externalId', t.external_topic_id, 'name', t.name, 'updatedAt', t.provider_updated_at, 'stale', t.stale
      ) order by t.name, t.id) from public.course_topics t where t.course_id = c.id and t.user_id = c.user_id), '[]'::jsonb),
      'resource_families', coalesce((select jsonb_object_agg(f.family, jsonb_build_object(
        'status', f.status, 'syncedAt', f.synced_at, 'errorCode', f.error_code
      )) from public.course_sync_families f where f.course_id = c.id and f.user_id = c.user_id), '{}'::jsonb)
    ) order by c.id)
      from public.courses c join public.connected_accounts a on a.id = c.connected_account_id and a.user_id = c.user_id
      where c.user_id = auth.uid()), '[]'::jsonb),
    'providerItems', coalesce((select jsonb_agg(jsonb_build_object(
      'id', i.id,
      'course_id', i.course_id,
      'title', i.title,
      'description', i.description,
      'due_at', i.due_at,
      'source_url', i.source_url,
      'created_at', i.created_at,
      'updated_at', i.updated_at,
      'provider_metadata', i.provider_metadata,
      'synced_at', i.synced_at,
      'stale', i.stale or a.connection_status not in ('read_only', 'connected') or a.sync_state = 'failed'
        or (i.provider <> 'google_classroom' and a.sync_state = 'partial'),
      'progress', coalesce(s.progress, 'todo'),
      'priority', coalesce(s.priority, 'normal'),
      'completed_at', s.completed_at,
      'version', coalesce(s.progress_version, 1),
      'provider', i.provider,
      'type', i.type,
      'topic_id', i.topic_id,
      'topic_name', t.name,
      'subtype', i.subtype,
      'max_points', i.max_points,
      'attachments', i.attachments,
      'provider_updated_at', i.provider_updated_at,
      'simulated', case when i.provider = 'simulated_lms' then (
        select jsonb_build_object(
          'state', p.simulated_state, 'submissionId', p.simulated_submission_id,
          'confirmedAt', p.simulation_confirmed_at, 'feedback', p.simulated_feedback,
          'verifiedAt', p.last_verified_at, 'officialState', p.official_state
        ) from public.provider_submissions p where p.item_id = i.id and p.user_id = i.user_id
      ) end
    ) order by i.id)
      from public.academic_items i
      join public.connected_accounts a on a.id = i.connected_account_id and a.user_id = i.user_id
      left join public.personal_task_states s on s.item_id = i.id and s.user_id = i.user_id
      left join public.course_topics t on t.id = i.topic_id and t.user_id = i.user_id
      where i.user_id = auth.uid() and i.provider in ('google_classroom', 'simulated_lms')), '[]'::jsonb),
    'freshness', coalesce((select jsonb_agg(jsonb_build_object(
      'provider', a.provider,
      'accountId', a.id,
      'syncState', a.sync_state,
      'lastSyncAt', a.last_sync_at,
      'lastAttemptAt', a.last_attempt_at,
      'lastError', a.last_sync_error,
      'grantedScopes', a.scopes
    ) order by a.created_at, a.id)
      from public.connected_accounts a
      where a.user_id = auth.uid() and a.connection_status <> 'not_connected'), '[]'::jsonb),
    'topics', coalesce((select jsonb_agg(jsonb_build_object(
      'id', t.id,
      'courseId', t.course_id,
      'externalTopicId', t.external_topic_id,
      'name', t.name,
      'updatedAt', t.provider_updated_at,
      'stale', t.stale
    ) order by t.course_id, t.name, t.id)
      from public.course_topics t where t.user_id = auth.uid()), '[]'::jsonb),
    'providerReady', true
  );
end;
$$;

commit;
