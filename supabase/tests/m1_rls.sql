begin;

create function pg_temp.assert_true(ok boolean, message text) returns void
language plpgsql as $$ begin
  if ok is distinct from true then raise exception 'M1 assertion failed: %', message; end if;
end $$;

insert into auth.users(id, email, raw_user_meta_data) values
('a1000000-0000-4000-8000-000000000001', 'm1-a@example.invalid', '{"full_name":"Student A"}'),
('b1000000-0000-4000-8000-000000000002', 'm1-b@example.invalid', '{"full_name":"Student B"}');

insert into public.connected_accounts(id,user_id,provider,provider_user_id) values
('a2000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','google_classroom','a'),
('b2000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','google_classroom','b');
insert into public.courses(id,user_id,connected_account_id,provider,external_course_id,name) values
('a3000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','google_classroom','a-course','A course'),
('b3000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','google_classroom','b-course','B course');
insert into public.academic_items(id,user_id,connected_account_id,course_id,provider,external_id,type,title) values
('a4000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','a3000000-0000-4000-8000-000000000001','google_classroom','a-item','assignment','A assignment'),
('b4000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','b3000000-0000-4000-8000-000000000002','google_classroom','b-item','assignment','B assignment');
insert into public.personal_task_states(user_id,item_id) select user_id,id from public.academic_items;
insert into public.resource_links(user_id,item_id,title,url) select user_id,id,'Resource','https://example.invalid/material' from public.academic_items;
insert into public.sync_runs(user_id,connected_account_id,provider,status) select user_id,id,provider,'pending' from public.connected_accounts;
insert into public.activity_events(user_id,item_id,kind,summary) select user_id,id,'fixture','Synthetic security fixture' from public.academic_items;
insert into public.submission_attempts(id,user_id,item_id,connected_account_id,provider,idempotency_key) values
('a5000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001','a2000000-0000-4000-8000-000000000001','google_classroom',gen_random_uuid()),
('b5000000-0000-4000-8000-000000000002','b1000000-0000-4000-8000-000000000002','b4000000-0000-4000-8000-000000000002','b2000000-0000-4000-8000-000000000002','google_classroom',gen_random_uuid());
insert into public.submission_resources(user_id,attempt_id,provider_resource_id,attachment_state) select user_id,id,'fixture','uploaded' from public.submission_attempts;
insert into public.provider_submissions(user_id,item_id,provider,provider_submission_id,official_state,last_verified_at)
select user_id,id,provider,'fixture','unknown',now() from public.academic_items;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"a1000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
select pg_temp.assert_true((select full_name = 'Student A' from public.profiles),'profile trigger');

do $$
declare t text; visible integer; changed integer;
begin
  foreach t in array array['profiles','connected_accounts','courses','academic_items','resource_links','personal_task_states','sync_runs','activity_events','submission_attempts','submission_resources','provider_submissions'] loop
    execute format('select count(*) from public.%I',t) into visible;
    perform pg_temp.assert_true(visible = 1, t || ': only A is visible');
    if t in ('profiles','academic_items','personal_task_states') then
      if t = 'profiles' then
        execute format('update public.%I set full_name = ''hacked'' where user_id = ''b1000000-0000-4000-8000-000000000002''',t);
      elsif t = 'academic_items' then
        execute format('update public.%I set title = ''hacked'' where user_id = ''b1000000-0000-4000-8000-000000000002''',t);
      else
        execute format('update public.%I set priority = ''high'' where user_id = ''b1000000-0000-4000-8000-000000000002''',t);
      end if;
      get diagnostics changed = row_count;
      perform pg_temp.assert_true(changed = 0, t || ': B update blocked');
    else
      begin
        execute format('update public.%I set user_id = user_id',t);
        raise exception 'M1 metadata write was permitted on %',t;
      exception when insufficient_privilege then null; end;
    end if;
    begin
      execute format('delete from public.%I where user_id = ''b1000000-0000-4000-8000-000000000002''',t);
      get diagnostics changed = row_count;
      perform pg_temp.assert_true(changed = 0, t || ': B delete blocked');
    exception when insufficient_privilege then null; end;
  end loop;
end $$;

insert into public.academic_items(id,user_id,provider,type,title) values
('a6000000-0000-4000-8000-000000000001','a1000000-0000-4000-8000-000000000001','personal','personal_task','A manual contract');
insert into public.personal_task_states(user_id,item_id) values ('a1000000-0000-4000-8000-000000000001','a6000000-0000-4000-8000-000000000001');
update public.academic_items set title='A changed' where id='a6000000-0000-4000-8000-000000000001';
select pg_temp.assert_true((select title='A changed' from public.academic_items where id='a6000000-0000-4000-8000-000000000001'),'own manual update');

do $$ begin
  begin
    insert into public.academic_items(user_id,provider,type,title) values ('b1000000-0000-4000-8000-000000000002','personal','personal_task','forged');
    raise exception 'M1 forged insert permitted';
  exception when insufficient_privilege then null; end;
  begin
    update public.academic_items set user_id='b1000000-0000-4000-8000-000000000002' where id='a6000000-0000-4000-8000-000000000001';
    raise exception 'M1 ownership transfer permitted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.personal_task_states(user_id,item_id) values ('a1000000-0000-4000-8000-000000000001','b4000000-0000-4000-8000-000000000002');
    raise exception 'M1 cross-owner foreign key permitted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.provider_submissions(user_id,item_id,provider,provider_submission_id,official_state,last_verified_at,submitted_at)
    values ('a1000000-0000-4000-8000-000000000001','a4000000-0000-4000-8000-000000000001','google_classroom','forged','submitted',now(),now());
    raise exception 'M1 forged official status permitted';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claims','{"sub":"b1000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
select pg_temp.assert_true((select full_name='Student B' from public.profiles),'B sees B profile');
select pg_temp.assert_true((select count(*)=1 from public.academic_items),'B cannot read A manual item');
select pg_temp.assert_true((select title='B assignment' from public.academic_items),'B assignment unchanged');

reset role;
select pg_temp.assert_true((select count(*)>=11 and bool_and(rowsecurity) from pg_tables where schemaname='public'),'all application tables have RLS');
select 'M1 RLS PASS: two identities; ownership, writes, grants, foreign keys and official-state protection' as result;
rollback;
