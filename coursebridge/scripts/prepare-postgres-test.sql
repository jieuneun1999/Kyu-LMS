create role cb_test_login login noinherit;
grant cb_app, cb_runtime to cb_test_login;

insert into coursebridge.cb_people (id,email,password_hash,role,display_name) values
  ('7f7ca47d-6184-4b77-bb5e-67bfd52828e2','native-teacher@example.test','fixture','teacher','Teacher'),
  ('29a112aa-1165-41bc-b615-c31fbbad507e','native-student@example.test','fixture','student','Student');
insert into coursebridge.cb_classes (id,title,code,section,join_code,owner_id) values
  ('0cf0122a-ed92-416d-8aeb-0647a69d6931','Networking','NET','A','NET987','7f7ca47d-6184-4b77-bb5e-67bfd52828e2');
insert into coursebridge.cb_enrollments (class_id,student_id) values
  ('0cf0122a-ed92-416d-8aeb-0647a69d6931','29a112aa-1165-41bc-b615-c31fbbad507e');
insert into coursebridge.cb_assignments (id,class_id,title,state,due_at) values
  ('667886d0-6129-45bc-b754-c6c5b385f586','0cf0122a-ed92-416d-8aeb-0647a69d6931','Routing review','published',now()+interval '7 days');
