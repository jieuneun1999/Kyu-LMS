select jsonb_build_object(
  'database', current_database(),
  'postgres_version', current_setting('server_version'),
  'coursebridge_schema', exists(select 1 from pg_namespace where nspname='coursebridge'),
  'coursebridge_tables', (select count(*) from information_schema.tables where table_schema='coursebridge'),
  'coursebridge_roles', (select coalesce(jsonb_agg(jsonb_build_object('name',rolname,'login',rolcanlogin,'inherit',rolinherit,'superuser',rolsuper,'bypass_rls',rolbypassrls)),'[]') from pg_roles where rolname in ('cb_app','cb_runtime','cb_backend_login')),
  'storage_policies', (select coalesce(jsonb_agg(jsonb_build_object('name',policyname,'permissive',permissive,'roles',roles,'command',cmd,'using',qual,'check',with_check)),'[]') from pg_policies where schemaname='storage' and tablename='objects'),
  'buckets', (select coalesce(jsonb_agg(jsonb_build_object('id',id,'public',public,'file_limit',file_size_limit)),'[]') from storage.buckets),
  'technical_storage_users', (select count(*) from auth.users where raw_app_meta_data->>'coursebridge_storage'='true'),
  'kyu_counts', jsonb_build_object(
    'profiles',(select count(*) from public.profiles),
    'courses',(select count(*) from public.courses),
    'academic_items',(select count(*) from public.academic_items),
    'provider_submissions',(select count(*) from public.provider_submissions)
  ),
  'kyu_migration_versions',(select jsonb_agg(version order by version) from supabase_migrations.schema_migrations)
) as preflight;
