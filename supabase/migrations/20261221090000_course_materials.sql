-- =====================================================================
-- Course lessons and links that open only after payment.
--
-- One row per lesson: a title, a note and a link (YouTube video, live class
-- link, document). Admins add them at Admin > Courses > (course).
--
-- RLS is on with NO policies and no grants to visitors or signed-in users:
-- only the server reads this table, after it has checked that the student
-- paid for (or was given) the course.
-- Run this in the Supabase SQL editor. It is safe to run more than once.
-- =====================================================================

create table if not exists public.course_materials (
  id          uuid primary key default gen_random_uuid(),
  course_id   uuid not null references public.catalog_courses (id) on delete cascade,
  title       text not null check (length(btrim(title)) between 1 and 160),
  note        text not null default '' check (length(note) <= 4000),
  url         text not null default '' check (url = '' or (url ~* '^https?://' and length(url) <= 1000)),
  position    integer not null default 10 check (position between 0 and 10000),
  created_at  timestamptz not null default now()
);
create index if not exists course_materials_course on public.course_materials (course_id, position, created_at);

alter table public.course_materials enable row level security;
revoke all on public.course_materials from anon, authenticated;
grant all on public.course_materials to service_role;

-- The server confirms payments with these two functions. Supabase normally grants this; stated here
-- so that a paid course always opens. Visitors and signed-in users still cannot call them.
grant execute on function public.fulfil_order(uuid, text, text, date, date) to service_role;
grant execute on function public.fulfil_course_order(uuid, text, text) to service_role;
