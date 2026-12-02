-- =====================================================================
-- Schools: teachers see only the students of THEIR school.
--
-- There is no separate list of schools to maintain. A school is the school name
-- students give when registering; spelling of case and spaces does not matter
-- ("KPL School", "kpl  school " are the same school). Admin -> Schools lists them.
--
--  * students.school_key      normalised school name (filled automatically).
--  * teacher_grades           now (teacher, school, class): "Class 4 at KPL School".
--                             A teacher sees only students of that school in that class.
--  * announcements.school_key an announcement for one school (null = every school).
--  * The school name is required (not blank) and families cannot change it
--    themselves after registering; an admin can.
--
-- Existing teacher assignments had no school, so they are removed: give teachers
-- their school and classes again in Admin -> Teachers & admins.
-- Run once in the Supabase SQL editor (after the earlier migrations). Safe to run again.
-- =====================================================================

create or replace function public.school_key(name text) returns text
language sql immutable as $$ select lower(regexp_replace(btrim(coalesce(name, '')), '\s+', ' ', 'g')) $$;

-- ---------------------------------------------------------------- students
alter table public.students add column if not exists school_key text
  generated always as (lower(regexp_replace(btrim(coalesce(school_name, '')), '\s+', ' ', 'g'))) stored;
create index if not exists students_school_key on public.students (school_key, grade);

-- School name is mandatory: at least 2 real characters.
alter table public.students drop constraint if exists students_school_name_required;
alter table public.students add constraint students_school_name_required
  check (length(btrim(school_name)) >= 2) not valid;

-- ---------------------------------------------------------------- teacher_grades: (teacher, school, class)
alter table public.teacher_grades add column if not exists school_name text;
delete from public.teacher_grades where school_name is null or btrim(school_name) = '';
alter table public.teacher_grades alter column school_name set not null;
alter table public.teacher_grades add column if not exists school_key text
  generated always as (lower(regexp_replace(btrim(coalesce(school_name, '')), '\s+', ' ', 'g'))) stored;
do $$ begin
  if exists (select 1 from pg_constraint where conname = 'teacher_grades_pkey'
             and pg_get_constraintdef(oid) not like '%school_key%') then
    alter table public.teacher_grades drop constraint teacher_grades_pkey;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'teacher_grades_pkey') then
    alter table public.teacher_grades add constraint teacher_grades_pkey primary key (teacher_id, school_key, grade);
  end if;
end $$;

-- ---------------------------------------------------------------- announcements for one school
alter table public.announcements add column if not exists school_key text;

-- ---------------------------------------------------------------- helpers
-- Does the signed-in teacher teach class g at school k?
create or replace function public.teaches_at(k text, g smallint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teacher_grades t join public.profiles p on p.id = t.teacher_id
     where t.teacher_id = auth.uid() and p.role = 'teacher' and t.school_key = k and t.grade = g)
$$;

-- The signed-in student's school.
create or replace function public.my_school() returns text
language sql stable security definer set search_path = public as $$
  select school_key from public.students where user_id = auth.uid()
$$;

-- ---------------------------------------------------------------- policies
-- Progress is read by the server for teachers (only their school), so no teacher rule here.
drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "read announcements" on public.announcements;
create policy "read announcements" on public.announcements for select to authenticated
  using (
    public.is_admin()
    or (school_key is not null and grade is not null and public.teaches_at(school_key, grade))
    or (
      (school_key is null or school_key = public.my_school())
      and (grade is null
        or exists (select 1 from public.students s where s.user_id = auth.uid() and s.grade = announcements.grade)
        or exists (select 1 from public.enrolments e where e.user_id = auth.uid() and e.grade = announcements.grade and not e.revoked))
    )
  );
drop policy if exists "teachers post to their classes" on public.announcements;
create policy "teachers post to their classes" on public.announcements for insert to authenticated
  with check (created_by = auth.uid() and (public.is_admin()
    or (grade is not null and school_key is not null and public.teaches_at(school_key, grade))));

-- ---------------------------------------------------------------- families cannot change school
create or replace function public.students_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.user_id := old.user_id;
    new.grade := old.grade;
    new.school_name := old.school_name;      -- decides which teachers see the student
    new.first_name := old.first_name;
    new.last_name := old.last_name;
    new.date_of_birth := old.date_of_birth;
    new.parent_consent := old.parent_consent;
    new.camera_consent := old.camera_consent;
    new.consent_version := old.consent_version;
    new.consent_at := old.consent_at;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;
