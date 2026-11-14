-- Apply as the migration owner. The runtime login is provisioned separately with NOINHERIT.
create schema if not exists coursebridge;
revoke all on schema coursebridge from public;
set local search_path = coursebridge, pg_catalog, pg_temp;


do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'cb_app') then create role cb_app nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'cb_runtime') then create role cb_runtime nologin noinherit; end if;
end $$;

create or replace function cb_uid() returns uuid language sql stable as
$$ select nullif(current_setting('cb.uid', true), '')::uuid $$;

create table if not exists cb_people (
  id uuid primary key default gen_random_uuid(),
  email text not null unique check (email = lower(email) and email like '%@%'),
  password_hash text not null,
  role text not null check (role in ('teacher', 'student')),
  display_name text not null check (length(display_name) between 1 and 120),
  created_at timestamptz not null default now()
);

create table if not exists cb_sessions (
  token_hash text primary key,
  person_id uuid not null references cb_people(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists cb_classes (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  title text not null check (length(title) between 1 and 200),
  code text not null unique check (code ~ '^[A-Z0-9-]{2,12}$'),
  section text not null check (length(section) between 1 and 60),
  description text not null default '' check (length(description) <= 2000),
  status text not null default 'active' check (status in ('active', 'archived')),
  join_code text not null unique check (join_code ~ '^[A-Z2-9]{6}$'),
  owner_id uuid not null references cb_people(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cb_enrollments (
  class_id uuid not null references cb_classes(id) on delete cascade,
  student_id uuid not null references cb_people(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  primary key (class_id, student_id)
);

create table if not exists cb_assignments (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  class_id uuid not null references cb_classes(id) on delete cascade,
  title text not null check (length(title) between 1 and 300),
  description text not null default '' check (length(description) <= 10000),
  due_at timestamptz not null,
  state text not null default 'draft' check (state in ('draft', 'published', 'archived')),
  max_points int check (max_points between 0 and 1000),
  attachment_refs text[] not null default '{}',
  version int not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references cb_people(id)
);
create index if not exists cb_assignments_class on cb_assignments(class_id);

create table if not exists cb_materials (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  class_id uuid not null references cb_classes(id) on delete cascade,
  assignment_id uuid references cb_assignments(id) on delete set null,
  title text not null check (length(title) between 1 and 200),
  category text not null check (category in ('pdf', 'docx', 'pptx', 'syllabus', 'link')),
  description text not null default '',
  current_version int not null default 1,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cb_material_versions (
  material_id uuid not null references cb_materials(id) on delete cascade,
  version int not null check (version >= 1),
  mime_type text not null,
  file_name text,
  size_bytes bigint,
  sha256 text check (sha256 ~ '^[a-f0-9]{64}$'),
  storage_path text,
  source_reference text not null,
  link_url text check (link_url is null or link_url ~ '^https://'),
  created_at timestamptz not null default now(),
  primary key (material_id, version)
);

create table if not exists cb_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references cb_assignments(id) on delete cascade,
  student_id uuid not null references cb_people(id) on delete cascade,
  status text not null default 'assigned' check (status in ('assigned', 'turned_in', 'returned')),
  submitted_at timestamptz,
  returned_at timestamptz,
  feedback jsonb,
  version int not null default 1,
  updated_at timestamptz not null default now(),
  unique (assignment_id, student_id)
);

create table if not exists cb_submission_files (
  id uuid primary key default gen_random_uuid(),
  submission_id uuid not null references cb_submissions(id) on delete cascade,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0),
  sha256 text not null check (sha256 ~ '^[a-f0-9]{64}$'),
  storage_path text not null,
  created_at timestamptz not null default now()
);

create table if not exists cb_announcements (
  id uuid primary key default gen_random_uuid(),
  slug text unique,
  class_id uuid not null references cb_classes(id) on delete cascade,
  title text not null check (length(title) between 1 and 200),
  body text not null check (length(body) between 1 and 4000),
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists cb_activity (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references cb_classes(id) on delete cascade,
  actor_id uuid references cb_people(id),
  kind text not null,
  text text not null,
  created_at timestamptz not null default now()
);

create table if not exists cb_api_clients (
  client_id text primary key,
  name text not null,
  redirect_uris text[] not null,
  created_at timestamptz not null default now()
);

create table if not exists cb_oauth_codes (
  code_hash text primary key,
  client_id text not null references cb_api_clients(client_id),
  student_id uuid not null references cb_people(id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  scope text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);

create table if not exists cb_access_tokens (
  token_hash text primary key,
  kind text not null check (kind in ('access', 'refresh')),
  client_id text not null references cb_api_clients(client_id),
  student_id uuid not null references cb_people(id) on delete cascade,
  scope text not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists cb_idempotency (
  key text not null,
  student_id uuid not null references cb_people(id) on delete cascade,
  request_hash text not null,
  status int,
  response jsonb,
  created_at timestamptz not null default now(),
  primary key (student_id, key)
);

-- Visibility helpers (security definer so policies can consult other tables without recursion).
create or replace function cb_owns_class(c uuid) returns boolean language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select exists (select 1 from cb_classes where id = c and owner_id = cb_uid()) $$;
create or replace function cb_enrolled(c uuid) returns boolean language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select exists (select 1 from cb_enrollments e join cb_classes k on k.id = e.class_id
                  where e.class_id = c and e.student_id = cb_uid() and e.status = 'active' and k.status = 'active') $$;
create or replace function cb_assignment_class(a uuid) returns uuid language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select class_id from cb_assignments where id = a $$;
create or replace function cb_assignment_published(a uuid) returns boolean language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select exists (select 1 from cb_assignments where id = a and state = 'published') $$;
create or replace function cb_submission_class(s uuid) returns uuid language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select a.class_id from cb_submissions s2 join cb_assignments a on a.id = s2.assignment_id where s2.id = s $$;
create or replace function cb_submission_student(s uuid) returns uuid language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select student_id from cb_submissions where id = s $$;
create or replace function cb_material_class(m uuid) returns uuid language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select class_id from cb_materials where id = m and deleted_at is null $$;
create or replace function cb_shares_class(p uuid) returns boolean language sql stable security definer set search_path = coursebridge, pg_catalog, pg_temp as
$$ select exists (
     select 1 from cb_enrollments e join cb_classes k on k.id = e.class_id
     where (e.student_id = p and k.owner_id = cb_uid())
        or (e.student_id = cb_uid() and e.status = 'active' and k.owner_id = p)) $$;

-- Join by code without letting students read classes they are not in.
create or replace function cb_join_class(p_code text) returns uuid language plpgsql security definer set search_path = coursebridge, pg_catalog, pg_temp as $$
declare v_class uuid;
begin
  if cb_uid() is null or not exists (select 1 from cb_people where id = cb_uid() and role = 'student') then
    raise exception 'NOT_STUDENT';
  end if;
  select id into v_class from cb_classes where join_code = upper(p_code) and status = 'active';
  if v_class is null then return null; end if;
  insert into cb_enrollments (class_id, student_id, status) values (v_class, cb_uid(), 'active')
  on conflict (class_id, student_id) do update set status = 'active';
  insert into cb_activity (class_id, actor_id, kind, text)
  select v_class, cb_uid(), 'joined', display_name || ' joined the class' from cb_people where id = cb_uid();
  return v_class;
end $$;

create or replace function cb_assignment_access(p_assignment uuid, p_student uuid)
returns table(state text, enrolled boolean) language sql stable security definer
set search_path = coursebridge, pg_catalog, pg_temp as $$
  select a.state, exists (
    select 1 from cb_enrollments e join cb_classes k on k.id = e.class_id
    where e.class_id = a.class_id and e.student_id = p_student and e.status = 'active' and k.status = 'active'
  ) from cb_assignments a where a.id = p_assignment
$$;

do $$ declare t text; begin
  foreach t in array array['cb_people','cb_classes','cb_enrollments','cb_assignments','cb_materials','cb_material_versions',
    'cb_submissions','cb_submission_files','cb_announcements','cb_activity','cb_sessions','cb_api_clients','cb_oauth_codes',
    'cb_access_tokens','cb_idempotency'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

revoke all on all tables in schema coursebridge from public;
revoke execute on all functions in schema coursebridge from public;
grant usage on schema coursebridge to cb_app, cb_runtime;
grant select (id, role, display_name) on cb_people to cb_app;
grant select, insert, update on cb_classes, cb_assignments, cb_materials, cb_announcements to cb_app;
grant select, update on cb_enrollments to cb_app;
grant select, insert on cb_material_versions, cb_activity to cb_app;
grant select, insert, update on cb_submissions to cb_app;
grant select, insert, delete on cb_submission_files to cb_app;
grant execute on function cb_uid(), cb_owns_class(uuid), cb_enrolled(uuid), cb_assignment_class(uuid),
  cb_assignment_published(uuid), cb_submission_class(uuid), cb_submission_student(uuid), cb_material_class(uuid),
  cb_shares_class(uuid), cb_join_class(text) to cb_app;
grant execute on function cb_assignment_access(uuid, uuid) to cb_runtime;
grant select on cb_people, cb_api_clients to cb_runtime;
grant select, insert, update, delete on cb_sessions, cb_oauth_codes, cb_access_tokens, cb_idempotency to cb_runtime;
-- cb_sessions, cb_api_clients, cb_oauth_codes, cb_access_tokens, cb_idempotency: no cb_app grants.

do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'coursebridge' and policyname like 'cbp_%' loop
    execute format('drop policy %I on %I', r.policyname, r.tablename);
  end loop;
end $$;

create policy cbp_identity_runtime on cb_people for select to cb_runtime using (true);
create policy cbp_client_runtime on cb_api_clients for select to cb_runtime using (true);
create policy cbp_sessions_runtime on cb_sessions to cb_runtime using (true) with check (true);
create policy cbp_codes_runtime on cb_oauth_codes to cb_runtime using (true) with check (true);
create policy cbp_tokens_runtime on cb_access_tokens to cb_runtime using (true) with check (true);
create policy cbp_receipts_runtime on cb_idempotency to cb_runtime using (true) with check (true);

create policy cbp_people on cb_people for select using (id = cb_uid() or cb_shares_class(id));

create policy cbp_classes_teacher on cb_classes for all using (owner_id = cb_uid()) with check (owner_id = cb_uid());
create policy cbp_classes_student on cb_classes for select using (cb_enrolled(id));

create policy cbp_enroll_teacher on cb_enrollments for all using (cb_owns_class(class_id)) with check (cb_owns_class(class_id));
create policy cbp_enroll_student on cb_enrollments for select using (student_id = cb_uid());

create policy cbp_asg_teacher on cb_assignments for all using (cb_owns_class(class_id)) with check (cb_owns_class(class_id));
create policy cbp_asg_student on cb_assignments for select using (state = 'published' and cb_enrolled(class_id));

create policy cbp_mat_teacher on cb_materials for all using (cb_owns_class(class_id)) with check (cb_owns_class(class_id));
create policy cbp_mat_student on cb_materials for select using (deleted_at is null and cb_enrolled(class_id));
create policy cbp_matv_teacher on cb_material_versions for all
  using (cb_owns_class((select class_id from cb_materials m where m.id = material_id)))
  with check (cb_owns_class((select class_id from cb_materials m where m.id = material_id)));
create policy cbp_matv_student on cb_material_versions for select using (cb_enrolled(cb_material_class(material_id)));

create policy cbp_sub_teacher on cb_submissions for all
  using (cb_owns_class(cb_assignment_class(assignment_id))) with check (cb_owns_class(cb_assignment_class(assignment_id)));
create policy cbp_sub_student on cb_submissions for all
  using (student_id = cb_uid())
  with check (student_id = cb_uid() and cb_assignment_published(assignment_id) and cb_enrolled(cb_assignment_class(assignment_id)));

create policy cbp_subf_teacher on cb_submission_files for select using (cb_owns_class(cb_submission_class(submission_id)));
create policy cbp_subf_student on cb_submission_files for all
  using (cb_submission_student(submission_id) = cb_uid()) with check (cb_submission_student(submission_id) = cb_uid());

create policy cbp_ann_teacher on cb_announcements for all using (cb_owns_class(class_id)) with check (cb_owns_class(class_id));
create policy cbp_ann_student on cb_announcements for select using (cb_enrolled(class_id));

create policy cbp_act_teacher on cb_activity for select using (cb_owns_class(class_id));
create policy cbp_act_insert on cb_activity for insert with check (actor_id = cb_uid() and (cb_owns_class(class_id) or cb_enrolled(class_id)));
