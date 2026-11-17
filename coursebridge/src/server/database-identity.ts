import "server-only";
import type { Tx } from "./db.ts";

type IdentityChecks = { login_safe: boolean; groups_safe: boolean; memberships_safe: boolean; data_isolated: boolean; routines_isolated: boolean; ownership_safe: boolean };

export async function verifyDatabaseIdentity(tx: Tx) {
  const { rows: [identity] } = await tx.query<IdentityChecks>(`
    with login as (select * from pg_roles where rolname=session_user),
      groups as (select * from pg_roles where rolname in ('cb_app','cb_runtime')),
      actors as (select * from pg_roles where rolname in (session_user,'cb_app','cb_runtime'))
    select
      (select not (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolreplication or rolinherit) from login) as login_safe,
      (select count(*)=2 and bool_and(not (rolsuper or rolbypassrls or rolcreatedb or rolcreaterole or rolreplication or rolcanlogin or rolinherit)) from groups) as groups_safe,
      pg_has_role(session_user,'cb_app','MEMBER') and pg_has_role(session_user,'cb_runtime','MEMBER')
        and not exists (select 1 from pg_roles r where r.rolname not in (session_user,'cb_app','cb_runtime') and pg_has_role(session_user,r.oid,'MEMBER'))
        and not exists (select 1 from pg_auth_members m join login l on l.oid=m.member where m.admin_option) as memberships_safe,
      not exists (
        select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace cross join actors r
        where n.nspname in ('public','kyu_private','auth','storage') and c.relkind in ('r','p','v','m','f')
          and (has_table_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
            or has_any_column_privilege(r.oid,c.oid,'SELECT,INSERT,UPDATE,REFERENCES'))
      ) as data_isolated,
      not exists (
        select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace cross join actors r
        where n.nspname='public' and p.prosecdef and p.prorettype<>'pg_catalog.trigger'::regtype
          and has_function_privilege(r.oid,p.oid,'EXECUTE')
      ) as routines_isolated,
      not exists (
        select 1 from pg_namespace n cross join actors r where n.nspname in ('public','coursebridge','kyu_private','auth','storage')
          and has_schema_privilege(r.oid,n.oid,'CREATE')
      ) and not exists (
        select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace join pg_roles r on r.oid=c.relowner
        where n.nspname='coursebridge' and r.rolname in (session_user,'cb_app','cb_runtime')
      ) as ownership_safe`);
  const checks: (keyof IdentityChecks)[] = ["login_safe", "groups_safe", "memberships_safe", "data_isolated", "routines_isolated", "ownership_safe"];
  if (!identity || !checks.every(key => identity[key] === true)) throw new Error("CourseBridge database identity is not isolated");
}
