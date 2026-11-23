create or replace function public.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb default '{}'::jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account uuid;
  material record;
  external_key text;
  scoped_provider text;
  source uuid;
  lease record;
  result jsonb;
  keywords tsquery;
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
      if external_key ~ '^[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:(material|assignment):[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}$'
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
  elsif p_action = 'retrieve_lexical' then
    select to_tsquery('english', string_agg(quote_literal(term), ' | ')) into keywords
    from unnest(tsvector_to_array(to_tsvector('english', left(p_args->>'query',1500)))) term;
    return coalesce((select jsonb_agg(to_jsonb(match) order by match.score desc, match."sourceId", match.sequence)
      from (
        select s.id as "sourceId", a.item_id as "itemId", a.connected_account_id as "accountId",
          s.external_material as "materialId", s.content_hash as hash, s.mime_type as "mimeType", s.provider,
          s.external_course as "externalCourse", s.title, c.location, c.body as snippet, c.sequence,
          ts_rank_cd(c.lexemes, keywords) as score
        from kyu_private.ai_current_access a
        join kyu_private.ai_material_sources s on s.id = a.source_id and s.revision = a.revision and not s.suppressed
        join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.status = 'indexed'
        join kyu_private.ai_document_chunks c on c.version_id = j.id
        where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid
          and a.access_state = 'accessible' and c.lexemes @@ keywords
        order by score desc, s.id, c.sequence limit 5
      ) match), '[]');
  elsif p_action = 'enqueue_embedding_space' then
    if p_owner is not null or not coalesce((
      p_args->>'model' = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048'
      and p_args->>'dimensions' = '2048'
      and p_args->>'provider' in ('google_classroom','simulated_lms')
    ), false) then raise exception 'INVALID_EMBEDDING_BACKFILL'; end if;
    with eligible as (
      select s.id, s.revision, s.active_index
      from kyu_private.ai_material_sources s
      where s.provider = p_args->>'provider' and s.mime_type = 'application/pdf' and not s.suppressed
        and ((p_args->'courseIds') ? s.external_course or
          (s.provider = 'simulated_lms' and (p_args->'hashes') ? s.content_hash))
        and exists (select 1 from kyu_private.ai_current_access a where a.source_id = s.id
          and a.revision = s.revision and a.access_state = 'accessible' and (p_args->'ownerIds') ? a.user_id::text)
    ), pending as (
      select e.* from eligible e where not exists (
        select 1 from kyu_private.ai_active_spaces v join kyu_private.ai_ingestion_jobs j on j.id = v.version_id
        where v.source_id = e.id and v.model = p_args->>'model' and v.dimensions = 2048
          and j.revision = e.revision and j.status = 'indexed')
    ), queued as (
      insert into kyu_private.ai_ingestion_jobs(source_id, revision, operation)
      select id, revision, case when active_index is not null then 'reembed' else 'reprocess' end
      from pending where active_index is not null or exists (
        select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = pending.id and j.revision = pending.revision
          and j.status = 'failed' and j.failure in ('EMBEDDING_UNAVAILABLE','EMBEDDING_REJECTED','EMBEDDING_AUTH','EMBEDDING_RATE_LIMIT'))
      on conflict do nothing returning id
    )
    select jsonb_build_object('eligible',(select count(*) from eligible),'pending',(select count(*) from pending),
      'queued',(select count(*) from queued)) into result;
    return result;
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
