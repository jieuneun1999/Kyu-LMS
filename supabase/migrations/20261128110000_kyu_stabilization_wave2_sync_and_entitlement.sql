-- Kyu Stabilization Wave 2:
-- 1. Wave 1 integration fixes: provider_submissions nullable submitted_at on TURNED_IN without history,
--    and kyu_google_sync topics topicId/externalId compatibility
-- 2. Due-account academic sync scheduler, lease decoupling (leaseId + heartbeat), backoff & watermarks
-- 3. Canonical Google PDF knowledge reuse + per-account entitlement isolation & diagnostics

begin;

-- ============================================================================
-- 1. Wave 1 Integration Fixes (provider_submissions check constraint)
-- ============================================================================
do $$
declare r record;
begin
  for r in
    select c.conname
      from pg_constraint c
     where c.contype = 'c'
       and c.conrelid = 'public.provider_submissions'::regclass
       and pg_get_constraintdef(c.oid) like '%submitted_at%'
  loop
    execute format('alter table public.provider_submissions drop constraint %I', r.conname);
  end loop;
end $$;

-- ============================================================================
-- 2. Due-Account Sync Scheduler, Lease Decoupling, Backoff & Watermarks
-- ============================================================================
alter table public.connected_accounts
  add column if not exists next_sync_at timestamptz,
  add column if not exists consecutive_failures integer not null default 0,
  add column if not exists last_sync_trigger text,
  add column if not exists sync_watermark jsonb not null default '{}'::jsonb;

alter table public.connected_accounts
  drop constraint if exists connected_accounts_consecutive_failures_check;
alter table public.connected_accounts
  add constraint connected_accounts_consecutive_failures_check check (consecutive_failures >= 0);

alter table public.connected_accounts
  drop constraint if exists connected_accounts_last_sync_trigger_check;
alter table public.connected_accounts
  add constraint connected_accounts_last_sync_trigger_check
  check (last_sync_trigger is null or last_sync_trigger in ('oauth_callback', 'manual', 'scheduled'));

alter table public.connected_accounts
  drop constraint if exists connected_accounts_sync_watermark_check;
alter table public.connected_accounts
  add constraint connected_accounts_sync_watermark_check
  check (jsonb_typeof(sync_watermark) = 'object');

create index if not exists connected_accounts_due_sync_idx
  on public.connected_accounts (next_sync_at, last_attempt_at, id)
  where connection_status in ('connected', 'read_only');

alter table public.sync_runs
  add column if not exists trigger text not null default 'manual';

alter table public.sync_runs
  drop constraint if exists sync_runs_trigger_check;
alter table public.sync_runs
  add constraint sync_runs_trigger_check
  check (trigger in ('oauth_callback', 'manual', 'scheduled'));

alter table kyu_private.google_sync_leases
  add column if not exists lease_id uuid not null default gen_random_uuid();

alter table kyu_private.simulated_lms_sync_leases
  add column if not exists lease_id uuid not null default gen_random_uuid();

-- Updated Google Classroom sync RPC (topics topicId, null submitted_at honesty, leaseId decoupling, heartbeat, backoff).
create or replace function public.kyu_google_sync(p_action text, p_user_id uuid, p_account_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential kyu_private.google_connections%rowtype;
  account public.connected_accounts%rowtype;
  lease kyu_private.google_sync_leases%rowtype;
  run uuid;
  v_lease_id uuid;
  has_lease_id boolean;
  v_trigger text;
  v_lease_secs integer;
  v_new_expires timestamptz;
  v_err_code text;
  v_expire boolean;
  v_preserve boolean;
  v_next_sync timestamptz;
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
  v_topic_ext_id text;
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
  has_lease_id := p_action in ('heartbeat', 'finish', 'fail') and nullif(p_args->>'leaseId', '') is not null;

  select * into credential from kyu_private.google_connections where user_id = p_user_id for update;
  if not found or credential.account_id is distinct from p_account_id or credential.token_ciphertext is null then
    return case when has_lease_id then jsonb_build_object('rejected', 'RECONNECT_REQUIRED') else null end;
  end if;
  select * into account from public.connected_accounts
    where id = p_account_id and user_id = p_user_id and provider = 'google_classroom' for update;
  if not found or account.connection_status not in ('read_only', 'connected') then
    return case when has_lease_id then jsonb_build_object('rejected', 'RECONNECT_REQUIRED') else null end;
  end if;
  select * into lease from kyu_private.google_sync_leases where account_id = p_account_id for update;

  if p_action = 'begin' then
    if credential.version is distinct from (p_args->>'version')::uuid then return null; end if;
    v_trigger := coalesce(nullif(p_args->>'trigger', ''), 'manual');
    if v_trigger not in ('oauth_callback', 'manual', 'scheduled') then
      raise exception 'Invalid sync trigger' using errcode = '22023';
    end if;
    v_lease_secs := greatest(30, least(600, coalesce((p_args->>'leaseSeconds')::integer, 180)));
    if lease.expires_at > stamp then return jsonb_build_object('busy', true); end if;
    if lease.run_id is not null then
      update public.sync_runs set status = 'failed', error_code = 'INTERRUPTED', finished_at = stamp
        where id = lease.run_id and status = 'running';
    end if;
    insert into public.sync_runs(user_id, connected_account_id, provider, status, trigger)
      values (p_user_id, p_account_id, 'google_classroom', 'running', v_trigger) returning id into run;
    v_lease_id := gen_random_uuid();
    insert into kyu_private.google_sync_leases(account_id, user_id, run_id, credential_version, lease_id, expires_at)
      values (p_account_id, p_user_id, run, credential.version, v_lease_id, stamp + make_interval(secs => v_lease_secs))
      on conflict (account_id) do update set
        run_id = excluded.run_id, credential_version = excluded.credential_version,
        lease_id = excluded.lease_id, expires_at = excluded.expires_at;
    update public.connected_accounts
      set sync_state = 'syncing', last_sync_error = null, last_attempt_at = stamp, last_sync_trigger = v_trigger
      where id = p_account_id;
    return jsonb_build_object('runId', run, 'leaseId', v_lease_id);
  end if;

  if has_lease_id then
    if lease.run_id is null
       or lease.run_id is distinct from (p_args->>'runId')::uuid
       or lease.user_id is distinct from p_user_id
       or lease.lease_id is distinct from (p_args->>'leaseId')::uuid
       or lease.expires_at <= stamp then
      return jsonb_build_object('rejected', 'LEASE_EXPIRED');
    end if;
  else
    if lease.run_id is null
       or lease.run_id is distinct from (p_args->>'runId')::uuid
       or lease.user_id is distinct from p_user_id
       or lease.expires_at <= stamp
       or credential.version is distinct from lease.credential_version then
      return null;
    end if;
  end if;

  if p_action = 'heartbeat' then
    v_lease_secs := greatest(30, least(600, coalesce((p_args->>'leaseSeconds')::integer, 180)));
    v_new_expires := stamp + make_interval(secs => v_lease_secs);
    update kyu_private.google_sync_leases set expires_at = v_new_expires where account_id = p_account_id;
    return jsonb_build_object('ok', true, 'expiresAt', v_new_expires);
  end if;

  if p_action = 'fail' then
    v_err_code := left(coalesce(nullif(p_args->>'code', ''), 'PROVIDER_READ_FAILED'), 80);
    v_expire := coalesce((p_args->>'expireConnection')::boolean, false);
    v_preserve := coalesce((p_args->>'preserveFreshness')::boolean, false);
    v_next_sync := case when v_expire then null else (p_args->>'nextSyncAt')::timestamptz end;
    update public.sync_runs set status = 'failed', error_code = v_err_code, finished_at = stamp
      where id = lease.run_id;
    update public.connected_accounts set
      sync_state = 'failed',
      last_sync_error = v_err_code,
      consecutive_failures = consecutive_failures + 1,
      connection_status = case when v_expire then 'expired' else connection_status end,
      next_sync_at = case when v_expire then null when p_args ? 'nextSyncAt' then v_next_sync else next_sync_at end
      where id = p_account_id;
    if not v_preserve then
      update public.courses set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
      update public.academic_items set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
      update public.course_topics set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
    end if;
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

  for topic in select value from jsonb_array_elements(v_topics) loop
    v_topic_ext_id := coalesce(nullif(topic->>'topicId', ''), topic->>'externalId');
    if coalesce(topic->>'courseExternalId', '') !~ '^[A-Za-z0-9_-]+$'
       or coalesce(v_topic_ext_id, '') !~ '^[A-Za-z0-9_-]+$'
       or length(topic->>'courseExternalId') > 256
       or length(v_topic_ext_id) > 256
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
      p_user_id, course_uuid, p_account_id, 'google_classroom', v_topic_ext_id, trim(topic->>'name'),
      (topic->>'updatedAt')::timestamptz, topic, stamp, false
    )
    on conflict (connected_account_id, course_id, external_topic_id) do update set
      name = excluded.name,
      provider_updated_at = excluded.provider_updated_at,
      provider_metadata = excluded.provider_metadata,
      synced_at = excluded.synced_at,
      stale = false;
  end loop;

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
          when sub->>'state' in ('TURNED_IN', 'RETURNED') then (sub->>'submittedAt')::timestamptz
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
    last_sync_at = case when complete then stamp else last_sync_at end,
    consecutive_failures = 0,
    next_sync_at = coalesce((p_args->>'nextSyncAt')::timestamptz, stamp + interval '5 minutes'),
    last_sync_trigger = coalesce(nullif(p_args->>'trigger', ''), last_sync_trigger, 'manual'),
    sync_watermark = case when jsonb_typeof(p_args->'syncWatermark') = 'object' then sync_watermark || (p_args->'syncWatermark') else sync_watermark end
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

