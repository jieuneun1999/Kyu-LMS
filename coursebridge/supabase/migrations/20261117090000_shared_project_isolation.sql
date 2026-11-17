-- Keep role and Storage privileges limited to CourseBridge when sharing the Kyu project.
do $$
begin
  if exists (select 1 from pg_roles where rolname in ('cb_app','cb_runtime') and
    (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolreplication or rolcanlogin)) then
    raise exception 'Unsafe existing CourseBridge group role; stop for reviewed reconciliation';
  end if;
  if exists (select 1 from pg_auth_members m join pg_roles r on r.oid=m.member
    where r.rolname in ('cb_app','cb_runtime')) then
    raise exception 'Unexpected parent role on a CourseBridge group role';
  end if;
end $$;
alter role cb_app noinherit;
alter role cb_runtime noinherit;
revoke all on schema coursebridge from anon, authenticated;
revoke all on all tables in schema coursebridge from anon, authenticated;
revoke execute on all functions in schema coursebridge from anon, authenticated;
alter default privileges in schema coursebridge revoke execute on functions from public;

-- Retain disabled/deleted technical identities in this registry so an old JWT cannot fall through to Kyu bucket policies.
create table coursebridge.cb_storage_principals (
  user_id uuid primary key,
  enabled boolean not null default true,
  created_at timestamptz not null default now()
);
alter table coursebridge.cb_storage_principals enable row level security;
revoke all on coursebridge.cb_storage_principals from public, anon, authenticated, cb_app, cb_runtime;
create function public.coursebridge_storage_principal() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from coursebridge.cb_storage_principals where user_id = auth.uid())
$$;
create function public.coursebridge_storage_allowed() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from coursebridge.cb_storage_principals where user_id = auth.uid() and enabled)
    and coalesce((auth.jwt()->'app_metadata'->>'coursebridge_storage') = 'true', false)
$$;
revoke all on function public.coursebridge_storage_principal(), public.coursebridge_storage_allowed() from public;
grant execute on function public.coursebridge_storage_principal(), public.coursebridge_storage_allowed() to anon, authenticated;

-- Only an admin-provisioned Storage service identity receives this app_metadata flag.
-- Normal Kyu students and user-editable user_metadata confer no object access.
create policy cbs_objects_read on storage.objects for select to authenticated using (
  bucket_id in ('coursebridge-materials','coursebridge-submissions')
  and public.coursebridge_storage_allowed()
  and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
);
create policy cbs_objects_insert on storage.objects for insert to authenticated with check (
  bucket_id in ('coursebridge-materials','coursebridge-submissions')
  and public.coursebridge_storage_allowed()
  and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
);
create policy cbs_objects_delete on storage.objects for delete to authenticated using (
  bucket_id in ('coursebridge-materials','coursebridge-submissions')
  and public.coursebridge_storage_allowed()
  and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
);

-- Restrictive policies also constrain older permissive Storage policies; new permissive policies alone cannot isolate a shared project.
create policy cbs_objects_boundary on storage.objects as restrictive for all to anon, authenticated
using (
  case when bucket_id in ('coursebridge-materials','coursebridge-submissions')
    then public.coursebridge_storage_allowed() and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    else not public.coursebridge_storage_principal() end
)
with check (
  case when bucket_id in ('coursebridge-materials','coursebridge-submissions')
    then public.coursebridge_storage_allowed() and name ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    else not public.coursebridge_storage_principal() end
);
create policy cbs_objects_immutable on storage.objects as restrictive for update to anon, authenticated
using (bucket_id not in ('coursebridge-materials','coursebridge-submissions') and not public.coursebridge_storage_principal())
with check (bucket_id not in ('coursebridge-materials','coursebridge-submissions') and not public.coursebridge_storage_principal());
