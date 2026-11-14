create schema if not exists extensions;
create extension if not exists vector with schema extensions;

create table kyu_private.ai_material_sources (
  id uuid primary key default gen_random_uuid(),
  provider text not null check (provider in ('simulated_lms', 'google_classroom')),
  namespace text not null,
  external_course text not null,
  external_material text not null,
  revision text not null,
  provider_version integer not null check (provider_version > 0),
  mime_type text not null,
  title text not null,
  content_hash text check (content_hash ~ '^[a-f0-9]{64}$'),
  active_index uuid,
  suppressed boolean not null default false,
  updated_at timestamptz not null default now(),
  unique (provider, namespace, external_course, external_material)
);

create table kyu_private.ai_material_access (
  source_id uuid not null references kyu_private.ai_material_sources on delete cascade,
  item_id uuid primary key references public.academic_items on delete cascade,
  revision text not null,
  access_state text not null check (access_state in ('accessible','permission_required','unsupported'))
);

create table kyu_private.ai_ingestion_jobs (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references kyu_private.ai_material_sources on delete cascade,
  revision text not null,
  status text not null default 'queued' check (status in ('queued','processing','indexed','failed','removed')),
  attempts int not null default 0,
  run_after timestamptz not null default now(),
  lease_id uuid,
  lease_expires timestamptz,
  parser_version text,
  chunker_version text,
  embedding_model text,
  failure text
);
create unique index ai_one_ingestion_job on kyu_private.ai_ingestion_jobs(source_id, revision) where status in ('queued','processing');

create table kyu_private.ai_document_chunks (
  version_id uuid not null references kyu_private.ai_ingestion_jobs on delete cascade,
  sequence int not null check (sequence >= 0),
  location jsonb not null,
  body text not null check (length(body) between 1 and 8000),
  lexemes tsvector generated always as (to_tsvector('english'::regconfig, body)) stored,
  embedding extensions.vector(384) not null,
  primary key (version_id, sequence)
);
create index ai_chunk_lexemes on kyu_private.ai_document_chunks using gin(lexemes);

create table kyu_private.ai_usage_events (
  owner_id uuid not null references auth.users on delete cascade,
  occurred_at timestamptz not null default now()
);
create index ai_usage_owner_window on kyu_private.ai_usage_events(owner_id, occurred_at);

create table kyu_private.ai_google_materials (
  account_id uuid not null references public.connected_accounts on delete cascade,
  course_id uuid not null references public.courses on delete cascade,
  source_key text not null,
  title text not null,
  source_url text,
  access_state text not null check (access_state in ('permission_required','unsupported')),
  primary key (account_id, course_id, source_key)
);

alter table kyu_private.ai_material_sources enable row level security;
alter table kyu_private.ai_material_access enable row level security;
alter table kyu_private.ai_ingestion_jobs enable row level security;
alter table kyu_private.ai_document_chunks enable row level security;
alter table kyu_private.ai_usage_events enable row level security;
alter table kyu_private.ai_google_materials enable row level security;
revoke all on kyu_private.ai_material_sources, kyu_private.ai_material_access, kyu_private.ai_ingestion_jobs,
  kyu_private.ai_document_chunks, kyu_private.ai_usage_events, kyu_private.ai_google_materials from public, anon, authenticated, service_role;

create view kyu_private.ai_current_access as
select a.source_id, a.item_id, a.revision, a.access_state, i.user_id, i.course_id, i.connected_account_id
from kyu_private.ai_material_access a
join public.academic_items i on i.id = a.item_id and not i.stale
join public.connected_accounts ca on ca.id = i.connected_account_id and ca.user_id = i.user_id
  and ca.provider = i.provider and ca.connection_status = 'connected'
join public.courses c on c.id = i.course_id and c.user_id = i.user_id and c.connected_account_id = ca.id and not c.stale;
revoke all on kyu_private.ai_current_access from public, anon, authenticated, service_role;

