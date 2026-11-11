begin;

create function pg_temp.m3a_assert(ok boolean, message text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception 'M3A assertion failed: %', message; end if;
end $$;

insert into auth.users(id, email, raw_user_meta_data) values
('a7100000-0000-4000-8000-000000000001', 'm3a-a@example.invalid', '{"full_name":"OAuth A"}'),
('b7100000-0000-4000-8000-000000000002', 'm3a-b@example.invalid', '{"full_name":"OAuth B"}');

do $$
declare
  a uuid := 'a7100000-0000-4000-8000-000000000001';
  b uuid := 'b7100000-0000-4000-8000-000000000002';
  flow jsonb;
  claimed jsonb;
  first_version text;
  lease jsonb;
  disconnect jsonb;
  args jsonb;
begin
  perform pg_temp.m3a_assert(not has_schema_privilege('authenticated', 'kyu_private', 'usage'), 'private schema denied');
  perform pg_temp.m3a_assert(not has_table_privilege('authenticated', 'kyu_private.google_connections', 'select'), 'private table denied');
  perform pg_temp.m3a_assert(not has_function_privilege('anon', 'public.kyu_google_connection(text,uuid,jsonb)', 'execute'), 'anon RPC denied');
  perform pg_temp.m3a_assert(not has_function_privilege('authenticated', 'public.kyu_google_connection(text,uuid,jsonb)', 'execute'), 'student RPC denied');
  perform pg_temp.m3a_assert(has_function_privilege('service_role', 'public.kyu_google_connection(text,uuid,jsonb)', 'execute'), 'service RPC allowed');
  perform pg_temp.m3a_assert(public.kyu_google_connection('begin', a, '{}') is null, 'missing begin arguments rejected');

  flow := public.kyu_google_connection('begin', a, jsonb_build_object('state_hash', repeat('a',64), 'ciphertext', 'encrypted-verifier'));
  perform pg_temp.m3a_assert(flow->>'flow_id' is not null, 'flow created');
  perform pg_temp.m3a_assert(public.kyu_google_connection('consume', a, '{}') is null, 'missing state rejected');
  perform pg_temp.m3a_assert(public.kyu_google_connection('consume', a, '{"state_hash":null}') is null, 'null state rejected');
  perform pg_temp.m3a_assert(public.kyu_google_connection('consume', b, jsonb_build_object('state_hash', repeat('a',64))) is null, 'wrong Kyu owner denied');
  perform pg_temp.m3a_assert(public.kyu_google_connection('consume', a, jsonb_build_object('state_hash', repeat('b',64))) is null, 'wrong state denied');
  claimed := public.kyu_google_connection('consume', a, jsonb_build_object('state_hash', repeat('a',64)));
  perform pg_temp.m3a_assert(claimed->>'ciphertext' = 'encrypted-verifier', 'correct verifier consumed');
  perform pg_temp.m3a_assert(public.kyu_google_connection('consume', a, jsonb_build_object('state_hash', repeat('a',64))) is null, 'state replay denied');
  args := jsonb_build_object('sub', 'google-a', 'display_name', 'Google account', 'ciphertext', 'encrypted-tokens', 'scopes', jsonb_build_array('openid'));
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', a, args) is null, 'missing generation denied');
  args := args || jsonb_build_object('flow_id', flow->>'flow_id');
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', a, args)->>'account_id' is not null, 'grant stored');
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', a, args) is null, 'grant replay denied');
  perform pg_temp.m3a_assert((select count(*)=1 from public.connected_accounts where user_id=a), 'one metadata record');
  perform pg_temp.m3a_assert(public.kyu_google_connection('read', b) is null, 'other owner cannot read A credential');
  claimed := public.kyu_google_connection('read', a);
  perform pg_temp.m3a_assert(claimed->>'sub'='google-a' and claimed->>'ciphertext'='encrypted-tokens', 'stable subject stored separately from Kyu email');
  first_version := claimed->>'version';
  perform pg_temp.m3a_assert(public.kyu_google_connection('expire', a, '{}') is null, 'missing version cannot expire grant');

  lease := public.kyu_google_connection('refresh_claim', a, jsonb_build_object('version', first_version));
  perform pg_temp.m3a_assert(lease->>'version' is not null, 'refresh lease acquired');
  perform pg_temp.m3a_assert(public.kyu_google_connection('refresh_claim', a, jsonb_build_object('version', lease->>'version')) is null, 'second refresh blocked while leased');
  perform pg_temp.m3a_assert(public.kyu_google_connection('refresh', a, jsonb_build_object('version', first_version, 'ciphertext', 'stale', 'scopes', jsonb_build_array('openid'))) is null, 'stale refresh rejected');
  perform pg_temp.m3a_assert(public.kyu_google_connection('refresh', a, jsonb_build_object('version', lease->>'version', 'ciphertext', 'refreshed-tokens', 'scopes', jsonb_build_array('openid'))) is not null, 'owned refresh saved');

  flow := public.kyu_google_connection('begin', a, jsonb_build_object('state_hash', repeat('c',64), 'ciphertext', 'verifier-two'));
  perform public.kyu_google_connection('consume', a, jsonb_build_object('state_hash', repeat('c',64)));
  args := args || jsonb_build_object('flow_id', flow->>'flow_id', 'sub', 'wrong-google-account');
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', a, args) is null, 'wrong Google subject on reconnect denied');
  args := args || '{"sub":"google-a"}';
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', a, args) is not null, 'same Google account reconnects');
  perform pg_temp.m3a_assert((select count(*)=1 from public.connected_accounts where user_id=a), 'reconnect deduplicates metadata');

  flow := public.kyu_google_connection('begin', a, jsonb_build_object('state_hash', repeat('d',64), 'ciphertext', 'expired-verifier'));
  update kyu_private.google_connections set flow_expires_at=now()-interval '1 second' where user_id=a;
  perform pg_temp.m3a_assert(public.kyu_google_connection('consume', a, jsonb_build_object('state_hash', repeat('d',64))) is null, 'expired flow denied');

  flow := public.kyu_google_connection('begin', a, jsonb_build_object('state_hash', repeat('e',64), 'ciphertext', 'late-verifier'));
  perform public.kyu_google_connection('consume', a, jsonb_build_object('state_hash', repeat('e',64)));
  claimed := public.kyu_google_connection('read', a);
  disconnect := public.kyu_google_connection('disconnect_begin', a);
  perform pg_temp.m3a_assert(public.kyu_google_connection('disconnect_begin', a)->>'version'=disconnect->>'version', 'disconnect double click preserves version');
  perform pg_temp.m3a_assert(public.kyu_google_connection('begin', a, jsonb_build_object('state_hash', repeat('f',64), 'ciphertext', 'verifier')) is null, 'authorization blocked during revocation');
  perform pg_temp.m3a_assert(public.kyu_google_connection('read', a) is null, 'disconnect disables credential use');
  args := args || jsonb_build_object('flow_id', flow->>'flow_id');
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', a, args) is null, 'late callback cannot resurrect disconnect');
  perform pg_temp.m3a_assert(public.kyu_google_connection('refresh', a, jsonb_build_object('version', claimed->>'version', 'ciphertext', 'stale', 'scopes', jsonb_build_array('openid'))) is null, 'late refresh cannot resurrect disconnect');
  perform pg_temp.m3a_assert(public.kyu_google_connection('disconnect_finish', a, '{}') is null, 'missing disconnect version denied');
  perform pg_temp.m3a_assert(public.kyu_google_connection('disconnect_finish', a, jsonb_build_object('version', disconnect->>'version'))->>'disconnected'='true', 'disconnect clears credentials');
  perform pg_temp.m3a_assert(public.kyu_google_connection('disconnect_finish', a, jsonb_build_object('version', disconnect->>'version'))->>'disconnected'='true', 'disconnect finish retry is idempotent');
  perform pg_temp.m3a_assert((select token_ciphertext is null from kyu_private.google_connections where user_id=a), 'no token retained after successful disconnect');
  perform pg_temp.m3a_assert((select connection_status='not_connected' and scopes='{}' from public.connected_accounts where user_id=a), 'public metadata disconnected');

  flow := public.kyu_google_connection('begin', b, jsonb_build_object('state_hash', repeat('b',64), 'ciphertext', 'b-verifier'));
  perform public.kyu_google_connection('consume', b, jsonb_build_object('state_hash', repeat('b',64)));
  args := args || jsonb_build_object('flow_id', flow->>'flow_id', 'sub', 'google-b');
  perform pg_temp.m3a_assert(public.kyu_google_connection('save', b, args) is not null, 'second distinct Kyu and Google identity stored');
end $$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a7100000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select pg_temp.m3a_assert((select count(*)=1 from public.connected_accounts), 'A only reads A metadata');
select pg_temp.m3a_assert((select provider_user_id='google-a' from public.connected_accounts), 'A sees stable A subject');
do $$ begin
  begin
    perform public.kyu_google_connection('read','b7100000-0000-4000-8000-000000000002');
    raise exception 'student called privileged credential RPC';
  exception when insufficient_privilege then null; end;
  begin
    perform * from kyu_private.google_connections;
    raise exception 'student read private credential table';
  exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claims','{"sub":"b7100000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select pg_temp.m3a_assert((select count(*)=1 and bool_and(provider_user_id='google-b') from public.connected_accounts), 'B reads only B metadata');
reset role;

select 'M3A storage PASS: grants, two-user RLS, state replay/expiry, identity, refresh lease, disconnect and stale-write denial' as result;
rollback;
