create table kyu_private.classroom_grade_leases (
  target text primary key check (length(target) <= 770 and target ~ '^[A-Za-z0-9_-]+:[A-Za-z0-9_-]+:[A-Za-z0-9_-]+$'),
  lease uuid not null,
  expires_at timestamptz not null
);
alter table kyu_private.classroom_grade_leases enable row level security;
revoke all on kyu_private.classroom_grade_leases from public, anon, authenticated, service_role;

create function public.kyu_classroom_grade_lease(p_target text, p_lease uuid default null)
returns uuid language plpgsql security definer set search_path to ''
as $$
declare claimed uuid;
begin
  if p_lease is not null then
    delete from kyu_private.classroom_grade_leases where target = p_target and lease = p_lease;
    return null;
  end if;
  insert into kyu_private.classroom_grade_leases(target, lease, expires_at)
    values (p_target,gen_random_uuid(),now()+interval '90 seconds')
    on conflict(target) do update set lease = excluded.lease, expires_at = excluded.expires_at
    where kyu_private.classroom_grade_leases.expires_at < now()
    returning lease into claimed;
  return claimed;
end;
$$;
revoke all on function public.kyu_classroom_grade_lease(text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.kyu_classroom_grade_lease(text,uuid) to service_role;