create function public.kyu_ai_knowledge(p_action text, p_owner uuid, p_args jsonb default '{}')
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
        and (j.status = 'queued' or (j.status = 'processing' and j.lease_expires <= stamp))
        and exists (select 1 from kyu_private.ai_current_access a where a.source_id = s.id and a.revision = j.revision and a.access_state = 'accessible')
      order by j.run_after, j.id limit 1 for update of j skip locked;
    if not found then return null; end if;
    update kyu_private.ai_ingestion_jobs set status = 'processing', attempts = attempts + 1,
      lease_id = gen_random_uuid(), lease_expires = stamp + interval '5 minutes' where id = job.id returning * into job;
    select * into source from kyu_private.ai_material_sources where id = job.source_id;
    select a.* into access from kyu_private.ai_current_access a where a.source_id = source.id and a.revision = job.revision
      and a.access_state = 'accessible' order by a.item_id limit 1;
    if not found then return null; end if;
    return jsonb_build_object('jobId', job.id, 'leaseId', job.lease_id, 'ownerId', access.user_id,
      'itemId', access.item_id, 'accountId', access.connected_account_id, 'materialId', source.external_material,
      'provider', source.provider, 'hash', source.content_hash, 'mimeType', source.mime_type);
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
      update kyu_private.ai_ingestion_jobs set status = case when attempts >= 3 or p_args->>'failure' in ('UNSUPPORTED','EMPTY','CORRUPT') then 'failed' else 'queued' end,
        failure = left(p_args->>'failure', 40), run_after = stamp + make_interval(secs => attempts * 30), lease_id = null, lease_expires = null where id = job.id;
      return '{"accepted":true}';
    end if;
    if jsonb_typeof(p_args->'chunks') <> 'array' or coalesce(jsonb_array_length(p_args->'chunks'), 0) not between 1 and 120
      or nullif(p_args->>'model','') is null or nullif(p_args->>'parser','') is null or nullif(p_args->>'chunker','') is null then
      raise exception 'INVALID_INDEX';
    end if;
    for chunk in select value from jsonb_array_elements(p_args->'chunks') loop
      insert into kyu_private.ai_document_chunks(version_id, sequence, location, body, embedding)
      values (job.id, (chunk->>'sequence')::int, chunk->'location', chunk->>'text', (chunk->>'vector')::extensions.vector(384));
    end loop;
    update kyu_private.ai_ingestion_jobs set status = 'indexed', parser_version = p_args->>'parser',
      chunker_version = p_args->>'chunker', embedding_model = p_args->>'model', failure = null, lease_id = null, lease_expires = null where id = job.id;
    update kyu_private.ai_material_sources set active_index = job.id where id = source.id;
    delete from kyu_private.ai_document_chunks c where c.version_id = source.active_index and c.version_id <> job.id;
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
    return coalesce((select jsonb_agg(to_jsonb(match)) from (
      select s.id as "sourceId", a.item_id as "itemId", a.course_id as "courseId", a.connected_account_id as "accountId",
        s.external_material as "materialId", s.content_hash as hash, s.mime_type as "mimeType", s.provider, s.title, c.location,
        c.body as snippet, s.revision, c.sequence,
        ts_rank_cd(c.lexemes, websearch_to_tsquery('english', p_args->>'query')) +
          0.35 * (1 - (c.embedding operator(extensions.<=>) (p_args->>'vector')::extensions.vector(384))) as score
      from kyu_private.ai_current_access a join kyu_private.ai_material_sources s on s.id = a.source_id
      join kyu_private.ai_ingestion_jobs j on j.id = s.active_index and j.revision = s.revision and j.embedding_model = p_args->>'model'
      join kyu_private.ai_document_chunks c on c.version_id = j.id
      where a.user_id = p_owner and a.course_id = (p_args->>'courseId')::uuid and a.access_state = 'accessible'
        and a.revision = s.revision and not s.suppressed
        and (c.lexemes @@ websearch_to_tsquery('english', p_args->>'query') or
          c.embedding operator(extensions.<=>) (p_args->>'vector')::extensions.vector(384) < 0.66)
      order by score desc, s.id, c.sequence limit 5
    ) match), '[]');
  elsif p_action = 'admin_list' then
    return coalesce((select jsonb_agg(to_jsonb(entry)) from (
      select s.id, s.title, s.provider, s.external_course as course, s.revision, s.updated_at as "updatedAt",
        coalesce(j.status, case when s.suppressed then 'removed' else 'discovered' end) as status, j.failure,
        s.active_index as "indexVersion", (select count(*) from kyu_private.ai_document_chunks c where c.version_id = s.active_index) as chunks
      from kyu_private.ai_material_sources s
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
      update kyu_private.ai_ingestion_jobs set status = 'removed', lease_id = null, lease_expires = null where source_id = source.id;
      if p_action = 'delete' then
        delete from kyu_private.ai_document_chunks where version_id in (select id from kyu_private.ai_ingestion_jobs where source_id = source.id);
      end if;
    elsif not source.suppressed and source.content_hash is not null then
      insert into kyu_private.ai_ingestion_jobs(source_id, revision) values (source.id, source.revision) on conflict do nothing;
    else return '{"accepted":false}';
    end if;
    return '{"accepted":true}';
  end if;
  raise exception 'INVALID_KNOWLEDGE_ACTION';
end;
$$;
revoke all on function public.kyu_ai_knowledge(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.kyu_ai_knowledge(text,uuid,jsonb) to service_role;
