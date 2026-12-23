-- =====================================================================
-- Course catalog: courses that admins create and whose public page
-- (/courses/<slug>) they customise, plus orders and enrolments for
-- courses that are NOT one of the Class 3-8 labs.
--
--  * catalog_courses   one row per course page. A row may be linked to a
--                      class lab (grade 3-8); such courses keep using the
--                      existing courses / orders / enrolments tables and
--                      checkout, so labs and access work exactly as before.
--  * course_orders     payments for courses without a class lab.
--  * course_enrolments who has bought which of those courses.
--
-- Writes happen only on the server with the service-role key (admin pages,
-- checkout routes, Razorpay webhook). The public can read published pages;
-- a signed-in user can read their own orders and enrolments.
-- Run this in the Supabase SQL editor (or `supabase db push`).
-- =====================================================================

create table if not exists public.catalog_courses (
  id            uuid primary key default gen_random_uuid(),
  slug          text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title         text not null check (length(title) between 2 and 120),
  subtitle      text not null default '' check (length(subtitle) <= 200),
  summary       text not null default '' check (length(summary) <= 2000),
  emoji         text not null default '📘' check (length(emoji) <= 16),
  color         text not null default '#5b4bff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  audience      text not null default '' check (length(audience) <= 80),   -- e.g. "Ages 9-11"
  duration      text not null default '' check (length(duration) <= 80),   -- e.g. "8 weeks"
  format        text not null default '' check (length(format) <= 120),   -- e.g. "Online lab in the browser"
  price_paise   integer not null default 0 check (price_paise between 0 and 10000000),
  price_note    text not null default '' check (length(price_note) <= 120), -- e.g. "per student, one-time"
  grade         smallint check (grade between 3 and 8),                     -- linked class lab (optional)
  highlights    text[] not null default '{}',
  outcomes      text[] not null default '{}',
  requirements  text[] not null default '{}',
  modules       jsonb not null default '[]'::jsonb check (jsonb_typeof(modules) = 'array'),  -- [{title, description}]
  faqs          jsonb not null default '[]'::jsonb check (jsonb_typeof(faqs) = 'array'),     -- [{q, a}]
  cta_label     text not null default '' check (length(cta_label) <= 60),
  is_published  boolean not null default false,
  sort_order    integer not null default 100,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- One page per class lab.
create unique index if not exists catalog_courses_grade_key on public.catalog_courses (grade) where grade is not null;
create index if not exists catalog_courses_listing on public.catalog_courses (is_published, sort_order);

create table if not exists public.course_orders (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  course_id           uuid not null references public.catalog_courses (id) on delete restrict,
  list_price_paise    integer not null check (list_price_paise >= 0),
  discount_paise      integer not null default 0 check (discount_paise >= 0),
  amount_paise        integer not null check (amount_paise >= 0),
  coupon_code         text,
  status              text not null default 'created' check (status in ('created', 'paid', 'failed')),
  razorpay_order_id   text unique,
  razorpay_payment_id text,
  method              text,
  failure_reason      text,
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
create index if not exists course_orders_user on public.course_orders (user_id);
create index if not exists course_orders_course on public.course_orders (course_id);

create table if not exists public.course_enrolments (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  course_id   uuid not null references public.catalog_courses (id) on delete restrict,
  order_id    uuid references public.course_orders (id) on delete set null,
  source      text not null default 'payment' check (source in ('payment', 'coupon', 'admin')),
  created_at  timestamptz not null default now(),
  unique (user_id, course_id)
);

-- ---------------------------------------------------------------- row level security
alter table public.catalog_courses   enable row level security;
alter table public.course_orders     enable row level security;
alter table public.course_enrolments enable row level security;

drop policy if exists "published courses are public" on public.catalog_courses;
create policy "published courses are public" on public.catalog_courses
  for select to anon, authenticated using (is_published);

drop policy if exists "own course orders" on public.course_orders;
create policy "own course orders" on public.course_orders
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "own course enrolments" on public.course_enrolments;
create policy "own course enrolments" on public.course_enrolments
  for select to authenticated using (user_id = auth.uid());

-- Keep updated_at current.
create or replace function public.catalog_courses_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists catalog_courses_touch on public.catalog_courses;
create trigger catalog_courses_touch before update on public.catalog_courses
  for each row execute function public.catalog_courses_touch();

-- ---------------------------------------------------------------- fulfil a paid order (idempotent)
-- Called by /api/courses/verify and the Razorpay webhook. Safe to call twice.
create or replace function public.fulfil_course_order(p_order_id uuid, p_payment_id text, p_method text)
returns void language plpgsql security definer set search_path = public as $$
declare o public.course_orders;
begin
  select * into o from public.course_orders where id = p_order_id for update;
  if not found then raise exception 'course order % not found', p_order_id; end if;
  if o.status = 'paid' then return; end if;
  update public.course_orders
     set status = 'paid', paid_at = now(), razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id), method = p_method
   where id = p_order_id;
  insert into public.course_enrolments (user_id, course_id, order_id, source)
  values (o.user_id, o.course_id, o.id, case when p_payment_id is null then 'coupon' else 'payment' end)
  on conflict (user_id, course_id) do nothing;
  if o.coupon_code is not null then
    update public.coupons set used_count = used_count + 1 where code = o.coupon_code;
  end if;
end $$;
revoke all on function public.fulfil_course_order(uuid, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- pages for the existing classes
-- Every Class 3-8 lab gets a page the admin can customise. Prices for these stay in
-- public.courses (the admin editor keeps both in step).
insert into public.catalog_courses
  (slug, title, subtitle, summary, emoji, color, audience, duration, format, price_paise, price_note, grade, highlights, requirements, is_published, sort_order)
select
  'class-' || c.grade,
  'Class ' || c.grade || ' · ' || coalesce(nullif(trim(split_part(c.title, '·', 2)), ''), c.title),
  c.tagline, c.description,
  m.emoji, m.color, m.age, 'Full academic year', c.lab_name || ' in the browser',
  c.price_paise, 'per student · academic year', c.grade,
  m.skills || array[c.lab_name || ' in the browser', 'Lesson plan & progress tracking', 'Work saved to your account'],
  array['Laptop or desktop with a webcam', 'Chrome or Edge'],
  c.is_active, c.grade
from public.courses c
join (values
  (3, '🤖', '#f97316', 'Ages 7–9', array['Speech, text & chatbots', 'AI pipelines', 'Build with blocks']),
  (4, '🧩', '#f59e0b', 'Ages 8–10', array['Rules vs learning', 'Teach with photos', 'Why AI fails']),
  (5, '🐍', '#ef476f', 'Ages 9–11', array['Python foundations', 'Face recognition', 'Train vs test']),
  (6, '✋', '#06b6d4', 'Ages 10–12', array['Event-driven code', 'Gesture games', 'Code your own model']),
  (7, '🛰️', '#8b5cf6', 'Ages 11–13', array['Face ID & pose', 'Mini language model', 'Fairness audits']),
  (8, '🧠', '#16a34a', 'Ages 12–14', array['Neural networks from scratch', 'Precision, recall & audits', 'RAG chatbots & AI safety'])
) as m (grade, emoji, color, age, skills) on m.grade = c.grade
on conflict do nothing;
