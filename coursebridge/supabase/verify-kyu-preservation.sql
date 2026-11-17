-- Read-only data fingerprints. The technical Auth profile is the one expected additive Kyu row.
create function pg_temp.kyu_fingerprints() returns jsonb language plpgsql as $$
declare entry record; total bigint; digest text; result jsonb='{}'; predicate text;
begin
  for entry in select schemaname,tablename from pg_tables
    where schemaname in ('public','kyu_private') order by schemaname,tablename loop
    predicate=case when entry.schemaname='public' and entry.tablename='profiles' then
      ' where not exists(select 1 from auth.users u where u.id=t.user_id and u.raw_app_meta_data->>''coursebridge_storage''=''true'')'
      else '' end;
    execute format('select count(*),md5(coalesce(string_agg(to_jsonb(t)::text,'''' order by to_jsonb(t)::text),'''')) from %I.%I t%s',
      entry.schemaname,entry.tablename,predicate) into total,digest;
    result=result||jsonb_build_object(entry.schemaname||'.'||entry.tablename,jsonb_build_object('rows',total,'md5',digest));
  end loop;
  return result;
end $$;
select pg_temp.kyu_fingerprints() as fingerprints;
