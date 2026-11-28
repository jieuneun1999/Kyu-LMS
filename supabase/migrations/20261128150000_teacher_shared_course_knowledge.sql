-- Teacher-shared course knowledge.
-- Only a teacher's Classroom sync discovers and indexes course files. Enrolled students read the teacher's index
-- for a post only when that post appears in their own synced Classroom data, so per-student posts stay private.
-- Indexing (claim, download, finish) keeps using ai_current_access, so files are always read with the teacher's grant.
begin;

create or replace view kyu_private.ai_google_shared_materials as
select m.source_id, m.source_key, m.title, m.source_url, m.drive_file_id, m.post_kind, m.post_id,
       m.access_state, m.failure_code, m.observed_hash,
       reader.user_id as reader_user_id, reader.id as reader_course_id, ra.id as reader_account_id, ri.id as reader_item_id
from kyu_private.ai_google_materials m
join public.courses tc on tc.id = m.course_id and tc.provider = 'google_classroom'
  and tc.classroom_role = 'teacher' and not tc.stale
join public.connected_accounts ta on ta.id = m.account_id and ta.user_id = tc.user_id
  and ta.provider = 'google_classroom' and ta.connection_status in ('connected', 'read_only')
join public.courses reader on reader.provider = 'google_classroom' and reader.external_course_id = tc.external_course_id
  and reader.user_id <> tc.user_id and reader.classroom_role is distinct from 'teacher' and not reader.stale
join public.connected_accounts ra on ra.id = reader.connected_account_id and ra.user_id = reader.user_id
  and ra.provider = 'google_classroom' and ra.connection_status in ('connected', 'read_only')
join public.academic_items ri on ri.user_id = reader.user_id and ri.course_id = reader.id
  and ri.provider = 'google_classroom' and not ri.stale
  and ri.external_id = case m.post_kind
    when 'material' then 'material:' || tc.external_course_id || ':' || m.post_id
    when 'announcement' then 'announcement:' || tc.external_course_id || ':' || m.post_id
    else '["' || tc.external_course_id || '","' || m.post_id || '"]'
  end;
revoke all on kyu_private.ai_google_shared_materials from public, anon, authenticated, service_role;

create or replace view kyu_private.ai_reader_access as
select a.source_id, a.item_id, a.revision, a.access_state, a.user_id, a.course_id, a.connected_account_id
from kyu_private.ai_current_access a
union all
select sm.source_id, sm.reader_item_id, s.revision, 'accessible'::text, sm.reader_user_id, sm.reader_course_id, sm.reader_account_id
from kyu_private.ai_google_shared_materials sm
join kyu_private.ai_material_sources s on s.id = sm.source_id and s.provider = 'google_classroom'
where sm.access_state = 'accessible'
  and (sm.observed_hash is null or sm.observed_hash = s.content_hash)
  and not exists (select 1 from kyu_private.ai_current_access own
    where own.source_id = sm.source_id and own.user_id = sm.reader_user_id);
revoke all on kyu_private.ai_reader_access from public, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION kyu_private.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
    insert into kyu_private.ai_active_spaces(source_id, model, dimensions, version_id, parser_version, chunker_version)
      values (source.id, p_args->>'model', dimensions_arg, job.id, p_args->>'parser', p_args->>'chunker')
      on conflict (source_id, model, dimensions) do update set
        version_id = excluded.version_id, parser_version = excluded.parser_version, chunker_version = excluded.chunker_version;
    delete from kyu_private.ai_document_chunks c where c.version_id = previous_version and c.version_id <> job.id;
    return '{"accepted":true}';
  elsif p_action = 'lookup' then
    return coalesce((select jsonb_agg(jsonb_build_object('sourceId',s.id,'itemId',a.item_id,'title',s.title,
      'provider',s.provider,'revision',s.revision,'status',case when s.suppressed then 'removed' when a.access_state <> 'accessible' then a.access_state
      when j.status = 'processing' then 'processing' when j.status = 'queued' then 'queued'
      when j.status = 'failed' then case when j.failure in ('UNSUPPORTED','EMPTY','CORRUPT','NO_TEXT_LAYER','FILE_TOO_LARGE') then 'unsupported' when j.failure = 'ACCESS_REQUIRED' then 'inaccessible' else 'retryable_failure' end
      when v.revision = s.revision then 'indexed' else 'discovered' end))
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      left join kyu_private.ai_ingestion_jobs v on v.id = s.active_index
      left join lateral (select status, failure from kyu_private.ai_ingestion_jobs j where j.source_id = s.id and j.revision = s.revision
        and j.status in ('failed','processing','queued') order by j.run_after desc limit 1) j on true
      where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid and s.provider = 'simulated_lms'), '[]');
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
      from kyu_private.ai_reader_access a join kyu_private.ai_material_sources s on s.id = a.source_id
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
        s.active_index as "indexVersion", v.embedding_model as model, v.embedding_dimensions as dimensions, v.processed_at as "processedAt",
        (select count(*) from kyu_private.ai_document_chunks c where c.version_id = s.active_index) as chunks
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
$function$;

