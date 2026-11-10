begin read only;
select jsonb_build_object(
 'migration_history',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations),
 'm2_ledger_matches',(select count(*)=1 and bool_and(name='m2_personal_tasks') from supabase_migrations.schema_migrations where version='20261110120000'),
 'progress_constraint',(select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.personal_task_states'::regclass and conname='personal_task_states_progress_check'),
 'completion_constraint',(select pg_get_constraintdef(oid) from pg_constraint where conrelid='public.personal_task_states'::regclass and conname='personal_task_completion_check'),
 'new_relation_rls',(select relrowsecurity from pg_class where oid='public.personal_task_courses'::regclass),
 'public_tables_all_rls',(select bool_and(rowsecurity) from pg_tables where schemaname='public'),
 'functions',(select jsonb_agg(jsonb_build_object('name',p.proname,'security_definer',p.prosecdef,'anon_execute',has_function_privilege('anon',p.oid,'execute'),'authenticated_execute',has_function_privilege('authenticated',p.oid,'execute'),'settings',p.proconfig)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('m2_task_json','m2_list_personal_tasks','m2_validate_task','m2_create_personal_task','m2_update_personal_task','m2_set_personal_progress','m2_delete_personal_task')),
 'academic_items',(select count(*) from public.academic_items),
 'personal_states',(select count(*) from public.personal_task_states),
 'course_links',(select count(*) from public.personal_task_courses),
 'legacy_progress_rows',(select count(*) from public.personal_task_states where progress='in_progress')
) as readback;
rollback;
