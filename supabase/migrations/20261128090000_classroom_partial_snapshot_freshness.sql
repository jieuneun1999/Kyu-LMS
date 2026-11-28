begin;

-- Google sync marks each missing or unrefreshed row stale before restoring freshness
-- for every successful course/item. A parallel resource failure must not override that.
create or replace function public.m3a_academic_snapshot()
returns jsonb language sql stable security invoker set search_path = '' as $$
select jsonb_build_object(
  'tasks', public.m2_list_personal_tasks(),
  'courses', coalesce((select jsonb_agg(jsonb_build_object(
    'id', c.id, 'name', c.name, 'code', c.code, 'provider', c.provider, 'provider_metadata', c.provider_metadata, 'synced_at', c.synced_at,
    'stale', c.stale or a.connection_status not in ('read_only','connected') or a.sync_state = 'failed'
      or (c.provider <> 'google_classroom' and a.sync_state = 'partial')) order by c.id)
    from public.courses c join public.connected_accounts a on a.id = c.connected_account_id and a.user_id = c.user_id where c.user_id = auth.uid()), '[]'::jsonb),
  'providerItems', coalesce((select jsonb_agg(jsonb_build_object(
    'id', i.id, 'course_id', i.course_id, 'title', i.title, 'description', i.description, 'due_at', i.due_at, 'source_url', i.source_url,
    'created_at', i.created_at, 'updated_at', i.updated_at, 'provider_metadata', i.provider_metadata, 'synced_at', i.synced_at,
    'stale', i.stale or a.connection_status not in ('read_only','connected') or a.sync_state = 'failed'
      or (i.provider <> 'google_classroom' and a.sync_state = 'partial'),
    'progress', s.progress, 'priority', s.priority, 'completed_at', s.completed_at, 'version', s.progress_version,
    'provider', i.provider, 'type', i.type,
    'simulated', case when i.provider = 'simulated_lms' then (
      select jsonb_build_object('state', p.simulated_state, 'submissionId', p.simulated_submission_id, 'confirmedAt', p.simulation_confirmed_at,
                                'feedback', p.simulated_feedback, 'verifiedAt', p.last_verified_at, 'officialState', p.official_state)
        from public.provider_submissions p where p.item_id = i.id and p.user_id = i.user_id) end) order by i.id)
    from public.academic_items i join public.connected_accounts a on a.id = i.connected_account_id and a.user_id = i.user_id
    join public.personal_task_states s on s.item_id = i.id and s.user_id = i.user_id
    where i.user_id = auth.uid() and i.provider in ('google_classroom', 'simulated_lms')), '[]'::jsonb),
  'providerReady', true);
$$;

commit;
