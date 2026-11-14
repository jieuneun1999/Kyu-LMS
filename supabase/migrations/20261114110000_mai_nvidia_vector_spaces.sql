-- Preserve the existing local test index while permitting independently activated embedding spaces.
alter table kyu_private.ai_document_chunks alter column embedding type extensions.vector;
alter table kyu_private.ai_document_chunks add column token_estimate integer check (token_estimate > 0),
  add column content_hash text check (content_hash ~ '^[a-f0-9]{64}$');
alter table kyu_private.ai_ingestion_jobs add column embedding_dimensions integer check (embedding_dimensions between 1 and 2048),
  add column embedding_prompt_tokens integer check (embedding_prompt_tokens >= 0), add column processed_at timestamptz,
  add column operation text not null default 'reprocess' check (operation in ('reprocess','rechunk','reembed'));
update kyu_private.ai_ingestion_jobs set embedding_dimensions = 384 where embedding_model is not null;
create table kyu_private.ai_active_spaces (
  source_id uuid not null references kyu_private.ai_material_sources on delete cascade,
  model text not null,
  dimensions integer not null check (dimensions between 1 and 2048),
  version_id uuid not null references kyu_private.ai_ingestion_jobs on delete cascade,
  primary key (source_id, model, dimensions)
);
alter table kyu_private.ai_active_spaces enable row level security;
revoke all on kyu_private.ai_active_spaces from public, anon, authenticated, service_role;
insert into kyu_private.ai_active_spaces(source_id,model,dimensions,version_id)
select s.id,j.embedding_model,j.embedding_dimensions,j.id from kyu_private.ai_material_sources s
join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.status = 'indexed' and j.embedding_model is not null;

create or replace function public.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  item record;
  source kyu_private.ai_material_sources%rowtype;
  job kyu_private.ai_ingestion_jobs%rowtype;
  access record;
  revision_id text;
  account uuid;
  source_id_arg uuid;
  chunk jsonb;
  dimensions_arg integer;
  query_vector extensions.vector;
  keywords tsquery;
  chunk_vector extensions.vector;
  previous_version uuid;
  google_material jsonb;
  stamp timestamptz := clock_timestamp();
