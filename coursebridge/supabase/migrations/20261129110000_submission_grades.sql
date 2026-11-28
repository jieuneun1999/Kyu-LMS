-- Publish numerical grades alongside the existing return transaction.
set local search_path = coursebridge, pg_catalog, pg_temp;

create table if not exists cb_submission_grades (
  submission_id uuid primary key references cb_submissions(id) on delete cascade,
  teacher_id uuid not null references cb_people(id),
  score numeric(10,2) not null check (score >= 0 and score <= max_points),
  max_points integer not null check (max_points between 0 and 1000),
  published_at timestamptz not null default now()
);
alter table cb_submission_grades enable row level security;
alter table cb_submission_grades force row level security;
revoke all on cb_submission_grades from public;
grant select, insert on cb_submission_grades to cb_app;

drop policy if exists cbp_grade_visible on cb_submission_grades;
create policy cbp_grade_visible on cb_submission_grades for select to cb_app using (
  cb_owns_class(cb_submission_class(submission_id)) or cb_submission_student(submission_id) = cb_uid()
);
drop policy if exists cbp_grade_publish on cb_submission_grades;
create policy cbp_grade_publish on cb_submission_grades for insert to cb_app with check (
  teacher_id = cb_uid() and cb_owns_class(cb_submission_class(submission_id))
  and exists (
    select 1 from cb_submissions s join cb_assignments a on a.id = s.assignment_id
    where s.id = submission_id and s.status = 'returned' and a.max_points = cb_submission_grades.max_points
  )
);
revoke all on coursebridge.cb_submission_grades from anon, authenticated, cb_runtime;