-- Updated Simulated LMS sync RPC (leaseId decoupling, heartbeat, backoff, watermark).
create or replace function public.kyu_simulated_lms_sync(p_action text, p_user_id uuid, p_account_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential kyu_private.simulated_lms_connections%rowtype;
  account public.connected_accounts%rowtype;
  lease kyu_private.simulated_lms_sync_leases%rowtype;
  run uuid;
  v_lease_id uuid;
  has_lease_id boolean;
  v_trigger text;
  v_lease_secs integer;
  v_new_expires timestamptz;
  v_err_code text;
  v_expire boolean;
  v_preserve boolean;
  v_next_sync timestamptz;
  course jsonb;
  item jsonb;
  sub jsonb;
  course_uuid uuid;
  item_uuid uuid;
  stamp timestamptz := clock_timestamp();
  course_count integer := 0;
  item_count integer := 0;
begin
  if p_user_id is null or p_account_id is null or jsonb_typeof(p_args) is distinct from 'object' then return null; end if;
  has_lease_id := p_action in ('heartbeat', 'finish', 'fail') and nullif(p_args->>'leaseId', '') is not null;

  select * into credential from kyu_private.simulated_lms_connections where user_id = p_user_id for update;
  if not found or credential.account_id is distinct from p_account_id or credential.token_ciphertext is null then
    return case when has_lease_id then jsonb_build_object('rejected', 'RECONNECT_REQUIRED') else null end;
  end if;
  select * into account from public.connected_accounts where id = p_account_id and user_id = p_user_id and provider = 'simulated_lms' for update;
  if not found or account.connection_status <> 'connected' then
    return case when has_lease_id then jsonb_build_object('rejected', 'RECONNECT_REQUIRED') else null end;
  end if;
  select * into lease from kyu_private.simulated_lms_sync_leases where account_id = p_account_id for update;

  if p_action = 'begin' then
    if credential.version is distinct from (p_args->>'version')::uuid then return null; end if;
    v_trigger := coalesce(nullif(p_args->>'trigger', ''), 'manual');
    if v_trigger not in ('oauth_callback', 'manual', 'scheduled') then
      raise exception 'Invalid sync trigger' using errcode = '22023';
    end if;
    v_lease_secs := greatest(30, least(600, coalesce((p_args->>'leaseSeconds')::integer, 180)));
    if lease.expires_at > stamp then return jsonb_build_object('busy', true); end if;
    if lease.run_id is not null then
      update public.sync_runs set status = 'failed', error_code = 'INTERRUPTED', finished_at = stamp
        where id = lease.run_id and status = 'running';
    end if;
    insert into public.sync_runs (user_id, connected_account_id, provider, status, trigger)
      values (p_user_id, p_account_id, 'simulated_lms', 'running', v_trigger) returning id into run;
    v_lease_id := gen_random_uuid();
    insert into kyu_private.simulated_lms_sync_leases (account_id, user_id, run_id, credential_version, lease_id, expires_at)
      values (p_account_id, p_user_id, run, credential.version, v_lease_id, stamp + make_interval(secs => v_lease_secs))
      on conflict (account_id) do update set
        run_id = excluded.run_id, credential_version = excluded.credential_version,
        lease_id = excluded.lease_id, expires_at = excluded.expires_at;
    update public.connected_accounts
      set sync_state = 'syncing', last_sync_error = null, last_attempt_at = stamp, last_sync_trigger = v_trigger
      where id = p_account_id;
    return jsonb_build_object('runId', run, 'leaseId', v_lease_id);
  end if;

  if has_lease_id then
    if lease.run_id is null
       or lease.run_id is distinct from (p_args->>'runId')::uuid
       or lease.user_id is distinct from p_user_id
       or lease.lease_id is distinct from (p_args->>'leaseId')::uuid
       or lease.expires_at <= stamp then
      return jsonb_build_object('rejected', 'LEASE_EXPIRED');
    end if;
  else
    if lease.run_id is null
       or lease.run_id is distinct from (p_args->>'runId')::uuid
       or lease.user_id is distinct from p_user_id
       or lease.expires_at <= stamp then
      return null;
    end if;
  end if;

  if p_action = 'heartbeat' then
    v_lease_secs := greatest(30, least(600, coalesce((p_args->>'leaseSeconds')::integer, 180)));
    v_new_expires := stamp + make_interval(secs => v_lease_secs);
    update kyu_private.simulated_lms_sync_leases set expires_at = v_new_expires where account_id = p_account_id;
    return jsonb_build_object('ok', true, 'expiresAt', v_new_expires);
  end if;

  if p_action = 'fail' then
    v_err_code := left(coalesce(nullif(p_args->>'code', ''), 'PROVIDER_READ_FAILED'), 80);
    v_expire := coalesce((p_args->>'expireConnection')::boolean, false);
    v_preserve := coalesce((p_args->>'preserveFreshness')::boolean, true);
    v_next_sync := case when v_expire then null else (p_args->>'nextSyncAt')::timestamptz end;
    update public.sync_runs set status = 'failed', error_code = v_err_code, finished_at = stamp where id = lease.run_id;
    update public.connected_accounts set
      sync_state = 'failed',
      last_sync_error = v_err_code,
      consecutive_failures = consecutive_failures + 1,
      connection_status = case when v_expire then 'expired' else connection_status end,
      next_sync_at = case when v_expire then null when p_args ? 'nextSyncAt' then v_next_sync else next_sync_at end
      where id = p_account_id;
    if not v_preserve then
      update public.courses set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
      update public.academic_items set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
    end if;
    delete from kyu_private.simulated_lms_sync_leases where account_id = p_account_id;
    return jsonb_build_object('status', 'failed');
  end if;

  if p_action <> 'finish' then return null; end if;
  if jsonb_typeof(p_args->'courses') is distinct from 'array' or jsonb_typeof(p_args->'items') is distinct from 'array'
     or jsonb_typeof(p_args->'submissions') is distinct from 'array' then raise exception 'Invalid sync batch' using errcode = '22023'; end if;
  if jsonb_array_length(p_args->'courses') > 1000 or jsonb_array_length(p_args->'items') > 10000 or octet_length(p_args::text) > 8000000 then
    raise exception 'Sync batch too large' using errcode = '22023';
  end if;
  update public.courses set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
  update public.academic_items set stale = true where connected_account_id = p_account_id and user_id = p_user_id;
  for course in select value from jsonb_array_elements(p_args->'courses') loop
    if coalesce(course->>'externalId', '') !~ '^[0-9a-f-]{36}$' or length(trim(coalesce(course->>'name', ''))) not between 1 and 200 then
      raise exception 'Invalid course' using errcode = '22023';
    end if;
    insert into public.courses (user_id, connected_account_id, provider, external_course_id, name, code, section, provider_metadata, synced_at, stale)
      values (p_user_id, p_account_id, 'simulated_lms', course->>'externalId', course->>'name', nullif(course->>'code', ''),
              nullif(course->>'section', ''), course - 'externalId', stamp, false)
      on conflict (connected_account_id, external_course_id) do update set name = excluded.name, code = excluded.code,
        section = excluded.section, provider_metadata = excluded.provider_metadata, synced_at = excluded.synced_at, stale = false;
    course_count := course_count + 1;
  end loop;
  for item in select value from jsonb_array_elements(p_args->'items') loop
    if coalesce(item->>'externalId', '') !~ '^(assignment|resource|announcement):[0-9a-f-]{36}$'
       or coalesce(item->>'type', '') not in ('assignment', 'resource', 'announcement')
       or length(trim(coalesce(item->>'title', ''))) not between 1 and 300 or length(coalesce(item->>'description', '')) > 10000 then
      raise exception 'Invalid item' using errcode = '22023';
    end if;
    select id into course_uuid from public.courses
     where connected_account_id = p_account_id and user_id = p_user_id and external_course_id = item->>'courseExternalId';
    if course_uuid is null then raise exception 'Course not in batch' using errcode = '22023'; end if;
    if item->>'sourceUrl' is not null and item->>'sourceUrl' !~ '^https://' then raise exception 'Invalid source URL' using errcode = '22023'; end if;
    insert into public.academic_items (user_id, course_id, connected_account_id, provider, external_id, type, title, description, due_at,
                                       source_url, provider_metadata, synced_at, stale, created_at)
      values (p_user_id, course_uuid, p_account_id, 'simulated_lms', item->>'externalId', item->>'type', item->>'title', coalesce(item->>'description', ''),
              (item->>'dueAt')::timestamptz, item->>'sourceUrl', coalesce(item->'metadata', '{}'::jsonb), stamp, false,
              coalesce((item->>'createdAt')::timestamptz, stamp))
      on conflict (connected_account_id, external_id) do update set title = excluded.title, description = excluded.description,
        due_at = excluded.due_at, source_url = excluded.source_url, provider_metadata = excluded.provider_metadata, synced_at = excluded.synced_at, stale = false
      returning id into item_uuid;
    insert into public.personal_task_states (user_id, item_id) values (p_user_id, item_uuid) on conflict do nothing;
    item_count := item_count + 1;
  end loop;
  for sub in select value from jsonb_array_elements(p_args->'submissions') loop
    if coalesce(sub->>'submissionId', '') !~ '^[0-9a-f-]{36}$' or coalesce(sub->>'state', '') not in ('assigned', 'turned_in', 'returned') then
      raise exception 'Invalid submission' using errcode = '22023';
    end if;
    select id into item_uuid from public.academic_items
     where connected_account_id = p_account_id and user_id = p_user_id and external_id = 'assignment:' || (sub->>'assignmentExternalId');
    if item_uuid is null then continue; end if;
    insert into public.provider_submissions (user_id, item_id, provider, provider_submission_id, official_state, last_verified_at,
                                             simulated_state, simulated_submission_id, simulated_feedback)
      values (p_user_id, item_uuid, 'simulated_lms', sub->>'submissionId', 'unknown', stamp, sub->>'state', sub->>'submissionId',
              case when jsonb_typeof(sub->'feedback') = 'object' then sub->'feedback' else null end)
      on conflict (item_id, user_id) do update set provider_submission_id = excluded.provider_submission_id, last_verified_at = excluded.last_verified_at,
        simulated_state = excluded.simulated_state, simulated_submission_id = excluded.simulated_submission_id,
        simulated_feedback = excluded.simulated_feedback,
        simulation_confirmed_at = case when excluded.simulated_state in ('turned_in', 'returned')
                                        and public.provider_submissions.simulated_submission_id = excluded.simulated_submission_id
                                       then public.provider_submissions.simulation_confirmed_at else null end;
  end loop;
  update public.sync_runs set status = 'succeeded', finished_at = stamp where id = lease.run_id;
  update public.connected_accounts set
    sync_state = 'succeeded',
    last_sync_error = null,
    last_sync_at = stamp,
    consecutive_failures = 0,
    next_sync_at = coalesce((p_args->>'nextSyncAt')::timestamptz, stamp + interval '5 minutes'),
    last_sync_trigger = coalesce(nullif(p_args->>'trigger', ''), last_sync_trigger, 'manual'),
    sync_watermark = case when jsonb_typeof(p_args->'syncWatermark') = 'object' then sync_watermark || (p_args->'syncWatermark') else sync_watermark end
    where id = p_account_id;
  delete from kyu_private.simulated_lms_sync_leases where account_id = p_account_id;
  return jsonb_build_object('status', 'succeeded', 'courseCount', course_count, 'itemCount', item_count, 'syncedAt', stamp);
end;
$$;
revoke all on function public.kyu_simulated_lms_sync(text, uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_simulated_lms_sync(text, uuid, uuid, jsonb) to service_role;

-- Due-account atomic claim RPC for background sync workers.
create or replace function public.kyu_sync_claim_due_account(
  p_worker_id text,
  p_lease_seconds integer default 180,
  p_providers text[] default array['google_classroom', 'simulated_lms']
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  stamp timestamptz := clock_timestamp();
  v_lease_secs integer := greatest(30, least(600, coalesce(p_lease_seconds, 180)));
  v_account public.connected_accounts%rowtype;
  v_cred_version uuid;
  v_run_id uuid;
  v_lease_id uuid;
begin
  if nullif(trim(coalesce(p_worker_id, '')), '') is null then
    raise exception 'Worker ID required' using errcode = '22023';
  end if;

  -- Reclaim expired leases on eligible accounts cleanly before claiming.
  update public.sync_runs sr set status = 'failed', error_code = 'INTERRUPTED', finished_at = stamp
    from kyu_private.google_sync_leases gl
    where gl.run_id = sr.id and gl.expires_at <= stamp and sr.status = 'running';
  delete from kyu_private.google_sync_leases where expires_at <= stamp;

  update public.sync_runs sr set status = 'failed', error_code = 'INTERRUPTED', finished_at = stamp
    from kyu_private.simulated_lms_sync_leases sl
    where sl.run_id = sr.id and sl.expires_at <= stamp and sr.status = 'running';
  delete from kyu_private.simulated_lms_sync_leases where expires_at <= stamp;

  select a.* into v_account
    from public.connected_accounts a
   where a.connection_status in ('connected', 'read_only')
     and a.provider = any(p_providers)
     and (a.next_sync_at is null or a.next_sync_at <= stamp)
     and not exists (
       select 1 from kyu_private.google_sync_leases gl
       where gl.account_id = a.id and gl.expires_at > stamp
     )
     and not exists (
       select 1 from kyu_private.simulated_lms_sync_leases sl
       where sl.account_id = a.id and sl.expires_at > stamp
     )
     and (
       (a.provider = 'google_classroom' and exists (
         select 1 from kyu_private.google_connections gc
         where gc.account_id = a.id and gc.user_id = a.user_id and gc.token_ciphertext is not null
       ))
       or (a.provider = 'simulated_lms' and exists (
         select 1 from kyu_private.simulated_lms_connections sc
         where sc.account_id = a.id and sc.user_id = a.user_id and sc.token_ciphertext is not null
       ))
     )
   order by coalesce(a.last_attempt_at, to_timestamp(0)) asc, a.next_sync_at asc nulls first, a.id asc
   limit 1
   for update of a skip locked;

  if not found then return null; end if;

  if v_account.provider = 'google_classroom' then
    select version into v_cred_version from kyu_private.google_connections
      where user_id = v_account.user_id and account_id = v_account.id for update;
  else
    select version into v_cred_version from kyu_private.simulated_lms_connections
      where user_id = v_account.user_id and account_id = v_account.id for update;
  end if;
  if v_cred_version is null then return null; end if;

  insert into public.sync_runs(user_id, connected_account_id, provider, status, trigger)
    values (v_account.user_id, v_account.id, v_account.provider, 'running', 'scheduled')
    returning id into v_run_id;

  v_lease_id := gen_random_uuid();
  if v_account.provider = 'google_classroom' then
    insert into kyu_private.google_sync_leases(account_id, user_id, run_id, credential_version, lease_id, expires_at)
      values (v_account.id, v_account.user_id, v_run_id, v_cred_version, v_lease_id, stamp + make_interval(secs => v_lease_secs))
      on conflict (account_id) do update set
        run_id = excluded.run_id, credential_version = excluded.credential_version,
        lease_id = excluded.lease_id, expires_at = excluded.expires_at;
  else
    insert into kyu_private.simulated_lms_sync_leases(account_id, user_id, run_id, credential_version, lease_id, expires_at)
      values (v_account.id, v_account.user_id, v_run_id, v_cred_version, v_lease_id, stamp + make_interval(secs => v_lease_secs))
      on conflict (account_id) do update set
        run_id = excluded.run_id, credential_version = excluded.credential_version,
        lease_id = excluded.lease_id, expires_at = excluded.expires_at;
  end if;

  update public.connected_accounts
    set sync_state = 'syncing', last_sync_error = null, last_attempt_at = stamp, last_sync_trigger = 'scheduled'
    where id = v_account.id;

  return jsonb_build_object(
    'accountId', v_account.id,
    'userId', v_account.user_id,
    'provider', v_account.provider,
    'runId', v_run_id,
    'leaseId', v_lease_id,
    'workerId', p_worker_id
  );
end;
$$;
revoke all on function public.kyu_sync_claim_due_account(text, integer, text[]) from public, anon, authenticated;
grant execute on function public.kyu_sync_claim_due_account(text, integer, text[]) to service_role;

-- ============================================================================
-- 3. Canonical Knowledge Reuse & Per-Account Entitlement
-- ============================================================================
do $wave2_knowledge$
begin
  if to_regclass('kyu_private.ai_material_sources') is not null then
    execute $knowledge_ddl$
alter table kyu_private.ai_material_sources
  add column if not exists external_file_id text;

with candidates as (
  select id, split_part(external_material, ':', 4) as fid,
         row_number() over (partition by provider, split_part(external_material, ':', 4), content_hash order by updated_at desc, id) as rn
  from kyu_private.ai_material_sources
  where provider = 'google_classroom'
    and external_file_id is null
    and content_hash is not null
    and external_material ~ '^[^:]+:(material|assignment):[^:]+:[^:]+$'
)
update kyu_private.ai_material_sources s
  set external_file_id = c.fid
  from candidates c
  where s.id = c.id and c.rn = 1
    and not exists (
      select 1 from kyu_private.ai_material_sources existing
      where existing.provider = 'google_classroom'
        and existing.external_file_id = c.fid
        and existing.content_hash = s.content_hash
        and existing.id <> s.id
    );

create unique index if not exists ai_sources_google_canonical_idx
  on kyu_private.ai_material_sources(provider, external_file_id, content_hash)
  where provider = 'google_classroom' and external_file_id is not null and content_hash is not null;

create index if not exists ai_sources_provider_hash_idx
  on kyu_private.ai_material_sources(provider, content_hash)
  where content_hash is not null;

alter table kyu_private.ai_active_spaces
  add column if not exists parser_version text not null default 'kyu-documents-v1',
  add column if not exists chunker_version text not null default 'kyu-structure-v1';

update kyu_private.ai_active_spaces sp
  set parser_version = coalesce(j.parser_version, sp.parser_version),
      chunker_version = coalesce(j.chunker_version, sp.chunker_version)
  from kyu_private.ai_ingestion_jobs j
  where j.id = sp.version_id;

alter table kyu_private.ai_google_materials
  add column if not exists post_kind text,
  add column if not exists post_id text,
  add column if not exists drive_file_id text,
  add column if not exists observed_hash text,
  add column if not exists failure_code text,
  add column if not exists last_verified_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table kyu_private.ai_google_materials
  drop constraint if exists ai_google_materials_observed_hash_check;
alter table kyu_private.ai_google_materials
  add constraint ai_google_materials_observed_hash_check
  check (observed_hash is null or observed_hash ~ '^[a-f0-9]{64}$');
$knowledge_ddl$;

    declare r record;
    begin
      for r in
        select c.conname
          from pg_constraint c
         where c.contype = 'c'
           and c.conrelid = 'kyu_private.ai_google_materials'::regclass
           and pg_get_constraintdef(c.oid) like '%access_state%'
      loop
        execute format('alter table kyu_private.ai_google_materials drop constraint %I', r.conname);
      end loop;
    end;

    execute $knowledge_ddl$
alter table kyu_private.ai_google_materials
  add constraint ai_google_materials_access_state_check
  check (access_state in ('discovered', 'awaiting_permission', 'permission_required', 'accessible', 'unsupported', 'inaccessible', 'superseded'));

update kyu_private.ai_google_materials m
  set post_kind = coalesce(m.post_kind, nullif(split_part(m.source_key, ':', 1), '')),
      post_id = coalesce(m.post_id, nullif(split_part(m.source_key, ':', 2), '')),
      drive_file_id = coalesce(m.drive_file_id, case when split_part(m.source_key, ':', 1) in ('material', 'assignment') then nullif(split_part(m.source_key, ':', 3), '') else null end),
      access_state = case when m.source_id is not null and m.access_state = 'permission_required' then 'accessible' else m.access_state end;

create or replace view kyu_private.ai_current_access as
select a.source_id, a.item_id, a.revision, a.access_state, i.user_id, i.course_id, i.connected_account_id
from kyu_private.ai_material_access a
join public.academic_items i on i.id = a.item_id and not i.stale
join public.connected_accounts ca on ca.id = i.connected_account_id and ca.user_id = i.user_id
  and ca.provider = i.provider and ca.connection_status = 'connected'
join public.courses c on c.id = i.course_id and c.user_id = i.user_id and c.connected_account_id = ca.id and not c.stale
union all
select s.id, m.item_id, s.revision, 'accessible'::text, c.user_id, c.id, a.id
from kyu_private.ai_google_materials m
join kyu_private.ai_material_sources s on s.id = m.source_id and s.provider = 'google_classroom'
join public.courses c on c.id = m.course_id
  and c.provider = s.provider and c.connected_account_id = m.account_id and not c.stale
join public.connected_accounts a on a.id = m.account_id and a.user_id = c.user_id
  and a.provider = c.provider and a.connection_status in ('connected', 'read_only')
where m.access_state = 'accessible'
  and m.source_id is not null
  and (m.observed_hash is null or m.observed_hash = s.content_hash);
revoke all on kyu_private.ai_current_access from public, anon, authenticated, service_role;

create or replace function kyu_private.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  item record;
  source kyu_private.ai_material_sources%rowtype;
  job kyu_private.ai_ingestion_jobs%rowtype;
  access record;
  revision_id text;
  account uuid;
  source_id_arg uuid;
  chunk jsonb;
  dimensions_arg integer;
  query_vector extensions.vector;
  keywords tsquery;
  chunk_vector extensions.vector;
  previous_version uuid;
  google_material jsonb;
  stamp timestamptz := clock_timestamp();
begin
  if p_action = 'rate' then
    perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 29017));
    delete from kyu_private.ai_usage_events where owner_id = p_owner and occurred_at < stamp - interval '15 minutes';
    if (select count(*) from kyu_private.ai_usage_events where owner_id = p_owner) >= 20 then return '{"allowed":false}'; end if;
    insert into kyu_private.ai_usage_events(owner_id) values (p_owner);
    return '{"allowed":true}';
  elsif p_action = 'discover' then
    account := (p_args->>'accountId')::uuid;
    for item in select i.id, i.title, i.provider, i.provider_metadata as meta, c.external_course_id as course_external
      from public.academic_items i join public.courses c on c.id = i.course_id and c.user_id = i.user_id and not c.stale
      join public.connected_accounts a on a.id = i.connected_account_id and a.user_id = i.user_id and a.connection_status = 'connected'
      where i.user_id = p_owner and i.connected_account_id = account and i.type = 'resource' and not i.stale
        and i.provider = 'simulated_lms' and a.provider = i.provider and c.connected_account_id = a.id
    loop
      if item.meta->>'materialId' is null or item.meta->>'mimeType' is null or
         coalesce(item.meta->>'version','') !~ '^[1-9][0-9]{0,8}$' then continue; end if;
      revision_id := coalesce(item.meta->>'sha256', 'metadata') || ':' || (item.meta->>'version');
      insert into kyu_private.ai_material_sources(provider, namespace, external_course, external_material, revision, provider_version, mime_type, title, content_hash)
      values (item.provider, p_args->>'namespace', item.course_external, item.meta->>'materialId', revision_id, (item.meta->>'version')::int,
              item.meta->>'mimeType', item.title, item.meta->>'sha256')
      on conflict (provider, namespace, external_course, external_material) do update set
        title = excluded.title, revision = excluded.revision, provider_version = excluded.provider_version,
        mime_type = excluded.mime_type, content_hash = excluded.content_hash, updated_at = stamp
        where ai_material_sources.provider_version <= excluded.provider_version
      returning * into source;
      if not found then
        select * into strict source from kyu_private.ai_material_sources
        where provider = item.provider and namespace = p_args->>'namespace'
          and external_course = item.course_external and external_material = item.meta->>'materialId';
      end if;
      insert into kyu_private.ai_material_access(source_id, item_id, revision, access_state)
      values (source.id, item.id, revision_id, case when source.content_hash is null then 'unsupported' else 'accessible' end)
      on conflict (item_id) do update set source_id = excluded.source_id, revision = excluded.revision, access_state = excluded.access_state;
      if not source.suppressed and source.revision = revision_id and source.content_hash is not null and not exists (
        select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = source.id and j.revision = revision_id
          and (j.status in ('queued','processing','failed') or j.id = source.active_index)
      ) then
        insert into kyu_private.ai_ingestion_jobs(source_id, revision) values (source.id, revision_id) on conflict do nothing;
      end if;
    end loop;
    return '{"ok":true}';
  elsif p_action = 'claim' then
    update kyu_private.ai_ingestion_jobs j set status = 'failed', failure = 'RETRY_LIMIT', lease_id = null, lease_expires = null
      where j.status = 'processing' and j.lease_expires <= stamp and j.attempts >= 3;
    select j.* into job from kyu_private.ai_ingestion_jobs j join kyu_private.ai_material_sources s on s.id = j.source_id
      where j.revision = s.revision and not s.suppressed and j.attempts < 3 and j.run_after <= stamp
        and (not p_args ? 'hashes' or (p_args->'hashes') ? s.content_hash)
        and (j.status = 'queued' or (j.status = 'processing' and j.lease_expires <= stamp))
        and exists (select 1 from kyu_private.ai_current_access a where a.source_id = s.id and a.revision = j.revision
          and a.access_state = 'accessible' and (not p_args ? 'ownerIds' or (p_args->'ownerIds') ? a.user_id::text))
      order by j.run_after, j.id limit 1 for update of j skip locked;
    if not found then return null; end if;
    update kyu_private.ai_ingestion_jobs set status = 'processing', attempts = attempts + 1,
      lease_id = gen_random_uuid(), lease_expires = stamp + interval '5 minutes' where id = job.id returning * into job;
    select * into source from kyu_private.ai_material_sources where id = job.source_id;
    select a.* into access from kyu_private.ai_current_access a where a.source_id = source.id and a.revision = job.revision
      and a.access_state = 'accessible' and (not p_args ? 'ownerIds' or (p_args->'ownerIds') ? a.user_id::text) order by a.item_id limit 1;
    if not found then return null; end if;
    return jsonb_build_object('jobId', job.id, 'leaseId', job.lease_id, 'ownerId', access.user_id,
      'itemId', access.item_id, 'accountId', access.connected_account_id, 'materialId', source.external_material,
      'provider', source.provider, 'hash', source.content_hash, 'mimeType', source.mime_type, 'operation', job.operation);
  elsif p_action = 'reuse_chunks' then
    return (select jsonb_build_object('parser', prior.parser_version, 'chunker', prior.chunker_version, 'chunks',
      (select jsonb_agg(jsonb_build_object('sequence',c.sequence,'location',c.location,'text',c.body,'tokenEstimate',c.token_estimate) order by c.sequence)
       from kyu_private.ai_document_chunks c where c.version_id = prior.id))
      from kyu_private.ai_ingestion_jobs j join kyu_private.ai_material_sources s on s.id = j.source_id
      join kyu_private.ai_ingestion_jobs prior on prior.id = s.active_index and prior.revision = j.revision
      join kyu_private.ai_current_access a on a.source_id = s.id and a.revision = j.revision
      where j.id = (p_args->>'jobId')::uuid and j.lease_id = (p_args->>'leaseId')::uuid
        and j.operation = 'reembed' and j.status = 'processing' and j.lease_expires > stamp
        and not s.suppressed and s.revision = j.revision and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible');
  elsif p_action in ('finish','fail') then
    select s.* into source from kyu_private.ai_material_sources s join kyu_private.ai_ingestion_jobs j on j.source_id = s.id
      where j.id = (p_args->>'jobId')::uuid for update of s;
    select * into job from kyu_private.ai_ingestion_jobs where id = (p_args->>'jobId')::uuid
      and lease_id = (p_args->>'leaseId')::uuid and status = 'processing' and lease_expires > stamp for update;
    if not found then return '{"accepted":false}'; end if;
    if source.suppressed or source.revision <> job.revision or not exists (
      select 1 from kyu_private.ai_current_access a where a.source_id = source.id and a.revision = job.revision
        and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
    ) then
      update kyu_private.ai_ingestion_jobs set status = 'removed', lease_id = null, lease_expires = null where id = job.id;
      return '{"accepted":false}';
    end if;
    if p_action = 'fail' then
      update kyu_private.ai_ingestion_jobs set status = case when attempts >= 3 or p_args->>'failure' in ('UNSUPPORTED','EMPTY','CORRUPT','NO_TEXT_LAYER','FILE_TOO_LARGE','EMBEDDING_AUTH','EMBEDDING_CONFIG','NOT_SYNTHETIC') then 'failed' else 'queued' end,
        failure = left(p_args->>'failure', 40), run_after = stamp + make_interval(secs =>
          case when p_args->>'failure' = 'EMBEDDING_RATE_LIMIT' then attempts * 120 else attempts * 30 end),
        lease_id = null, lease_expires = null where id = job.id;
      return '{"accepted":true}';
    end if;
    if jsonb_typeof(p_args->'chunks') <> 'array' or coalesce(jsonb_array_length(p_args->'chunks'), 0) not between 1 and 120
      or nullif(p_args->>'model','') is null or nullif(p_args->>'parser','') is null or nullif(p_args->>'chunker','') is null then
      raise exception 'INVALID_INDEX';
    end if;
    dimensions_arg := coalesce((p_args->>'dimensions')::integer, 384);
    if dimensions_arg not between 1 and 2048 then raise exception 'INVALID_INDEX_DIMENSIONS'; end if;
    select version_id into previous_version from kyu_private.ai_active_spaces
      where source_id = source.id and model = p_args->>'model' and dimensions = dimensions_arg;
    for chunk in select value from jsonb_array_elements(p_args->'chunks') loop
      chunk_vector := (chunk->>'vector')::extensions.vector;
      if extensions.vector_dims(chunk_vector) is distinct from dimensions_arg or extensions.vector_norm(chunk_vector) <= 0 then
        raise exception 'INVALID_CHUNK_VECTOR';
      end if;
      insert into kyu_private.ai_document_chunks(version_id, sequence, location, body, embedding, token_estimate, content_hash)
      values (job.id, (chunk->>'sequence')::int, chunk->'location', chunk->>'text', chunk_vector, (chunk->>'tokenEstimate')::int,
        encode(sha256(convert_to(chunk->>'text','UTF8')), 'hex'));
    end loop;
    update kyu_private.ai_ingestion_jobs set status = 'indexed', parser_version = p_args->>'parser',
      chunker_version = p_args->>'chunker', embedding_model = p_args->>'model', embedding_dimensions = dimensions_arg,
      embedding_prompt_tokens = (p_args->>'promptTokens')::int, processed_at = stamp, failure = null, lease_id = null, lease_expires = null where id = job.id;
    update kyu_private.ai_material_sources set active_index = job.id where id = source.id;
    insert into kyu_private.ai_active_spaces(source_id, model, dimensions, version_id, parser_version, chunker_version)
      values (source.id, p_args->>'model', dimensions_arg, job.id, p_args->>'parser', p_args->>'chunker')
      on conflict (source_id, model, dimensions) do update set
        version_id = excluded.version_id, parser_version = excluded.parser_version, chunker_version = excluded.chunker_version;
    delete from kyu_private.ai_document_chunks c where c.version_id = previous_version and c.version_id <> job.id;
    return '{"accepted":true}';
  elsif p_action = 'lookup' then
    return coalesce((select jsonb_agg(jsonb_build_object('sourceId',s.id,'itemId',a.item_id,'title',s.title,
      'provider',s.provider,'revision',s.revision,'status',case when s.suppressed then 'removed' when a.access_state <> 'accessible' then a.access_state
      when j.status = 'processing' then 'processing' when j.status = 'queued' then 'queued'
      when j.status = 'failed' then case when j.failure in ('UNSUPPORTED','EMPTY','CORRUPT','NO_TEXT_LAYER','FILE_TOO_LARGE') then 'unsupported' when j.failure = 'ACCESS_REQUIRED' then 'inaccessible' else 'retryable_failure' end
      when v.revision = s.revision then 'indexed' else 'discovered' end))
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      left join kyu_private.ai_ingestion_jobs v on v.id = s.active_index
      left join lateral (select status, failure from kyu_private.ai_ingestion_jobs j where j.source_id = s.id and j.revision = s.revision
        and j.status in ('failed','processing','queued') order by j.run_after desc limit 1) j on true
      where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid and s.provider = 'simulated_lms'), '[]');
  elsif p_action = 'retrieve' then
    dimensions_arg := coalesce((p_args->>'dimensions')::integer, 384);
    query_vector := (p_args->>'vector')::extensions.vector;
    if dimensions_arg not between 1 and 2048 or extensions.vector_dims(query_vector) is distinct from dimensions_arg or
      extensions.vector_norm(query_vector) <= 0 then raise exception 'INVALID_QUERY_VECTOR'; end if;
    select to_tsquery('english', string_agg(quote_literal(term), ' | ')) into keywords
    from unnest(tsvector_to_array(to_tsvector('english', left(p_args->>'query',1500)))) term;
    return coalesce((select jsonb_agg(to_jsonb(match)) from (
      select s.id as "sourceId", a.item_id as "itemId", a.course_id as "courseId", a.connected_account_id as "accountId",
        s.external_material as "materialId", s.content_hash as hash, s.mime_type as "mimeType", s.provider, s.title, c.location,
        c.body as snippet, s.revision, c.sequence,
        coalesce(ts_rank_cd(c.lexemes, keywords),0) +
          0.35 * (1 - distance.cosine) as score
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      join kyu_private.ai_active_spaces v on v.source_id = s.id and v.model = p_args->>'model' and v.dimensions = dimensions_arg
      join kyu_private.ai_ingestion_jobs j on j.id = v.version_id and j.revision = s.revision and j.status = 'indexed'
      join kyu_private.ai_document_chunks c on c.version_id = j.id
      cross join lateral (select case when extensions.vector_dims(c.embedding) = dimensions_arg then
        c.embedding operator(extensions.<=>) query_vector end as cosine) distance
      where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid and a.access_state = 'accessible'
        and a.revision = s.revision and not s.suppressed
        and (c.lexemes @@ keywords or
          distance.cosine < 0.66)
      order by score desc, s.id, c.sequence limit 5
    ) match), '[]');
  elsif p_action = 'admin_list' then
    return coalesce((select jsonb_agg(to_jsonb(entry)) from (
      select s.id, s.title, s.provider, s.external_course as course, s.revision, s.updated_at as "updatedAt",
        coalesce(j.status, case when s.suppressed then 'removed' else 'discovered' end) as status, j.failure,
        s.active_index as "indexVersion", v.embedding_model as model, v.embedding_dimensions as dimensions, v.processed_at as "processedAt",
        (select count(*) from kyu_private.ai_document_chunks c where c.version_id = s.active_index) as chunks
      from kyu_private.ai_material_sources s
      left join kyu_private.ai_ingestion_jobs v on v.id = s.active_index
      left join lateral (select status, failure from kyu_private.ai_ingestion_jobs j where j.source_id = s.id
        order by j.run_after desc limit 1) j on true
      order by s.updated_at desc limit 200
    ) entry), '[]');
  elsif p_action = 'citation' then
    return (select jsonb_build_object('accountId',a.connected_account_id,'materialId',s.external_material,
      'hash',s.content_hash,'mimeType',s.mime_type,'title',s.title)
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision
      where a.user_id = p_owner and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
        and a.revision = s.revision and not s.suppressed and s.provider = 'simulated_lms');
  elsif p_action in ('retry','reprocess','rechunk','reembed','suppress','delete') then
    source_id_arg := (p_args->>'sourceId')::uuid;
    select * into source from kyu_private.ai_material_sources where id = source_id_arg for update;
    if not found then return '{"accepted":false}'; end if;
    if p_action in ('suppress','delete') then
      update kyu_private.ai_material_sources set suppressed = true, active_index = null where id = source.id;
      delete from kyu_private.ai_active_spaces where source_id = source.id;
      update kyu_private.ai_ingestion_jobs set status = 'removed', lease_id = null, lease_expires = null where source_id = source.id;
      if p_action = 'delete' then
        delete from kyu_private.ai_document_chunks where version_id in (select id from kyu_private.ai_ingestion_jobs where source_id = source.id);
      end if;
    elsif not source.suppressed and source.content_hash is not null then
      if p_action = 'retry' and not exists (select 1 from kyu_private.ai_ingestion_jobs j
        where j.source_id=source.id and j.revision=source.revision and j.status='failed') then return '{"accepted":false}'; end if;
      insert into kyu_private.ai_ingestion_jobs(source_id, revision, operation)
        values (source.id, source.revision,
          case when p_action = 'retry' then coalesce((select j.operation from kyu_private.ai_ingestion_jobs j
            where j.source_id=source.id and j.revision=source.revision and j.status='failed' order by run_after desc limit 1),'reprocess')
          else p_action end) on conflict do nothing;
    else return '{"accepted":false}';
    end if;
    return '{"accepted":true}';
  end if;
  raise exception 'INVALID_KNOWLEDGE_ACTION';
end;
$fn$;
revoke all on function kyu_private.kyu_ai_knowledge(text, uuid, jsonb) from public, anon, authenticated, service_role;

create or replace function public.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $fn$
declare
  account uuid;
  material record;
  external_key text;
  scoped_provider text;
  source uuid;
  has_2048 boolean;
  has_active_idx boolean;
  v_post_kind text;
  v_post_id text;
  v_drive_file_id text;
  v_hash text;
  v_raw_state text;
  v_access_state text;
  v_rev_state text;
  v_rev_count integer;
  lease record;
  result jsonb;
  keywords tsquery;
  stamp timestamptz := clock_timestamp();
begin
  if p_action in ('begin_google_discovery', 'discover_google') then
    account := (p_args->>'accountId')::uuid;
    perform 1 from public.connected_accounts a where a.id = account and a.user_id = p_owner
      and a.provider = 'google_classroom' and a.connection_status in ('connected', 'read_only') for update;
    if not found then return '{"accepted":false}'; end if;

    if p_action = 'begin_google_discovery' then
      insert into kyu_private.ai_google_discovery_scans(account_id, scan_id) values (account, gen_random_uuid())
      on conflict (account_id) do update set scan_id = excluded.scan_id
      returning jsonb_build_object('scanId', scan_id) into result;
      return result;
    end if;

    if exists (select 1 from kyu_private.ai_google_discovery_scans d
      where d.account_id = account and d.scan_id::text is distinct from p_args->>'scanId') then
      return '{"accepted":false}';
    end if;

    if jsonb_typeof(p_args->'materials') = 'array' and jsonb_array_length(p_args->'materials') > 1000 then
      raise exception 'MATERIAL_LIMIT';
    end if;

    for material in
      select c.id as course_id, c.external_course_id, entry as data
      from jsonb_array_elements(coalesce(p_args->'materials', '[]'::jsonb)) entry
      join public.courses c on c.external_course_id = entry->>'courseId' and c.connected_account_id = account
        and c.user_id = p_owner and c.provider = 'google_classroom' and not c.stale
      where entry->>'key' ~ '^(assignment|material|announcement):[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}$'
        and coalesce(entry->>'defer', 'false') <> 'true'
    loop
      source := null;
      v_post_kind := split_part(material.data->>'key', ':', 1);
      v_post_id := split_part(material.data->>'key', ':', 2);
      v_drive_file_id := coalesce(nullif(material.data->>'driveFileId', ''), split_part(material.data->>'key', ':', 3));
      v_hash := nullif(material.data->>'hash', '');
      v_raw_state := coalesce(nullif(material.data->>'state', ''), 'discovered');
      external_key := material.external_course_id || ':' || (material.data->>'key');

      if v_post_kind in ('material', 'assignment')
         and v_hash ~ '^[a-f0-9]{64}$'
         and v_raw_state not in ('unsupported', 'inaccessible', 'superseded') then
        has_2048 := false;
        has_active_idx := false;

        select s.id, (v.version_id is not null), (s.active_index is not null)
          into source, has_2048, has_active_idx
        from kyu_private.ai_material_sources s
        left join kyu_private.ai_active_spaces v
          on v.source_id = s.id and v.model = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048' and v.dimensions = 2048
        where s.provider = 'google_classroom'
          and not s.suppressed
          and (
            (s.external_file_id = v_drive_file_id and s.content_hash = v_hash)
            or (s.content_hash = v_hash and v.version_id is not null)
            or (s.content_hash = v_hash and s.active_index is not null)
          )
        order by (v.version_id is not null) desc,
                 (s.external_file_id = v_drive_file_id) desc,
                 (s.active_index is not null) desc,
                 s.updated_at desc
        limit 1;

        if source is not null then
          update kyu_private.ai_material_sources s
            set external_file_id = v_drive_file_id,
                title = coalesce(nullif(left(material.data->>'title', 300), ''), s.title)
          where s.id = source
            and s.external_file_id is null
            and not exists (
              select 1 from kyu_private.ai_material_sources other_s
              where other_s.provider = 'google_classroom'
                and other_s.external_file_id = v_drive_file_id
                and other_s.content_hash = v_hash
                and other_s.id <> source
            );
          if not has_2048 and not has_active_idx then
            insert into kyu_private.ai_ingestion_jobs(source_id, revision)
            select source, v_hash where not exists (
              select 1 from kyu_private.ai_ingestion_jobs j
              where j.source_id = source and j.revision = v_hash
                and j.status in ('queued', 'processing', 'indexed')
            ) on conflict do nothing;
          end if;
        else
          insert into kyu_private.ai_material_sources(
            provider, namespace, external_course, external_material, external_file_id,
            revision, provider_version, mime_type, title, content_hash
          ) values (
            'google_classroom', v_hash, material.external_course_id, external_key, v_drive_file_id,
            v_hash, 1, 'application/pdf', left(coalesce(nullif(material.data->>'title', ''), 'Course PDF'), 300), v_hash
          )
          on conflict (provider, external_file_id, content_hash)
            where provider = 'google_classroom' and external_file_id is not null and content_hash is not null
          do update set title = excluded.title
          returning id into source;

          insert into kyu_private.ai_ingestion_jobs(source_id, revision)
          select source, v_hash where not exists (
            select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = source and j.revision = v_hash
          ) on conflict do nothing;
        end if;
        v_access_state := 'accessible';
      else
        source := null;
        v_access_state := case
          when v_raw_state in ('discovered', 'awaiting_permission', 'permission_required', 'unsupported', 'inaccessible', 'superseded')
          then v_raw_state
          else 'awaiting_permission'
        end;
      end if;

      insert into kyu_private.ai_google_materials as m (
        account_id, course_id, source_key, title, source_url, access_state, source_id,
        post_kind, post_id, drive_file_id, observed_hash, failure_code, last_verified_at, updated_at
      ) values (
        account, material.course_id, material.data->>'key', left(coalesce(material.data->>'title', 'Course material'), 300),
        material.data->>'url', v_access_state, source,
        v_post_kind, v_post_id, case when v_post_kind in ('material', 'assignment') then v_drive_file_id else null end,
        case when v_hash ~ '^[a-f0-9]{64}$' then v_hash else null end,
        nullif(material.data->>'failureCode', ''),
        case when v_access_state = 'accessible' then stamp else null end,
        stamp
      )
      on conflict (account_id, course_id, source_key) do update set
        title = excluded.title,
        source_url = excluded.source_url,
        access_state = excluded.access_state,
        source_id = excluded.source_id,
        post_kind = excluded.post_kind,
        post_id = excluded.post_id,
        drive_file_id = excluded.drive_file_id,
        observed_hash = coalesce(excluded.observed_hash, m.observed_hash),
        failure_code = excluded.failure_code,
        last_verified_at = coalesce(excluded.last_verified_at, m.last_verified_at),
        updated_at = stamp;
    end loop;

    update kyu_private.ai_google_materials m
      set access_state = 'inaccessible', source_id = null, failure_code = 'REMOVED_FROM_COURSE', updated_at = stamp
      from public.courses c
     where m.account_id = account and m.course_id = c.id and c.user_id = p_owner
       and (p_args->'completed') @> jsonb_build_array(jsonb_build_object('courseId', c.external_course_id, 'kind', split_part(m.source_key, ':', 1)))
       and not exists (
         select 1 from jsonb_array_elements(coalesce(p_args->'materials', '[]'::jsonb)) entry
         where entry->>'courseId' = c.external_course_id and entry->>'key' = m.source_key
       );

    return '{"accepted":true}';

  elsif p_action in ('claim_google', 'claim_coursebridge_pdf') then
    scoped_provider := case p_action when 'claim_google' then 'google_classroom' else 'simulated_lms' end;
    update kyu_private.ai_ingestion_jobs j set status = 'failed', failure = 'RETRY_LIMIT', lease_id = null, lease_expires = null
    from kyu_private.ai_material_sources s where j.source_id = s.id and s.provider = scoped_provider
      and j.status = 'processing' and j.lease_expires <= stamp and j.attempts >= 3;

    select j.id as job_id, a.user_id, a.item_id, a.connected_account_id, s.external_material,
           c.external_course_id as external_course, s.content_hash, s.mime_type, j.operation,
           coalesce(m.drive_file_id, s.external_file_id) as drive_file_id,
           m.post_kind, m.post_id, m.source_key
      into lease
    from kyu_private.ai_ingestion_jobs j
    join kyu_private.ai_material_sources s on s.id = j.source_id and s.revision = j.revision
    join kyu_private.ai_current_access a on a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
    join public.courses c on c.id = a.course_id
    left join kyu_private.ai_google_materials m on m.item_id = a.item_id
    where s.provider = scoped_provider and s.mime_type = 'application/pdf'
      and not s.suppressed and j.run_after <= stamp and j.attempts < 3
      and (not (p_args ? 'ownerIds') or p_args->'ownerIds' is null or (p_args->'ownerIds') ? a.user_id::text)
      and (not (p_args ? 'courseIds') or p_args->'courseIds' is null or (p_args->'courseIds') ? c.external_course_id or (p_args->'courseIds') ? s.external_course)
      and (j.status = 'queued' or (j.status = 'processing' and j.lease_expires <= stamp))
    order by j.run_after, j.id, a.item_id limit 1 for update of j skip locked;

    if not found then return null; end if;

    update kyu_private.ai_ingestion_jobs set status = 'processing', attempts = attempts + 1,
      lease_id = gen_random_uuid(), lease_expires = stamp + interval '5 minutes' where id = lease.job_id
    returning jsonb_build_object(
      'jobId', id, 'leaseId', lease_id, 'ownerId', lease.user_id, 'itemId', lease.item_id,
      'accountId', lease.connected_account_id, 'materialId', lease.external_material,
      'provider', scoped_provider, 'externalCourse', lease.external_course,
      'hash', lease.content_hash, 'mimeType', lease.mime_type, 'operation', lease.operation,
      'driveFileId', lease.drive_file_id, 'postKind', lease.post_kind, 'postId', lease.post_id,
      'sourceKey', lease.source_key
    ) into result;
    return result;

  elsif p_action = 'revoke_google_access' then
    v_rev_state := coalesce(nullif(p_args->>'state', ''), 'inaccessible');
    if v_rev_state not in ('inaccessible', 'awaiting_permission', 'permission_required', 'superseded', 'unsupported') then
      raise exception 'INVALID_REVOCATION_STATE';
    end if;
    if nullif(p_args->>'itemId', '') is null and nullif(p_args->>'sourceKey', '') is null then
      raise exception 'REVOCATION_TARGET_REQUIRED';
    end if;
    update kyu_private.ai_google_materials m
      set access_state = v_rev_state,
          source_id = null,
          failure_code = nullif(p_args->>'failureCode', ''),
          updated_at = stamp
      from public.courses c
     where m.course_id = c.id
       and c.user_id = p_owner
       and (nullif(p_args->>'accountId', '') is null or m.account_id = (p_args->>'accountId')::uuid)
       and (nullif(p_args->>'itemId', '') is null or m.item_id = (p_args->>'itemId')::uuid)
       and (nullif(p_args->>'sourceKey', '') is null or m.source_key = p_args->>'sourceKey');
    get diagnostics v_rev_count = row_count;
    return jsonb_build_object('revoked', v_rev_count);

  elsif p_action = 'citation' then
    select jsonb_build_object(
      'accountId', a.connected_account_id,
      'materialId', s.external_material,
      'provider', s.provider,
      'hash', s.content_hash,
      'mimeType', s.mime_type,
      'title', coalesce(m.title, s.title),
      'externalCourse', c.external_course_id,
      'driveFileId', coalesce(m.drive_file_id, s.external_file_id),
      'postKind', m.post_kind,
      'postId', m.post_id,
      'sourceKey', m.source_key
    ) into result
    from kyu_private.ai_current_access a
    join kyu_private.ai_material_sources s on s.id = a.source_id
    join public.courses c on c.id = a.course_id
    join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.status = 'indexed'
    left join kyu_private.ai_google_materials m on m.item_id = a.item_id
    where a.user_id = p_owner and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
      and a.revision = s.revision and not s.suppressed;
    if found then return result; end if;
    return null;

  elsif p_action = 'lookup' then
    return coalesce(kyu_private.kyu_ai_knowledge('lookup', p_owner, p_args), '[]'::jsonb) ||
      coalesce((select jsonb_agg(jsonb_build_object(
        'sourceId', coalesce(s.id::text, m.source_key),
        'sourceKey', m.source_key,
        'itemId', case when m.access_state = 'accessible' and m.source_id is not null then m.item_id else null end,
        'title', m.title,
        'url', m.source_url,
        'provider', 'google_classroom',
        'driveFileId', coalesce(m.drive_file_id, s.external_file_id),
        'postKind', m.post_kind,
        'postId', m.post_id,
        'failureCode', coalesce(m.failure_code, j.failure),
        'status', case
          when m.access_state in ('awaiting_permission', 'permission_required') then 'awaiting_permission'
          when m.access_state in ('unsupported', 'superseded', 'inaccessible') then m.access_state
          when m.source_id is null then 'discovered'
          when s.suppressed then 'removed'
          when j.status in ('queued', 'processing') then j.status
          when v.status = 'indexed' and v.revision = s.revision then 'indexed'
          when j.status = 'failed' then
            case
              when j.failure in ('UNSUPPORTED', 'EMPTY', 'CORRUPT', 'NO_TEXT_LAYER', 'FILE_TOO_LARGE') then 'unsupported'
              when j.failure = 'ACCESS_REQUIRED' then 'inaccessible'
              else 'retryable_failure'
            end
          else 'discovered'
        end
      ) order by m.source_key)
      from kyu_private.ai_google_materials m
      join public.connected_accounts a on a.id = m.account_id and a.user_id = p_owner and a.connection_status in ('connected', 'read_only')
      join public.courses c on c.id = m.course_id and c.user_id = p_owner and not c.stale
      left join kyu_private.ai_material_sources s on s.id = m.source_id
      left join kyu_private.ai_active_spaces sp on sp.source_id = s.id
        and sp.model = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048' and sp.dimensions = 2048
      left join kyu_private.ai_ingestion_jobs v on v.id = coalesce(sp.version_id, s.active_index)
      left join lateral (
        select status, failure from kyu_private.ai_ingestion_jobs j
        where j.source_id = s.id and j.revision = s.revision and j.status in ('failed', 'processing', 'queued')
        order by j.run_after desc limit 1
      ) j on true
      where m.course_id = (p_args->>'courseId')::uuid), '[]'::jsonb);

  elsif p_action = 'course_diagnostics' then
    select jsonb_build_object(
      'connectionStatus', a.connection_status,
      'scopes', to_jsonb(a.scopes),
      'courseStale', c.stale,
      'counts', (
        with entries as (
          select entry->>'status' as st
          from jsonb_array_elements(public.kyu_ai_knowledge('lookup', p_owner, p_args)) entry
        )
        select jsonb_build_object(
          'indexed', count(*) filter (where st = 'indexed'),
          'queued', count(*) filter (where st in ('queued', 'discovered')),
          'processing', count(*) filter (where st = 'processing'),
          'awaitingPermission', count(*) filter (where st in ('awaiting_permission', 'permission_required')),
          'retryableFailure', count(*) filter (where st = 'retryable_failure'),
          'unsupported', count(*) filter (where st = 'unsupported'),
          'inaccessible', count(*) filter (where st in ('inaccessible', 'removed')),
          'superseded', count(*) filter (where st = 'superseded')
        ) from entries
      )
    ) into result
    from public.courses c
    join public.connected_accounts a on a.id = c.connected_account_id and a.user_id = c.user_id
    where c.id = (p_args->>'courseId')::uuid and c.user_id = p_owner;
    return result;

  elsif p_action = 'retrieve_lexical' then
    select to_tsquery('english', string_agg(quote_literal(term), ' | ')) into keywords
    from unnest(tsvector_to_array(to_tsvector('english', left(p_args->>'query', 1500)))) term;
    return coalesce((select jsonb_agg(to_jsonb(match) order by match.score desc, match."sourceId", match.sequence)
      from (
        select s.id as "sourceId", a.item_id as "itemId", a.connected_account_id as "accountId",
          s.external_material as "materialId", s.content_hash as hash, s.mime_type as "mimeType", s.provider,
          coalesce(crs.external_course_id, s.external_course) as "externalCourse",
          coalesce(m.drive_file_id, s.external_file_id) as "driveFileId",
          m.post_kind as "postKind", m.post_id as "postId", m.source_key as "sourceKey",
          coalesce(m.title, s.title) as title, c.location, c.body as snippet, c.sequence,
          ts_rank_cd(c.lexemes, keywords) as score
        from kyu_private.ai_current_access a
        join kyu_private.ai_material_sources s on s.id = a.source_id and s.revision = a.revision and not s.suppressed
        join public.courses crs on crs.id = a.course_id
        join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.status = 'indexed'
        join kyu_private.ai_document_chunks c on c.version_id = j.id
        left join kyu_private.ai_google_materials m on m.item_id = a.item_id
        where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid
          and a.access_state = 'accessible' and c.lexemes @@ keywords
        order by score desc, s.id, c.sequence limit 5
      ) match), '[]');

  elsif p_action = 'enqueue_embedding_space' then
    if p_owner is not null or not coalesce((
      p_args->>'model' = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048'
      and p_args->>'dimensions' = '2048'
      and p_args->>'provider' in ('google_classroom', 'simulated_lms')
    ), false) then raise exception 'INVALID_EMBEDDING_BACKFILL'; end if;
    with eligible as (
      select s.id, s.revision, s.active_index
      from kyu_private.ai_material_sources s
      where s.provider = p_args->>'provider' and s.mime_type = 'application/pdf' and not s.suppressed
        and (
          not (p_args ? 'courseIds') or p_args->'courseIds' is null
          or (p_args->'courseIds') ? s.external_course
          or (s.provider = 'simulated_lms' and (p_args->'hashes') ? s.content_hash)
          or exists (
            select 1 from kyu_private.ai_current_access a
            join public.courses crs on crs.id = a.course_id
            where a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
              and (p_args->'courseIds') ? crs.external_course_id
          )
        )
        and exists (
          select 1 from kyu_private.ai_current_access a
          where a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
            and (not (p_args ? 'ownerIds') or p_args->'ownerIds' is null or (p_args->'ownerIds') ? a.user_id::text)
        )
    ), pending as (
      select e.* from eligible e where not exists (
        select 1 from kyu_private.ai_active_spaces v join kyu_private.ai_ingestion_jobs j on j.id = v.version_id
        where v.source_id = e.id and v.model = p_args->>'model' and v.dimensions = 2048
          and j.revision = e.revision and j.status = 'indexed')
    ), queued as (
      insert into kyu_private.ai_ingestion_jobs(source_id, revision, operation)
      select id, revision, case when active_index is not null then 'reembed' else 'reprocess' end
      from pending where active_index is not null or exists (
        select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = pending.id and j.revision = pending.revision
          and j.status = 'failed' and j.failure in ('EMBEDDING_UNAVAILABLE','EMBEDDING_REJECTED','EMBEDDING_AUTH','EMBEDDING_RATE_LIMIT'))
      on conflict do nothing returning id
    )
    select jsonb_build_object('eligible', (select count(*) from eligible), 'pending', (select count(*) from pending),
      'queued', (select count(*) from queued)) into result;
    return result;

  elsif p_action = 'retrieve' then
    return coalesce((
      select jsonb_agg(
        entry || jsonb_build_object(
          'externalCourse', coalesce(crs.external_course_id, s.external_course),
          'driveFileId', coalesce(m.drive_file_id, s.external_file_id),
          'postKind', m.post_kind,
          'postId', m.post_id,
          'sourceKey', m.source_key
        )
        order by ordering
      )
      from jsonb_array_elements(kyu_private.kyu_ai_knowledge(p_action, p_owner, p_args)) with ordinality rows(entry, ordering)
      join kyu_private.ai_material_sources s on s.id = (entry->>'sourceId')::uuid
      left join public.courses crs on crs.id = (entry->>'courseId')::uuid
      left join kyu_private.ai_google_materials m on m.item_id = (entry->>'itemId')::uuid
    ), '[]');
  end if;

  return kyu_private.kyu_ai_knowledge(p_action, p_owner, p_args);
end;
$fn$;
revoke all on function public.kyu_ai_knowledge(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_ai_knowledge(text, uuid, jsonb) to service_role;
$knowledge_ddl$;
  end if;
end $wave2_knowledge$;

commit;
