-- Add the existing Class 3 AI Starter lab to databases created before it was added.
-- Safe to run again.

alter table public.students drop constraint if exists students_grade_check;
alter table public.students add constraint students_grade_check check (grade between 3 and 8);

alter table public.teacher_grades drop constraint if exists teacher_grades_grade_check;
alter table public.teacher_grades add constraint teacher_grades_grade_check check (grade between 3 and 8);

alter table public.courses drop constraint if exists courses_grade_check;
alter table public.courses add constraint courses_grade_check check (grade between 3 and 8);

alter table public.coupons drop constraint if exists coupons_grade_check;
alter table public.coupons add constraint coupons_grade_check check (grade between 3 and 8);

alter table public.orders drop constraint if exists orders_grade_check;
alter table public.orders add constraint orders_grade_check check (grade between 3 and 8);

alter table public.enrolments drop constraint if exists enrolments_grade_check;
alter table public.enrolments add constraint enrolments_grade_check check (grade between 3 and 8);

alter table public.lab_state drop constraint if exists lab_state_grade_check;
alter table public.lab_state add constraint lab_state_grade_check check (grade between 3 and 8);

alter table public.progress drop constraint if exists progress_grade_check;
alter table public.progress add constraint progress_grade_check check (grade between 3 and 8);

alter table public.announcements drop constraint if exists announcements_grade_check;
alter table public.announcements add constraint announcements_grade_check check (grade between 3 and 8);

alter table public.catalog_courses drop constraint if exists catalog_courses_grade_check;
alter table public.catalog_courses add constraint catalog_courses_grade_check check (grade between 3 and 8);

insert into public.courses (grade, slug, title, tagline, description, lab_name, price_paise, is_active) values
  (3, 'class-3', 'Class 3 · What can AI do with words and sounds?', 'Meet AI through speech, text and chatbots',
   'Connect blocks into AI pipelines, use speech and text, and build chatbots that respond. Learn how computers hear, read, understand and speak without writing code.',
   'AI Starter IDE', 199900, true)
on conflict (grade) do nothing;

insert into public.catalog_courses
  (slug, title, subtitle, summary, emoji, color, audience, duration, format, price_paise, price_note, grade,
   highlights, requirements, is_published, sort_order)
select
  'class-3', 'Class 3 · What can AI do with words and sounds?', c.tagline, c.description,
  '🤖', '#f97316', 'Ages 7–9', 'Full academic year', c.lab_name || ' in the browser',
  c.price_paise, 'per student · academic year', c.grade,
  array['Speech, text & chatbots', 'AI pipelines', 'Build with blocks', c.lab_name || ' in the browser',
        'Lesson plan & progress tracking', 'Work saved to your account'],
  array['Laptop or desktop with a webcam', 'Chrome or Edge'], c.is_active, c.grade
from public.courses c
where c.grade = 3
on conflict do nothing;
