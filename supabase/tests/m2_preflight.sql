begin read only;
select jsonb_build_object(
 'project_scope','Kyu cfabhdbbbwutzgjuplps',
 'state_counts',(select coalesce(jsonb_object_agg(progress,n),'{}'::jsonb) from (select progress,count(*) n from public.personal_task_states group by progress) x),
 'legacy_rows',(select count(*) from public.personal_task_states where progress='in_progress'),
 'personal_tasks',(select count(*) from public.academic_items where provider='personal' and type='personal_task'),
 'missing_personal_states',(select count(*) from public.academic_items a left join public.personal_task_states s on s.item_id=a.id and s.user_id=a.user_id where a.provider='personal' and a.type='personal_task' and s.item_id is null),
 'invalid_completion_rows',(select count(*) from public.personal_task_states where (progress='done') is distinct from (completed_at is not null)),
 'courses',(select count(*) from public.courses),
 'constraints',(select jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'name',conname,'definition',pg_get_constraintdef(oid)) order by conname) from pg_constraint where conrelid in ('public.personal_task_states'::regclass,'public.academic_items'::regclass)),
 'policies',(select jsonb_agg(jsonb_build_object('table',tablename,'policy',policyname,'command',cmd)) from pg_policies where schemaname='public' and tablename in ('academic_items','personal_task_states','courses')),
 'views_using_states',(select coalesce(jsonb_agg(jsonb_build_object('schema',view_schema,'view',view_name)),'[]'::jsonb) from information_schema.view_table_usage where table_schema='public' and table_name='personal_task_states'),
 'migration_history',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations)
) as preflight;
rollback;
