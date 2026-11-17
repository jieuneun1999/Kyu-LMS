import { createHash } from 'node:crypto';

// Dependency order preserves the provider's existing UUIDs, sessions and receipts.
export const tables = ['cb_people', 'cb_sessions', 'cb_classes', 'cb_enrollments',
  'cb_assignments', 'cb_materials', 'cb_material_versions', 'cb_submissions',
  'cb_submission_files', 'cb_announcements', 'cb_activity', 'cb_api_clients',
  'cb_oauth_codes', 'cb_access_tokens', 'cb_idempotency'];

export const migrations = ['20261114090000_coursebridge.sql',
  '20261114090100_private_storage.sql', '20261117090000_shared_project_isolation.sql'];

export function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort()
    .map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  return JSON.stringify(value);
}

export const hash = value => createHash('sha256').update(value).digest('hex');
export const literal = value => "'" + String(value).replaceAll("'", "''") + "'";

export async function readTables(query, schema) {
  if (!['public', 'coursebridge'].includes(schema)) throw new Error('Invalid source schema');
  await query("set time zone 'UTC'");
  const result = {};
  for (const table of tables) {
    const {rows: [row]} = await query(`select coalesce(jsonb_agg(to_jsonb(t)), '[]'::jsonb) as data from ${schema}.${table} t`);
    result[table] = row.data.sort((a, b) => canonical(a).localeCompare(canonical(b), 'en'));
  }
  return result;
}

export function importSql(snapshot) {
  if (snapshot.version !== 1 || Object.keys(snapshot.tables).sort().join() !== [...tables].sort().join()) {
    throw new Error('Unknown snapshot layout');
  }
  const digest = hash(canonical(snapshot.tables));
  if (digest !== snapshot.rowsSha256) throw new Error('Snapshot integrity mismatch');
  return `begin;
    select pg_advisory_xact_lock(hashtextextended('coursebridge-shared-project-import', 0));
    create table if not exists coursebridge.cb_migration_runs (
      snapshot_sha256 text primary key, imported_at timestamptz not null default now(), counts jsonb not null);
    revoke all on coursebridge.cb_migration_runs from public, anon, authenticated, cb_app, cb_runtime;
    do $transfer$ begin
      if exists(select 1 from coursebridge.cb_migration_runs where snapshot_sha256=${literal(digest)}) then
        return;
      end if;
      if exists(select 1 from coursebridge.cb_migration_runs) then raise exception 'Different snapshot already imported'; end if;
      ${tables.map(t => `if exists(select 1 from coursebridge.${t}) then raise exception 'Target ${t} is not empty'; end if;`).join('\n')}
      ${tables.map(t => `insert into coursebridge.${t} select * from jsonb_populate_recordset(null::coursebridge.${t}, ${literal(JSON.stringify(snapshot.tables[t]))}::jsonb);`).join('\n')}
      insert into coursebridge.cb_migration_runs(snapshot_sha256, counts) values(${literal(digest)},
        ${literal(JSON.stringify(Object.fromEntries(tables.map(t => [t, snapshot.tables[t].length]))))}::jsonb);
    end $transfer$;
    commit;
    select snapshot_sha256, counts from coursebridge.cb_migration_runs;`;
}

export async function schemaSql(readMigration) {
  const inputs = await Promise.all(migrations.map(async name => ({name, sql: await readMigration(name)})));
  // This ledger belongs to CourseBridge, not the existing Kyu Supabase migration history.
  return `begin;
    select pg_advisory_xact_lock(hashtextextended('coursebridge-shared-project-schema', 0));
    create schema if not exists coursebridge;
    revoke all on schema coursebridge from public;
    create table if not exists coursebridge.cb_schema_migrations(name text primary key, sha256 text not null,
      applied_at timestamptz not null default now());
    revoke all on coursebridge.cb_schema_migrations from public, anon, authenticated;
    ${inputs.map(({name, sql}) => `do $ledger$ begin
      if exists(select 1 from coursebridge.cb_schema_migrations where name=${literal(name)} and sha256<>${literal(hash(sql))}) then
        raise exception 'CourseBridge migration checksum changed';
      end if;
      if not exists(select 1 from coursebridge.cb_schema_migrations where name=${literal(name)}) then
        execute ${literal(sql)};
        insert into coursebridge.cb_schema_migrations(name, sha256) values(${literal(name)}, ${literal(hash(sql))});
      end if;
    end $ledger$;`).join('\n')}
    commit;
    select name,sha256 from coursebridge.cb_schema_migrations order by name;`;
}