begin
  if p_action = 'rate' then
    perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 29017));
    delete from kyu_private.ai_usage_events where owner_id = p_owner and occurred_at < stamp - interval '15 minutes';
    if (select count(*) from kyu_private.ai_usage_events where owner_id = p_owner) >= 20 then return '{"allowed":false}'; end if;
    insert into kyu_private.ai_usage_events(owner_id) values (p_owner);
    return '{"allowed":true}';
  elsif p_action = 'discover' then
    account := (p_args->>'accountId')::uuid;
    for item in select i.id, i.title, i.provider, i.provider_metadata as meta, c.external_course_id as course_external
      from public.academic_items i join public.courses c on c.id = i.course_id and c.user_id = i.user_id and not c.stale
      join public.connected_accounts a on a.id = i.connected_account_id and a.user_id = i.user_id and a.connection_status = 'connected'
      where i.user_id = p_owner and i.connected_account_id = account and i.type = 'resource' and not i.stale
        and i.provider = 'simulated_lms' and a.provider = i.provider and c.connected_account_id = a.id
    loop
      if item.meta->>'materialId' is null or item.meta->>'mimeType' is null or
         coalesce(item.meta->>'version','') !~ '^[1-9][0-9]{0,8}$' then continue; end if;
      revision_id := coalesce(item.meta->>'sha256', 'metadata') || ':' || (item.meta->>'version');
      insert into kyu_private.ai_material_sources(provider, namespace, external_course, external_material, revision, provider_version, mime_type, title, content_hash)
      values (item.provider, p_args->>'namespace', item.course_external, item.meta->>'materialId', revision_id, (item.meta->>'version')::int,
              item.meta->>'mimeType', item.title, item.meta->>'sha256')
      on conflict (provider, namespace, external_course, external_material) do update set
        title = excluded.title, revision = excluded.revision, provider_version = excluded.provider_version,
        mime_type = excluded.mime_type, content_hash = excluded.content_hash, updated_at = stamp
        where ai_material_sources.provider_version <= excluded.provider_version
      returning * into source;
      if not found then
        select * into strict source from kyu_private.ai_material_sources
        where provider = item.provider and namespace = p_args->>'namespace'
          and external_course = item.course_external and external_material = item.meta->>'materialId';
      end if;
      insert into kyu_private.ai_material_access(source_id, item_id, revision, access_state)
      values (source.id, item.id, revision_id, case when source.content_hash is null then 'unsupported' else 'accessible' end)
      on conflict (item_id) do update set source_id = excluded.source_id, revision = excluded.revision, access_state = excluded.access_state;
      if not source.suppressed and source.revision = revision_id and source.content_hash is not null and not exists (
        select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = source.id and j.revision = revision_id
          and (j.status in ('queued','processing','failed') or j.id = source.active_index)
      ) then
        insert into kyu_private.ai_ingestion_jobs(source_id, revision) values (source.id, revision_id) on conflict do nothing;
      end if;
    end loop;
    return '{"ok":true}';
  elsif p_action = 'discover_google' then
    account := (p_args->>'accountId')::uuid;
    delete from kyu_private.ai_google_materials m using public.courses c, public.connected_accounts a
      where c.id = m.course_id and a.id = m.account_id and a.id = account and a.user_id = p_owner and c.user_id = p_owner
        and a.provider = 'google_classroom' and a.connection_status in ('connected','read_only')
        and exists (select 1 from jsonb_array_elements(p_args->'completed') as batch
          where batch->>'courseId' = c.external_course_id and batch->>'kind' = split_part(m.source_key, ':', 1));
    for google_material in select value from jsonb_array_elements(p_args->'materials') loop
      insert into kyu_private.ai_google_materials(account_id,course_id,source_key,title,source_url,access_state)
      select a.id,c.id,google_material->>'key',left(google_material->>'title',300),google_material->>'url',google_material->>'state'
      from public.courses c join public.connected_accounts a on a.id = c.connected_account_id and a.user_id = c.user_id
      where a.id = account and a.user_id = p_owner and a.provider = 'google_classroom' and a.connection_status in ('connected','read_only')
        and c.external_course_id = google_material->>'courseId' and not c.stale
      on conflict (account_id,course_id,source_key) do update set title = excluded.title, source_url = excluded.source_url, access_state = excluded.access_state;
    end loop;
    return '{"ok":true}';
  elsif p_action = 'claim' then
    update kyu_private.ai_ingestion_jobs j set status = 'failed', failure = 'RETRY_LIMIT', lease_id = null, lease_expires = null
      where j.status = 'processing' and j.lease_expires <= stamp and j.attempts >= 3;
    select j.* into job from kyu_private.ai_ingestion_jobs j join kyu_private.ai_material_sources s on s.id = j.source_id
      where j.revision = s.revision and not s.suppressed and j.attempts < 3 and j.run_after <= stamp
        and (not p_args ? 'hashes' or (p_args->'hashes') ? s.content_hash)
        and (j.status = 'queued' or (j.status = 'processing' and j.lease_expires <= stamp))
        and exists (select 1 from kyu_private.ai_current_access a where a.source_id = s.id and a.revision = j.revision
          and a.access_state = 'accessible' and (not p_args ? 'ownerIds' or (p_args->'ownerIds') ? a.user_id::text))
      order by j.run_after, j.id limit 1 for update of j skip locked;
    if not found then return null; end if;
    update kyu_private.ai_ingestion_jobs set status = 'processing', attempts = attempts + 1,
      lease_id = gen_random_uuid(), lease_expires = stamp + interval '5 minutes' where id = job.id returning * into job;
    select * into source from kyu_private.ai_material_sources where id = job.source_id;
    select a.* into access from kyu_private.ai_current_access a where a.source_id = source.id and a.revision = job.revision
      and a.access_state = 'accessible' and (not p_args ? 'ownerIds' or (p_args->'ownerIds') ? a.user_id::text) order by a.item_id limit 1;
    if not found then return null; end if;
    return jsonb_build_object('jobId', job.id, 'leaseId', job.lease_id, 'ownerId', access.user_id,
      'itemId', access.item_id, 'accountId', access.connected_account_id, 'materialId', source.external_material,
      'provider', source.provider, 'hash', source.content_hash, 'mimeType', source.mime_type, 'operation', job.operation);
  elsif p_action = 'reuse_chunks' then
    return (select jsonb_build_object('parser', prior.parser_version, 'chunker', prior.chunker_version, 'chunks',
      (select jsonb_agg(jsonb_build_object('sequence',c.sequence,'location',c.location,'text',c.body,'tokenEstimate',c.token_estimate) order by c.sequence)
       from kyu_private.ai_document_chunks c where c.version_id = prior.id))
      from kyu_private.ai_ingestion_jobs j join kyu_private.ai_material_sources s on s.id = j.source_id
      join kyu_private.ai_ingestion_jobs prior on prior.id = s.active_index and prior.revision = j.revision
      join kyu_private.ai_current_access a on a.source_id = s.id and a.revision = j.revision
      where j.id = (p_args->>'jobId')::uuid and j.lease_id = (p_args->>'leaseId')::uuid
        and j.operation = 'reembed' and j.status = 'processing' and j.lease_expires > stamp
        and not s.suppressed and s.revision = j.revision and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible');
  elsif p_action in ('finish','fail') then
    select s.* into source from kyu_private.ai_material_sources s join kyu_private.ai_ingestion_jobs j on j.source_id = s.id
      where j.id = (p_args->>'jobId')::uuid for update of s;
    select * into job from kyu_private.ai_ingestion_jobs where id = (p_args->>'jobId')::uuid
      and lease_id = (p_args->>'leaseId')::uuid and status = 'processing' and lease_expires > stamp for update;
    if not found then return '{"accepted":false}'; end if;
    if source.suppressed or source.revision <> job.revision or not exists (
      select 1 from kyu_private.ai_current_access a where a.source_id = source.id and a.revision = job.revision
        and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
    ) then
      update kyu_private.ai_ingestion_jobs set status = 'removed', lease_id = null, lease_expires = null where id = job.id;
      return '{"accepted":false}';
    end if;
    if p_action = 'fail' then
      update kyu_private.ai_ingestion_jobs set status = case when attempts >= 3 or p_args->>'failure' in ('UNSUPPORTED','EMPTY','CORRUPT','NO_TEXT_LAYER','FILE_TOO_LARGE','EMBEDDING_AUTH','EMBEDDING_CONFIG','NOT_SYNTHETIC') then 'failed' else 'queued' end,
        failure = left(p_args->>'failure', 40), run_after = stamp + make_interval(secs =>
          case when p_args->>'failure' = 'EMBEDDING_RATE_LIMIT' then attempts * 120 else attempts * 30 end),
        lease_id = null, lease_expires = null where id = job.id;
      return '{"accepted":true}';
    end if;
    if jsonb_typeof(p_args->'chunks') <> 'array' or coalesce(jsonb_array_length(p_args->'chunks'), 0) not between 1 and 120
      or nullif(p_args->>'model','') is null or nullif(p_args->>'parser','') is null or nullif(p_args->>'chunker','') is null then
      raise exception 'INVALID_INDEX';
    end if;
    dimensions_arg := coalesce((p_args->>'dimensions')::integer, 384);
    if dimensions_arg not between 1 and 2048 then raise exception 'INVALID_INDEX_DIMENSIONS'; end if;
    select version_id into previous_version from kyu_private.ai_active_spaces
      where source_id = source.id and model = p_args->>'model' and dimensions = dimensions_arg;
    for chunk in select value from jsonb_array_elements(p_args->'chunks') loop
      chunk_vector := (chunk->>'vector')::extensions.vector;
      if extensions.vector_dims(chunk_vector) is distinct from dimensions_arg or extensions.vector_norm(chunk_vector) <= 0 then
        raise exception 'INVALID_CHUNK_VECTOR';
      end if;
      insert into kyu_private.ai_document_chunks(version_id, sequence, location, body, embedding, token_estimate, content_hash)
      values (job.id, (chunk->>'sequence')::int, chunk->'location', chunk->>'text', chunk_vector, (chunk->>'tokenEstimate')::int,
        encode(sha256(convert_to(chunk->>'text','UTF8')), 'hex'));
    end loop;
    update kyu_private.ai_ingestion_jobs set status = 'indexed', parser_version = p_args->>'parser',
      chunker_version = p_args->>'chunker', embedding_model = p_args->>'model', embedding_dimensions = dimensions_arg,
      embedding_prompt_tokens = (p_args->>'promptTokens')::int, processed_at = stamp, failure = null, lease_id = null, lease_expires = null where id = job.id;
    update kyu_private.ai_material_sources set active_index = job.id where id = source.id;
    insert into kyu_private.ai_active_spaces(source_id, model, dimensions, version_id) values (source.id, p_args->>'model', dimensions_arg, job.id)
      on conflict (source_id, model, dimensions) do update set version_id = excluded.version_id;
    delete from kyu_private.ai_document_chunks c where c.version_id = previous_version and c.version_id <> job.id;
    return '{"accepted":true}';
  elsif p_action = 'lookup' then
    return coalesce((select jsonb_agg(jsonb_build_object('sourceId',s.id,'itemId',a.item_id,'title',s.title,
      'provider',s.provider,'revision',s.revision,'status',case when s.suppressed then 'removed' when a.access_state <> 'accessible' then a.access_state
      when j.status is not null then j.status when v.revision = s.revision then 'indexed' else 'discovered' end))
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      left join kyu_private.ai_ingestion_jobs v on v.id = s.active_index
      left join lateral (select status from kyu_private.ai_ingestion_jobs j where j.source_id = s.id and j.revision = s.revision
        and j.status in ('failed','processing','queued') order by j.run_after desc limit 1) j on true
      where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid), '[]') ||
      coalesce((select jsonb_agg(jsonb_build_object('sourceId',m.source_key,'title',m.title,'url',m.source_url,'status',m.access_state,
        'provider','google_classroom')) from kyu_private.ai_google_materials m
        join public.connected_accounts a on a.id = m.account_id and a.user_id = p_owner and a.connection_status in ('connected','read_only')
        join public.courses c on c.id = m.course_id and c.user_id = p_owner and not c.stale
        where m.course_id = (p_args->>'courseId')::uuid), '[]');
  elsif p_action = 'retrieve' then
    dimensions_arg := coalesce((p_args->>'dimensions')::integer, 384);
    query_vector := (p_args->>'vector')::extensions.vector;
    if dimensions_arg not between 1 and 2048 or extensions.vector_dims(query_vector) is distinct from dimensions_arg or
      extensions.vector_norm(query_vector) <= 0 then raise exception 'INVALID_QUERY_VECTOR'; end if;
    select to_tsquery('english', string_agg(quote_literal(term), ' | ')) into keywords
    from unnest(tsvector_to_array(to_tsvector('english', left(p_args->>'query',1500)))) term;
    return coalesce((select jsonb_agg(to_jsonb(match)) from (
      select s.id as "sourceId", a.item_id as "itemId", a.course_id as "courseId", a.connected_account_id as "accountId",
        s.external_material as "materialId", s.content_hash as hash, s.mime_type as "mimeType", s.provider, s.title, c.location,
        c.body as snippet, s.revision, c.sequence,
        coalesce(ts_rank_cd(c.lexemes, keywords),0) +
          0.35 * (1 - distance.cosine) as score
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      join kyu_private.ai_active_spaces v on v.source_id = s.id and v.model = p_args->>'model' and v.dimensions = dimensions_arg
      join kyu_private.ai_ingestion_jobs j on j.id = v.version_id and j.revision = s.revision and j.status = 'indexed'
      join kyu_private.ai_document_chunks c on c.version_id = j.id
      cross join lateral (select case when extensions.vector_dims(c.embedding) = dimensions_arg then
        c.embedding operator(extensions.<=>) query_vector end as cosine) distance
      where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid and a.access_state = 'accessible'
        and a.revision = s.revision and not s.suppressed
        and (c.lexemes @@ keywords or
          distance.cosine < 0.66)
      order by score desc, s.id, c.sequence limit 5
    ) match), '[]');
  elsif p_action = 'admin_list' then
    return coalesce((select jsonb_agg(to_jsonb(entry)) from (
      select s.id, s.title, s.provider, s.external_course as course, s.revision, s.updated_at as "updatedAt",
        coalesce(j.status, case when s.suppressed then 'removed' else 'discovered' end) as status, j.failure,
        s.active_index as "indexVersion", v.embedding_model as model, v.embedding_dimensions as dimensions, v.processed_at as "processedAt", (select count(*) from kyu_private.ai_document_chunks c where c.version_id = s.active_index) as chunks
      from kyu_private.ai_material_sources s
      left join kyu_private.ai_ingestion_jobs v on v.id = s.active_index
      left join lateral (select status, failure from kyu_private.ai_ingestion_jobs j where j.source_id = s.id
        order by j.run_after desc limit 1) j on true
      order by s.updated_at desc limit 200
    ) entry), '[]');
  elsif p_action = 'citation' then
    return (select jsonb_build_object('accountId',a.connected_account_id,'materialId',s.external_material,
      'hash',s.content_hash,'mimeType',s.mime_type,'title',s.title)
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision
      where a.user_id = p_owner and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
        and a.revision = s.revision and not s.suppressed and s.provider = 'simulated_lms');
  elsif p_action in ('retry','reprocess','rechunk','reembed','suppress','delete') then
    source_id_arg := (p_args->>'sourceId')::uuid;
    select * into source from kyu_private.ai_material_sources where id = source_id_arg for update;
    if not found then return '{"accepted":false}'; end if;
    if p_action in ('suppress','delete') then
      update kyu_private.ai_material_sources set suppressed = true, active_index = null where id = source.id;
      delete from kyu_private.ai_active_spaces where source_id = source.id;
      update kyu_private.ai_ingestion_jobs set status = 'removed', lease_id = null, lease_expires = null where source_id = source.id;
      if p_action = 'delete' then
        delete from kyu_private.ai_document_chunks where version_id in (select id from kyu_private.ai_ingestion_jobs where source_id = source.id);
      end if;
    elsif not source.suppressed and source.content_hash is not null then
      if p_action = 'retry' and not exists (select 1 from kyu_private.ai_ingestion_jobs j
        where j.source_id=source.id and j.revision=source.revision and j.status='failed') then return '{"accepted":false}'; end if;
      insert into kyu_private.ai_ingestion_jobs(source_id, revision, operation)
        values (source.id, source.revision,
          case when p_action = 'retry' then coalesce((select j.operation from kyu_private.ai_ingestion_jobs j
            where j.source_id=source.id and j.revision=source.revision and j.status='failed' order by run_after desc limit 1),'reprocess')
          else p_action end) on conflict do nothing;
    else return '{"accepted":false}';
    end if;
    return '{"accepted":true}';
  end if;
  raise exception 'INVALID_KNOWLEDGE_ACTION';
end;
$$;
revoke all on function public.kyu_ai_knowledge(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.kyu_ai_knowledge(text,uuid,jsonb) to service_role;
