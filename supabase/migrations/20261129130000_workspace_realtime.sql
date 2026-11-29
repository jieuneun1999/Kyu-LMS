-- Live workspace refresh: after a sync saves new data, the server sends one private "changed" broadcast to
-- kyu-workspace:<user id>. Each signed-in user may receive only their own topic, and browsers may not publish to it.

create policy workspace_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and realtime.topic() = 'kyu-workspace:' || auth.uid()::text);

create policy workspace_restrict_receive on realtime.messages as restrictive for select to authenticated
  using (coalesce(realtime.topic(), '') not like 'kyu-workspace:%' or
         (extension = 'broadcast' and realtime.topic() = 'kyu-workspace:' || auth.uid()::text));

create policy workspace_no_client_publish on realtime.messages as restrictive for insert to authenticated
  with check (coalesce(realtime.topic(), '') not like 'kyu-workspace:%');

create function public.kyu_workspace_notify(p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_user is null then return; end if;
  perform realtime.send('{}'::jsonb, 'changed', 'kyu-workspace:' || p_user::text, true);
end;
$$;

revoke all on function public.kyu_workspace_notify(uuid) from public, anon, authenticated, service_role;
grant execute on function public.kyu_workspace_notify(uuid) to service_role;
