-- =====================================================================
-- Every student must have at least one parent or guardian name:
-- father_name, mother_name or guardian_name (blank / spaces-only do not count).
--
-- The registration form, the server (src/lib/validation.ts) and the Account
-- page check the same rule; this makes the database refuse any other path too
-- (for example a sign-up sent straight to the auth API).
--
-- NOT VALID: rows that already exist are not checked (so this cannot fail on
-- old data), but every new or updated row is. To find old rows that break the
-- rule, run the SELECT at the bottom; after fixing them you can run
--   alter table public.students validate constraint students_parent_name_required;
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- =====================================================================

alter table public.students drop constraint if exists students_parent_name_required;
alter table public.students
  add constraint students_parent_name_required check (
    coalesce(nullif(btrim(father_name), ''), nullif(btrim(mother_name), ''), nullif(btrim(guardian_name), '')) is not null
  ) not valid;

-- Old rows without any parent or guardian name (fix these, then VALIDATE as above):
-- select user_id, first_name, last_name, parent_email from public.students
--  where coalesce(nullif(btrim(father_name), ''), nullif(btrim(mother_name), ''), nullif(btrim(guardian_name), '')) is null;