CREATE OR REPLACE FUNCTION public.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  account uuid;
  material record;
  external_key text;
  scoped_provider text;
  source uuid;
  has_2048 boolean;
  has_active_idx boolean;
  v_post_kind text;
  v_post_id text;
  v_drive_file_id text;
  v_hash text;
  v_raw_state text;
  v_access_state text;
  v_rev_state text;
  v_rev_count integer;
  lease record;
  result jsonb;
  keywords tsquery;
  stamp timestamptz := clock_timestamp();
begin
  if p_action in ('begin_google_discovery', 'discover_google') then
    account := (p_args->>'accountId')::uuid;
    perform 1 from public.connected_accounts a where a.id = account and a.user_id = p_owner
      and a.provider = 'google_classroom' and a.connection_status in ('connected', 'read_only') for update;
    if not found then return '{"accepted":false}'; end if;

    if p_action = 'begin_google_discovery' then
      insert into kyu_private.ai_google_discovery_scans(account_id, scan_id) values (account, gen_random_uuid())
      on conflict (account_id) do update set scan_id = excluded.scan_id
      returning jsonb_build_object('scanId', scan_id) into result;
      return result;
    end if;

    if exists (select 1 from kyu_private.ai_google_discovery_scans d
      where d.account_id = account and d.scan_id::text is distinct from p_args->>'scanId') then
      return '{"accepted":false}';
    end if;

    if jsonb_typeof(p_args->'materials') = 'array' and jsonb_array_length(p_args->'materials') > 1000 then
      raise exception 'MATERIAL_LIMIT';
    end if;

    for material in
      select c.id as course_id, c.external_course_id, entry as data
      from jsonb_array_elements(coalesce(p_args->'materials', '[]'::jsonb)) entry
      join public.courses c on c.external_course_id = entry->>'courseId' and c.connected_account_id = account
        and c.user_id = p_owner and c.provider = 'google_classroom' and not c.stale
      where entry->>'key' ~ '^(assignment|material|announcement):[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}:[A-Za-z0-9_-][A-Za-z0-9_-]{0,255}$'
        and coalesce(entry->>'defer', 'false') <> 'true'
    loop
      source := null;
      v_post_kind := split_part(material.data->>'key', ':', 1);
      v_post_id := split_part(material.data->>'key', ':', 2);
      v_drive_file_id := coalesce(nullif(material.data->>'driveFileId', ''), split_part(material.data->>'key', ':', 3));
      v_hash := nullif(material.data->>'hash', '');
      v_raw_state := coalesce(nullif(material.data->>'state', ''), 'discovered');
      external_key := material.external_course_id || ':' || (material.data->>'key');

      if v_post_kind in ('material', 'assignment')
         and v_hash ~ '^[a-f0-9]{64}$'
         and v_raw_state not in ('unsupported', 'inaccessible', 'superseded') then
        has_2048 := false;
        has_active_idx := false;

        select s.id, (v.version_id is not null), (s.active_index is not null)
          into source, has_2048, has_active_idx
        from kyu_private.ai_material_sources s
        left join kyu_private.ai_active_spaces v
          on v.source_id = s.id and v.model = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048' and v.dimensions = 2048
        where s.provider = 'google_classroom'
          and not s.suppressed
          and (
            (s.external_file_id = v_drive_file_id and s.content_hash = v_hash)
            or (s.content_hash = v_hash and v.version_id is not null)
            or (s.content_hash = v_hash and s.active_index is not null)
          )
        order by (v.version_id is not null) desc,
                 (s.external_file_id = v_drive_file_id) desc,
                 (s.active_index is not null) desc,
                 s.updated_at desc
        limit 1;

        if source is not null then
          update kyu_private.ai_material_sources s
            set external_file_id = v_drive_file_id,
                title = coalesce(nullif(left(material.data->>'title', 300), ''), s.title)
          where s.id = source
            and s.external_file_id is null
            and not exists (
              select 1 from kyu_private.ai_material_sources other_s
              where other_s.provider = 'google_classroom'
                and other_s.external_file_id = v_drive_file_id
                and other_s.content_hash = v_hash
                and other_s.id <> source
            );
          if not has_2048 and not has_active_idx then
            insert into kyu_private.ai_ingestion_jobs(source_id, revision)
            select source, v_hash where not exists (
              select 1 from kyu_private.ai_ingestion_jobs j
              where j.source_id = source and j.revision = v_hash
                and j.status in ('queued', 'processing', 'indexed')
            ) on conflict do nothing;
          end if;
        else
          insert into kyu_private.ai_material_sources(
            provider, namespace, external_course, external_material, external_file_id,
            revision, provider_version, mime_type, title, content_hash
          ) values (
            'google_classroom', v_hash, material.external_course_id, external_key, v_drive_file_id,
            v_hash, 1, 'application/pdf', left(coalesce(nullif(material.data->>'title', ''), 'Course PDF'), 300), v_hash
          )
          on conflict (provider, external_file_id, content_hash)
            where provider = 'google_classroom' and external_file_id is not null and content_hash is not null
          do update set title = excluded.title
          returning id into source;

          insert into kyu_private.ai_ingestion_jobs(source_id, revision)
          select source, v_hash where not exists (
            select 1 from kyu_private.ai_ingestion_jobs j where j.source_id = source and j.revision = v_hash
          ) on conflict do nothing;
        end if;
        v_access_state := 'accessible';
      else
        source := null;
        v_access_state := case
          when v_raw_state in ('discovered', 'awaiting_permission', 'permission_required', 'unsupported', 'inaccessible', 'superseded')
          then v_raw_state
          else 'awaiting_permission'
        end;
      end if;

      insert into kyu_private.ai_google_materials as m (
        account_id, course_id, source_key, title, source_url, access_state, source_id,
        post_kind, post_id, drive_file_id, observed_hash, failure_code, last_verified_at, updated_at
      ) values (
        account, material.course_id, material.data->>'key', left(coalesce(material.data->>'title', 'Course material'), 300),
        material.data->>'url', v_access_state, source,
        v_post_kind, v_post_id, case when v_post_kind in ('material', 'assignment') then v_drive_file_id else null end,
        case when v_hash ~ '^[a-f0-9]{64}$' then v_hash else null end,
        nullif(material.data->>'failureCode', ''),
        case when v_access_state = 'accessible' then stamp else null end,
        stamp
      )
      on conflict (account_id, course_id, source_key) do update set
        title = excluded.title,
        source_url = excluded.source_url,
        access_state = excluded.access_state,
        source_id = excluded.source_id,
        post_kind = excluded.post_kind,
        post_id = excluded.post_id,
        drive_file_id = excluded.drive_file_id,
        observed_hash = coalesce(excluded.observed_hash, m.observed_hash),
        failure_code = excluded.failure_code,
        last_verified_at = coalesce(excluded.last_verified_at, m.last_verified_at),
        updated_at = stamp;
    end loop;

    update kyu_private.ai_google_materials m
      set access_state = 'inaccessible', source_id = null, failure_code = 'REMOVED_FROM_COURSE', updated_at = stamp
      from public.courses c
     where m.account_id = account and m.course_id = c.id and c.user_id = p_owner
       and (p_args->'completed') @> jsonb_build_array(jsonb_build_object('courseId', c.external_course_id, 'kind', split_part(m.source_key, ':', 1)))
       and not exists (
         select 1 from jsonb_array_elements(coalesce(p_args->'materials', '[]'::jsonb)) entry
         where entry->>'courseId' = c.external_course_id and entry->>'key' = m.source_key
       );

    return '{"accepted":true}';

  elsif p_action in ('claim_google', 'claim_coursebridge_pdf') then
    scoped_provider := case p_action when 'claim_google' then 'google_classroom' else 'simulated_lms' end;
    update kyu_private.ai_ingestion_jobs j set status = 'failed', failure = 'RETRY_LIMIT', lease_id = null, lease_expires = null
    from kyu_private.ai_material_sources s where j.source_id = s.id and s.provider = scoped_provider
      and j.status = 'processing' and j.lease_expires <= stamp and j.attempts >= 3;

    select j.id as job_id, a.user_id, a.item_id, a.connected_account_id, s.external_material,
           c.external_course_id as external_course, s.content_hash, s.mime_type, j.operation,
           coalesce(m.drive_file_id, s.external_file_id) as drive_file_id,
           m.post_kind, m.post_id, m.source_key
      into lease
    from kyu_private.ai_ingestion_jobs j
    join kyu_private.ai_material_sources s on s.id = j.source_id and s.revision = j.revision
    join kyu_private.ai_current_access a on a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
    join public.courses c on c.id = a.course_id
    left join kyu_private.ai_google_materials m on m.item_id = a.item_id
    where s.provider = scoped_provider and s.mime_type = 'application/pdf'
      and not s.suppressed and j.run_after <= stamp and j.attempts < 3
      and (not (p_args ? 'ownerIds') or p_args->'ownerIds' is null or (p_args->'ownerIds') ? a.user_id::text)
      and (not (p_args ? 'courseIds') or p_args->'courseIds' is null or (p_args->'courseIds') ? c.external_course_id or (p_args->'courseIds') ? s.external_course)
      and (j.status = 'queued' or (j.status = 'processing' and j.lease_expires <= stamp))
    order by j.run_after, j.id, a.item_id limit 1 for update of j skip locked;

    if not found then return null; end if;

    update kyu_private.ai_ingestion_jobs set status = 'processing', attempts = attempts + 1,
      lease_id = gen_random_uuid(), lease_expires = stamp + interval '5 minutes' where id = lease.job_id
    returning jsonb_build_object(
      'jobId', id, 'leaseId', lease_id, 'ownerId', lease.user_id, 'itemId', lease.item_id,
      'accountId', lease.connected_account_id, 'materialId', lease.external_material,
      'provider', scoped_provider, 'externalCourse', lease.external_course,
      'hash', lease.content_hash, 'mimeType', lease.mime_type, 'operation', lease.operation,
      'driveFileId', lease.drive_file_id, 'postKind', lease.post_kind, 'postId', lease.post_id,
      'sourceKey', lease.source_key
    ) into result;
    return result;

  elsif p_action = 'revoke_google_access' then
    v_rev_state := coalesce(nullif(p_args->>'state', ''), 'inaccessible');
    if v_rev_state not in ('inaccessible', 'awaiting_permission', 'permission_required', 'superseded', 'unsupported') then
      raise exception 'INVALID_REVOCATION_STATE';
    end if;
    if nullif(p_args->>'itemId', '') is null and nullif(p_args->>'sourceKey', '') is null then
      raise exception 'REVOCATION_TARGET_REQUIRED';
    end if;
    update kyu_private.ai_google_materials m
      set access_state = v_rev_state,
          source_id = null,
          failure_code = nullif(p_args->>'failureCode', ''),
          updated_at = stamp
      from public.courses c
     where m.course_id = c.id
       and c.user_id = p_owner
       and (nullif(p_args->>'accountId', '') is null or m.account_id = (p_args->>'accountId')::uuid)
       and (nullif(p_args->>'itemId', '') is null or m.item_id = (p_args->>'itemId')::uuid)
       and (nullif(p_args->>'sourceKey', '') is null or m.source_key = p_args->>'sourceKey');
    get diagnostics v_rev_count = row_count;
    return jsonb_build_object('revoked', v_rev_count);

  elsif p_action = 'citation' then
    select jsonb_build_object(
      'accountId', a.connected_account_id,
      'materialId', s.external_material,
      'provider', s.provider,
      'hash', s.content_hash,
      'mimeType', s.mime_type,
      'title', coalesce(m.title, s.title),
      'externalCourse', c.external_course_id,
      'driveFileId', coalesce(m.drive_file_id, s.external_file_id),
      'postKind', m.post_kind,
      'postId', m.post_id,
      'sourceKey', m.source_key
    ) into result
    from kyu_private.ai_current_access a
    join kyu_private.ai_material_sources s on s.id = a.source_id
    join public.courses c on c.id = a.course_id
    join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.status = 'indexed'
    left join kyu_private.ai_google_materials m on m.item_id = a.item_id
    where a.user_id = p_owner and a.item_id = (p_args->>'itemId')::uuid and a.access_state = 'accessible'
      and a.revision = s.revision and not s.suppressed;
    if found then return result; end if;
    return null;

  elsif p_action = 'lookup' then
    return coalesce(kyu_private.kyu_ai_knowledge('lookup', p_owner, p_args), '[]'::jsonb) ||
      coalesce((select jsonb_agg(jsonb_build_object(
        'sourceId', coalesce(s.id::text, m.source_key),
        'sourceKey', m.source_key,
        'itemId', case when m.access_state = 'accessible' and m.source_id is not null then m.item_id else null end,
        'title', m.title,
        'url', m.source_url,
        'provider', 'google_classroom',
        'driveFileId', coalesce(m.drive_file_id, s.external_file_id),
        'postKind', m.post_kind,
        'postId', m.post_id,
        'failureCode', coalesce(m.failure_code, j.failure),
        'status', case
          when m.access_state in ('awaiting_permission', 'permission_required') then 'awaiting_permission'
          when m.access_state in ('unsupported', 'superseded', 'inaccessible') then m.access_state
          when m.source_id is null then 'discovered'
          when s.suppressed then 'removed'
          when j.status in ('queued', 'processing') then j.status
          when v.status = 'indexed' and v.revision = s.revision then 'indexed'
          when j.status = 'failed' then
            case
              when j.failure in ('UNSUPPORTED', 'EMPTY', 'CORRUPT', 'NO_TEXT_LAYER', 'FILE_TOO_LARGE') then 'unsupported'
              when j.failure = 'ACCESS_REQUIRED' then 'inaccessible'
              else 'retryable_failure'
            end
          else 'discovered'
        end
      ) order by m.source_key)
      from (
        select own.source_id, own.source_key, own.item_id, own.title, own.source_url, own.drive_file_id, own.post_kind,
               own.post_id, own.failure_code, own.access_state, own.course_id
        from kyu_private.ai_google_materials own
        join public.connected_accounts a on a.id = own.account_id and a.user_id = p_owner and a.connection_status in ('connected', 'read_only')
        join public.courses c on c.id = own.course_id and c.user_id = p_owner and not c.stale
        union all
        select sm.source_id, sm.source_key, sm.reader_item_id, sm.title, sm.source_url, sm.drive_file_id, sm.post_kind,
               sm.post_id, sm.failure_code, sm.access_state, sm.reader_course_id
        from kyu_private.ai_google_shared_materials sm
        where sm.reader_user_id = p_owner and sm.access_state = 'accessible'
      ) m
      left join kyu_private.ai_material_sources s on s.id = m.source_id
      left join kyu_private.ai_active_spaces sp on sp.source_id = s.id
        and sp.model = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048' and sp.dimensions = 2048
      left join kyu_private.ai_ingestion_jobs v on v.id = coalesce(sp.version_id, s.active_index)
      left join lateral (
        select status, failure from kyu_private.ai_ingestion_jobs j
        where j.source_id = s.id and j.revision = s.revision and j.status in ('failed', 'processing', 'queued')
        order by j.run_after desc limit 1
      ) j on true
      where m.course_id = (p_args->>'courseId')::uuid), '[]'::jsonb);

  elsif p_action = 'course_diagnostics' then
    select jsonb_build_object(
      'connectionStatus', a.connection_status,
      'scopes', to_jsonb(a.scopes),
      'courseStale', c.stale,
      'counts', (
        with entries as (
          select entry->>'status' as st
          from jsonb_array_elements(public.kyu_ai_knowledge('lookup', p_owner, p_args)) entry
        )
        select jsonb_build_object(
          'indexed', count(*) filter (where st = 'indexed'),
          'queued', count(*) filter (where st in ('queued', 'discovered')),
          'processing', count(*) filter (where st = 'processing'),
          'awaitingPermission', count(*) filter (where st in ('awaiting_permission', 'permission_required')),
          'retryableFailure', count(*) filter (where st = 'retryable_failure'),
          'unsupported', count(*) filter (where st = 'unsupported'),
          'inaccessible', count(*) filter (where st in ('inaccessible', 'removed')),
          'superseded', count(*) filter (where st = 'superseded')
        ) from entries
      )
    ) into result
    from public.courses c
    join public.connected_accounts a on a.id = c.connected_account_id and a.user_id = c.user_id
    where c.id = (p_args->>'courseId')::uuid and c.user_id = p_owner;
    return result;

  elsif p_action = 'retrieve_lexical' then
    select to_tsquery('english', string_agg(quote_literal(term), ' | ')) into keywords
    from unnest(tsvector_to_array(to_tsvector('english', left(p_args->>'query', 1500)))) term;
    return coalesce((select jsonb_agg(to_jsonb(match) order by match.score desc, match."sourceId", match.sequence)
      from (
        select s.id as "sourceId", a.item_id as "itemId", a.connected_account_id as "accountId",
          s.external_material as "materialId", s.content_hash as hash, s.mime_type as "mimeType", s.provider,
          coalesce(crs.external_course_id, s.external_course) as "externalCourse",
          coalesce(m.drive_file_id, s.external_file_id) as "driveFileId",
          m.post_kind as "postKind", m.post_id as "postId", m.source_key as "sourceKey",
          coalesce(m.title, s.title) as title, c.location, c.body as snippet, c.sequence,
          ts_rank_cd(c.lexemes, keywords) as score
        from kyu_private.ai_reader_access a
        join kyu_private.ai_material_sources s on s.id = a.source_id and s.revision = a.revision and not s.suppressed
        join public.courses crs on crs.id = a.course_id
        join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.status = 'indexed'
        join kyu_private.ai_document_chunks c on c.version_id = j.id
        left join kyu_private.ai_google_materials m on m.item_id = a.item_id
        where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid
          and a.access_state = 'accessible' and c.lexemes @@ keywords
        order by score desc, s.id, c.sequence limit 5
      ) match), '[]');

  elsif p_action = 'enqueue_embedding_space' then
    if p_owner is not null or not coalesce((
      p_args->>'model' = 'nvidia:nvidia/nemotron-3.5-embed-1b:2048'
      and p_args->>'dimensions' = '2048'
      and p_args->>'provider' in ('google_classroom', 'simulated_lms')
    ), false) then raise exception 'INVALID_EMBEDDING_BACKFILL'; end if;
    with eligible as (
      select s.id, s.revision, s.active_index
      from kyu_private.ai_material_sources s
      where s.provider = p_args->>'provider' and s.mime_type = 'application/pdf' and not s.suppressed
        and (
          not (p_args ? 'courseIds') or p_args->'courseIds' is null
          or (p_args->'courseIds') ? s.external_course
          or (s.provider = 'simulated_lms' and (p_args->'hashes') ? s.content_hash)
          or exists (
            select 1 from kyu_private.ai_current_access a
            join public.courses crs on crs.id = a.course_id
            where a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
              and (p_args->'courseIds') ? crs.external_course_id
          )
        )
        and exists (
          select 1 from kyu_private.ai_current_access a
          where a.source_id = s.id and a.revision = s.revision and a.access_state = 'accessible'
            and (not (p_args ? 'ownerIds') or p_args->'ownerIds' is null or (p_args->'ownerIds') ? a.user_id::text)
        )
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
    select jsonb_build_object('eligible', (select count(*) from eligible), 'pending', (select count(*) from pending),
      'queued', (select count(*) from queued)) into result;
    return result;

  elsif p_action = 'retrieve' then
    return coalesce((
      select jsonb_agg(
        entry || jsonb_build_object(
          'externalCourse', coalesce(crs.external_course_id, s.external_course),
          'driveFileId', coalesce(m.drive_file_id, s.external_file_id),
          'postKind', m.post_kind,
          'postId', m.post_id,
          'sourceKey', m.source_key
        )
        order by ordering
      )
      from jsonb_array_elements(kyu_private.kyu_ai_knowledge(p_action, p_owner, p_args)) with ordinality rows(entry, ordering)
      join kyu_private.ai_material_sources s on s.id = (entry->>'sourceId')::uuid
      left join public.courses crs on crs.id = (entry->>'courseId')::uuid
      left join kyu_private.ai_google_materials m on m.item_id = (entry->>'itemId')::uuid
    ), '[]');
  end if;

  return kyu_private.kyu_ai_knowledge(p_action, p_owner, p_args);
end;
$function$;

revoke all on function kyu_private.kyu_ai_knowledge(text, uuid, jsonb) from public, anon, authenticated, service_role;
revoke all on function public.kyu_ai_knowledge(text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.kyu_ai_knowledge(text, uuid, jsonb) to service_role;

commit;
