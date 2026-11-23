alter table kyu_private.ai_google_materials
  add column item_id uuid not null default gen_random_uuid() unique,
  add column source_id uuid references kyu_private.ai_material_sources on delete set null;

create table kyu_private.ai_google_discovery_scans (
  account_id uuid primary key references public.connected_accounts on delete cascade,
  scan_id uuid not null
);
alter table kyu_private.ai_google_discovery_scans enable row level security;
revoke all on kyu_private.ai_google_discovery_scans from public, anon, authenticated, service_role;

create or replace view kyu_private.ai_current_access as
select a.source_id, a.item_id, a.revision, a.access_state, i.user_id, i.course_id, i.connected_account_id
from kyu_private.ai_material_access a
join public.academic_items i on i.id = a.item_id and not i.stale
join public.connected_accounts ca on ca.id = i.connected_account_id and ca.user_id = i.user_id
  and ca.provider = i.provider and ca.connection_status = 'connected'
join public.courses c on c.id = i.course_id and c.user_id = i.user_id and c.connected_account_id = ca.id and not c.stale
union all
select s.id, m.item_id, s.revision, 'accessible', c.user_id, c.id, a.id
from kyu_private.ai_google_materials m
join kyu_private.ai_material_sources s on s.id = m.source_id and s.provider = 'google_classroom'
join public.courses c on c.id = m.course_id and c.external_course_id = s.external_course
  and c.provider = s.provider and c.connected_account_id = m.account_id and not c.stale
join public.connected_accounts a on a.id = m.account_id and a.user_id = c.user_id
  and a.provider = c.provider and a.connection_status in ('connected','read_only');

alter function public.kyu_ai_knowledge(text,uuid,jsonb) set schema kyu_private;
revoke all on function kyu_private.kyu_ai_knowledge(text,uuid,jsonb) from service_role;

create function public.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account uuid;
  material record;
  external_key text;
  scoped_provider text;
  source uuid;
  lease record;
  result jsonb;
