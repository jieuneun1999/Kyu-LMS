begin;

create schema if not exists kyu_private;
revoke all on schema kyu_private from public, anon, authenticated, service_role;

create table kyu_private.google_connections (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  account_id uuid,
  provider text not null default 'google_classroom' check (provider = 'google_classroom'),
  flow_id uuid,
  state_hash text check (state_hash is null or state_hash ~ '^[a-f0-9]{64}$'),
  flow_ciphertext text,
  flow_expires_at timestamptz,
  token_ciphertext text,
  refresh_expires_at timestamptz,
  version uuid not null default gen_random_uuid(),
  foreign key (account_id, user_id, provider) references public.connected_accounts(id, user_id, provider)
);
alter table kyu_private.google_connections enable row level security;
revoke all on kyu_private.google_connections from public, anon, authenticated, service_role;

create function public.kyu_google_connection(p_action text, p_user_id uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  slot kyu_private.google_connections%rowtype;
  account public.connected_accounts%rowtype;
  new_id uuid;
  granted_scopes text[];
begin
  if p_user_id is null then raise exception 'owner required'; end if;
  if p_args is null or jsonb_typeof(p_args) <> 'object' then return null; end if;
  if p_action in ('begin', 'save', 'refresh') and nullif(p_args->>'ciphertext', '') is null then return null; end if;
  if p_action in ('begin', 'consume') and coalesce(p_args->>'state_hash', '') !~ '^[a-f0-9]{64}$' then return null; end if;
  if p_action = 'save' and (nullif(p_args->>'sub', '') is null or jsonb_typeof(p_args->'scopes') is distinct from 'array') then return null; end if;
  if p_action = 'refresh' and jsonb_typeof(p_args->'scopes') is distinct from 'array' then return null; end if;
  if p_action = 'begin' then
    insert into kyu_private.google_connections (user_id) values (p_user_id) on conflict do nothing;
  end if;
  select * into slot from kyu_private.google_connections where user_id = p_user_id for update;
  if not found then return null; end if;
  select * into account from public.connected_accounts where id = slot.account_id and user_id = p_user_id;

  case p_action
  when 'begin' then
    if account.connection_status = 'error' then return null; end if;
    new_id := gen_random_uuid();
    update kyu_private.google_connections set
      flow_id = new_id, state_hash = p_args->>'state_hash',
      flow_ciphertext = p_args->>'ciphertext', flow_expires_at = now() + interval '10 minutes'
    where user_id = p_user_id;
    return jsonb_build_object('flow_id', new_id);
  when 'consume' then
    if slot.state_hash is null or slot.state_hash is distinct from p_args->>'state_hash' or
      slot.flow_expires_at <= now() or slot.flow_ciphertext is null then return null; end if;
    update kyu_private.google_connections set state_hash = null, flow_ciphertext = null where user_id = p_user_id;
    return jsonb_build_object('flow_id', slot.flow_id, 'ciphertext', slot.flow_ciphertext,
      'expected_sub', account.provider_user_id);
  when 'save' then
    if slot.flow_id is null or slot.flow_id is distinct from (p_args->>'flow_id')::uuid or
      slot.state_hash is not null or slot.flow_ciphertext is not null or slot.flow_expires_at <= now() then return null; end if;
    if account.provider_user_id is not null and account.provider_user_id is distinct from p_args->>'sub' then return null; end if;
    select array_agg(value) into granted_scopes from jsonb_array_elements_text(p_args->'scopes');
    insert into public.connected_accounts (user_id, provider, provider_user_id, display_name, connection_status, scopes, environment)
    values (p_user_id, 'google_classroom', p_args->>'sub', p_args->>'display_name', 'read_only', granted_scopes, 'pilot')
    on conflict (user_id, provider, provider_user_id) do update set
      display_name = excluded.display_name, connection_status = excluded.connection_status, scopes = excluded.scopes,
      environment = excluded.environment
    returning id into new_id;
    update kyu_private.google_connections set account_id = new_id,
      token_ciphertext = p_args->>'ciphertext', version = gen_random_uuid(), refresh_expires_at = null,
      flow_id = null, flow_expires_at = null where user_id = p_user_id;
    return jsonb_build_object('account_id', new_id);
  when 'read' then
    if slot.token_ciphertext is null or account.connection_status not in ('read_only', 'connected', 'expired') then return null; end if;
    return jsonb_build_object('ciphertext', slot.token_ciphertext, 'version', slot.version,
      'account_id', slot.account_id, 'sub', account.provider_user_id, 'status', account.connection_status,
      'refresh_locked', coalesce(slot.refresh_expires_at > now(), false));
  when 'refresh_claim' then
    if slot.version is distinct from (p_args->>'version')::uuid or slot.token_ciphertext is null or
      account.connection_status not in ('read_only', 'connected') or slot.refresh_expires_at > now() then return null; end if;
    update kyu_private.google_connections set version = gen_random_uuid(), refresh_expires_at = now() + interval '1 minute'
      where user_id = p_user_id returning version into new_id;
    return jsonb_build_object('version', new_id);
  when 'refresh_release' then
    if slot.version is distinct from (p_args->>'version')::uuid then return null; end if;
    update kyu_private.google_connections set refresh_expires_at = null where user_id = p_user_id;
    return jsonb_build_object('released', true);
  when 'refresh' then
    if slot.version is distinct from (p_args->>'version')::uuid or slot.token_ciphertext is null or
      account.connection_status not in ('read_only', 'connected') then return null; end if;
    select array_agg(value) into granted_scopes from jsonb_array_elements_text(p_args->'scopes');
    update kyu_private.google_connections set token_ciphertext = p_args->>'ciphertext', version = gen_random_uuid(), refresh_expires_at = null where user_id = p_user_id;
    update public.connected_accounts set scopes = granted_scopes where id = slot.account_id and user_id = p_user_id;
    return jsonb_build_object('account_id', slot.account_id);
  when 'expire' then
    if slot.version is distinct from (p_args->>'version')::uuid then return null; end if;
    update kyu_private.google_connections set refresh_expires_at = null where user_id = p_user_id;
    update public.connected_accounts set connection_status = 'expired' where id = slot.account_id and user_id = p_user_id;
    return jsonb_build_object('account_id', slot.account_id);
  when 'disconnect_begin' then
    if account.connection_status = 'error' then
      return jsonb_build_object('ciphertext', slot.token_ciphertext, 'version', slot.version, 'sub', account.provider_user_id);
    end if;
    update kyu_private.google_connections set flow_id = null, state_hash = null, flow_ciphertext = null,
      flow_expires_at = null, refresh_expires_at = null, version = gen_random_uuid() where user_id = p_user_id
    returning version into new_id;
    update public.connected_accounts set connection_status = 'error' where id = slot.account_id and user_id = p_user_id;
    return jsonb_build_object('ciphertext', slot.token_ciphertext, 'version', new_id, 'sub', account.provider_user_id);
  when 'disconnect_finish' then
    if slot.account_id is null and slot.token_ciphertext is null then return jsonb_build_object('disconnected', true); end if;
    if slot.version is distinct from (p_args->>'version')::uuid or account.connection_status is distinct from 'error' then return null; end if;
    update public.connected_accounts set connection_status = 'not_connected', scopes = '{}'
      where id = slot.account_id and user_id = p_user_id;
    update kyu_private.google_connections set account_id = null, token_ciphertext = null, version = gen_random_uuid() where user_id = p_user_id;
    return jsonb_build_object('disconnected', true);
  else
    raise exception 'unsupported connection operation';
  end case;
end;
$$;

revoke all on function public.kyu_google_connection(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_google_connection(text, uuid, jsonb) to service_role;

commit;