begin
  if p_action in ('begin_google_discovery','discover_google') then
    account := (p_args->>'accountId')::uuid;
    perform 1 from public.connected_accounts a where a.id = account and a.user_id = p_owner
      and a.provider = 'google_classroom' and a.connection_status in ('connected','read_only') for update;
    if not found then return '{"accepted":false}'; end if;
    if p_action = 'begin_google_discovery' then
      insert into kyu_private.ai_google_discovery_scans(account_id,scan_id) values (account,gen_random_uuid())
      on conflict (account_id) do update set scan_id = excluded.scan_id
      returning jsonb_build_object('scanId', scan_id) into result;
      return result;
    end if;
    if exists (select 1 from kyu_private.ai_google_discovery_scans d
      where d.account_id = account and d.scan_id::text is distinct from p_args->>'scanId') then
      return '{"accepted":false}';
    end if;
    if (select count(*) from jsonb_array_elements(p_args->'materials')) > 1000 then raise exception 'MATERIAL_LIMIT'; end if;
    for material in
      select c.id as course_id, c.external_course_id, entry as data
      from jsonb_array_elements(p_args->'materials') entry
      join public.courses c on c.external_course_id = entry->>'courseId' and c.connected_account_id = account
        and c.user_id = p_owner and c.provider = 'google_classroom' and not c.stale
      where entry->>'key' ~ '^(assignment|material|announcement):[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}$'
        and coalesce(entry->>'defer','false') <> 'true'
    loop
      source := null;
      external_key := material.external_course_id || ':' || (material.data->>'key');
      if external_key ~ '^[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:material:[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}$'
        and (material.data->>'hash') ~ '^[a-f0-9]{64}$' then
        insert into kyu_private.ai_material_sources(provider, namespace, external_course, external_material,
          revision, provider_version, mime_type, title, content_hash)
        values ('google_classroom',material.data->>'hash',material.external_course_id,external_key,
          material.data->>'hash',1,'application/pdf',left(material.data->>'title',300),material.data->>'hash')
        on conflict (provider,namespace,external_course,external_material) do update set title = excluded.title
        returning id into source;
        insert into kyu_private.ai_ingestion_jobs(source_id, revision)
        select source, material.data->>'hash' where not exists (
          select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = source
        ) on conflict do nothing;
      end if;
      insert into kyu_private.ai_google_materials as m (account_id,course_id,source_key,title,source_url,access_state,source_id)
      values (account,material.course_id,material.data->>'key',left(material.data->>'title',300),
        material.data->>'url',material.data->>'state',source)
      on conflict (account_id,course_id,source_key) do update set title = excluded.title, source_url = excluded.source_url,
        access_state = excluded.access_state, source_id = excluded.source_id;
    end loop;
    delete from kyu_private.ai_google_materials m using public.courses c
    where m.account_id = account and m.course_id = c.id and c.user_id = p_owner
      and (p_args->'completed') @> jsonb_build_array(jsonb_build_object('courseId',c.external_course_id,'kind',split_part(m.source_key,':',1)))
      and not exists (select 1 from jsonb_array_elements(p_args->'materials') entry
        where entry->>'courseId' = c.external_course_id and entry->>'key' = m.source_key);
    return '{"accepted":true}';
  elsif p_action in ('claim_google','claim_coursebridge_pdf') then
    scoped_provider := case p_action when 'claim_google' then 'google_classroom' else 'simulated_lms' end;
    update kyu_private.ai_ingestion_jobs j set status = 'failed', failure = 'RETRY_LIMIT', lease_id = null, lease_expires = null
    from kyu_private.ai_material_sources s where j.source_id = s.id and s.provider = scoped_provider
      and j.status = 'processing' and j.lease_expires <= now() and j.attempts >= 3;
    select j.id as job_id, a.user_id, a.item_id, a.connected_account_id, s.external_material,
      s.external_course, s.content_hash, s.mime_type, j.operation into lease
    from kyu_private.ai_ingestion_jobs j
    join kyu_private.ai_material_sources s on s.id = j.source_id and s.revision = j.revision
    join kyu_private.ai_current_access a on a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
    where s.provider = scoped_provider and s.mime_type = 'application/pdf'
      and not s.suppressed and j.run_after <= now() and j.attempts < 3
      and ((p_args->'ownerIds') ? a.user_id::text) and ((p_args->'courseIds') ? s.external_course)
      and (j.status = 'queued' or (j.status = 'processing' and j.lease_expires <= now()))
    order by j.run_after, j.id, a.item_id limit 1 for update of j skip locked;
    if not found then return null; end if;
    update kyu_private.ai_ingestion_jobs set status = 'processing', attempts = attempts + 1,
      lease_id = gen_random_uuid(), lease_expires = now() + interval '5 minutes' where id = lease.job_id
    returning jsonb_build_object('jobId',id,'leaseId',lease_id,'ownerId',lease.user_id,'itemId',lease.item_id,
      'accountId',lease.connected_account_id,'materialId',lease.external_material,'provider',scoped_provider,'externalCourse',lease.external_course,
      'hash',lease.content_hash,'mimeType',lease.mime_type,'operation',lease.operation) into result;
    return result;
  elsif p_action = 'citation' then
    select jsonb_build_object('accountId',a.connected_account_id,'materialId',s.external_material,'provider',s.provider,
      'hash',s.content_hash,'mimeType',s.mime_type,'title',s.title,'externalCourse',s.external_course) into result
    from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
    join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.status = 'indexed'
    where a.user_id = p_owner and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
      and a.revision = s.revision and not s.suppressed;
    if found then return result; end if;
  elsif p_action = 'lookup' then
    return coalesce((select jsonb_agg(entry) from jsonb_array_elements(kyu_private.kyu_ai_knowledge(p_action,p_owner,p_args)) entry
      where not exists (select 1 from kyu_private.ai_google_materials m join kyu_private.ai_current_access a on a.item_id = m.item_id
        where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid and entry->>'sourceId' = m.source_key)), '[]');
  elsif p_action = 'retrieve' then
    return coalesce((select jsonb_agg(entry || jsonb_build_object('externalCourse',s.external_course) order by ordering)
      from jsonb_array_elements(kyu_private.kyu_ai_knowledge(p_action,p_owner,p_args)) with ordinality rows(entry,ordering)
      join kyu_private.ai_material_sources s on s.id = (entry->>'sourceId')::uuid), '[]');
  end if;
  return kyu_private.kyu_ai_knowledge(p_action,p_owner,p_args);
end;
$$;
revoke all on function public.kyu_ai_knowledge(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.kyu_ai_knowledge(text,uuid,jsonb) to service_role;
