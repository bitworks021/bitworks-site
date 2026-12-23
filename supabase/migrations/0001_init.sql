-- =====================================================================
-- BITworks AI Lab: base database (run this FIRST on a new Supabase project)
--
-- Order on a new project (Supabase -> SQL Editor, one file at a time):
--   1. supabase/migrations/0001_init.sql                          (this file)
--   2. supabase/migrations/20261130120000_course_catalog.sql
--   3. supabase/migrations/20261201090000_parent_name_required.sql
-- Every file is safe to run again.
--
-- Security model
--  * Row Level Security is ON for every table. Families read only their own rows;
--    admins (profiles.role = 'admin') read everything.
--  * Payments, enrolments, coupons, roles and the audit log are written only by the
--    server with the service-role key (it bypasses RLS). Signed-in users cannot
--    give themselves access, change their role or change prices.
--  * A new sign-up creates its profile and student row from the registration
--    form (handle_new_user trigger), so no client ever inserts a student row.
-- =====================================================================

-- ---------------------------------------------------------------- tables
create table if not exists public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  email       text,
  full_name   text not null default '',
  role        text not null default 'student' check (role in ('student', 'teacher', 'admin')),
  created_at  timestamptz not null default now()
);
create index if not exists profiles_email on public.profiles (lower(email));

create table if not exists public.students (
  user_id         uuid primary key references auth.users (id) on delete cascade,
  first_name      text not null check (length(first_name) between 1 and 60),
  last_name       text not null check (length(last_name) between 1 and 60),
  date_of_birth   date not null,
  gender          text check (gender in ('female', 'male', 'other', 'prefer_not')),
  grade           smallint not null check (grade between 3 and 8),          -- home class
  school_name     text not null check (length(school_name) <= 160),
  school_board    text,
  school_city     text not null check (length(school_city) <= 80),
  section         text check (length(section) <= 10),
  roll_number     text check (length(roll_number) <= 20),
  address_line1   text not null check (length(address_line1) <= 200),
  address_line2   text check (length(address_line2) <= 200),
  city            text not null check (length(city) <= 80),
  district        text check (length(district) <= 80),
  state           text not null,
  pincode         text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  father_name     text check (length(father_name) <= 100),
  mother_name     text check (length(mother_name) <= 100),
  guardian_name   text check (length(guardian_name) <= 100),
  registered_by   text not null check (registered_by in ('father', 'mother', 'guardian')),
  parent_phone    text not null check (parent_phone ~ '^[6-9][0-9]{9}$'),
  alt_phone       text check (alt_phone ~ '^[6-9][0-9]{9}$'),
  parent_email    text not null,
  parent_consent  boolean not null check (parent_consent),                   -- verified parental consent (DPDP)
  camera_consent  boolean not null default false,
  updates_opt_in  boolean not null default false,
  consent_version text not null default '',
  consent_at      timestamptz not null default now(),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index if not exists students_grade on public.students (grade);

-- Classes a teacher may see.
create table if not exists public.teacher_grades (
  teacher_id  uuid not null references public.profiles (id) on delete cascade,
  grade       smallint not null check (grade between 3 and 8),
  primary key (teacher_id, grade)
);

-- One row per class lab (Class 3-8): the price and on-sale flag used by the class checkout.
create table if not exists public.courses (
  grade        smallint primary key check (grade between 3 and 8),
  slug         text not null unique,
  title        text not null,
  tagline      text not null default '',
  description  text not null default '',
  lab_name     text not null default '',
  price_paise  integer not null check (price_paise between 0 and 10000000),
  is_active    boolean not null default true
);

create table if not exists public.coupons (
  code         text primary key check (code ~ '^[A-Z0-9_-]{3,30}$'),
  percent_off  integer not null check (percent_off between 1 and 100),
  grade        smallint check (grade between 3 and 8),   -- null = any class / course
  max_uses     integer check (max_uses > 0),
  used_count   integer not null default 0,
  valid_until  date,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create sequence if not exists public.receipt_seq;

-- Payments for class labs.
create table if not exists public.orders (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users (id) on delete cascade,
  grade               smallint not null references public.courses (grade),
  academic_year       text not null check (academic_year ~ '^[0-9]{4}-[0-9]{2}$'),
  list_price_paise    integer not null check (list_price_paise >= 0),
  discount_paise      integer not null default 0 check (discount_paise >= 0),
  amount_paise        integer not null check (amount_paise >= 0),
  coupon_code         text,
  status              text not null default 'created' check (status in ('created', 'paid', 'failed')),
  razorpay_order_id   text unique,
  razorpay_payment_id text,
  method              text,
  failure_reason      text,
  receipt_no          text unique,
  created_at          timestamptz not null default now(),
  paid_at             timestamptz
);
create index if not exists orders_user on public.orders (user_id);
create index if not exists orders_status_year on public.orders (status, academic_year);

-- Access to a class lab for one academic year. A student may have several classes.
create table if not exists public.enrolments (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users (id) on delete cascade,
  grade          smallint not null check (grade between 3 and 8),
  academic_year  text not null check (academic_year ~ '^[0-9]{4}-[0-9]{2}$'),
  valid_from     date not null,
  valid_until    date not null check (valid_until >= valid_from),
  source         text not null default 'payment' check (source in ('payment', 'coupon', 'admin')),
  order_id       uuid references public.orders (id) on delete set null,
  revoked        boolean not null default false,
  created_at     timestamptz not null default now(),
  unique (user_id, grade, academic_year)
);
create index if not exists enrolments_grade on public.enrolments (grade, academic_year);

-- Saved lab work (one blob per student per class).
create table if not exists public.lab_state (
  user_id     uuid not null references auth.users (id) on delete cascade,
  grade       smallint not null check (grade between 3 and 8),
  data        jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (user_id, grade)
);
create index if not exists lab_state_grade on public.lab_state (grade);

-- Lessons / experiments a student has completed.
create table if not exists public.progress (
  user_id     uuid not null references auth.users (id) on delete cascade,
  grade       smallint not null check (grade between 3 and 8),
  item        text not null check (length(item) <= 200),
  first_seen  timestamptz not null default now(),
  primary key (user_id, grade, item)
);
create index if not exists progress_grade on public.progress (grade);

create table if not exists public.announcements (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(title) between 3 and 120),
  body        text not null check (length(body) between 3 and 2000),
  grade       smallint check (grade between 3 and 8),   -- null = everyone
  pinned      boolean not null default false,
  created_by  uuid references auth.users (id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Privacy requests (DPDP): deletion / data requests from families.
create table if not exists public.data_requests (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  kind        text not null check (kind in ('delete', 'export', 'correct')),
  note        text not null default '' check (length(note) <= 1000),
  status      text not null default 'open' check (status in ('open', 'done', 'rejected')),
  created_at  timestamptz not null default now()
);

create table if not exists public.audit_log (
  id          bigint generated always as identity primary key,
  actor       uuid,
  action      text not null,
  target      text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists audit_log_created on public.audit_log (created_at desc);

-- ---------------------------------------------------------------- helpers for policies
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin')
$$;

create or replace function public.teaches(g smallint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.teacher_grades t join public.profiles p on p.id = t.teacher_id
     where t.teacher_id = auth.uid() and p.role = 'teacher' and t.grade = g)
$$;

-- ---------------------------------------------------------------- new sign-up -> profile + student row
-- The registration form sends the student's details as sign-up metadata; the server
-- has already checked them (src/lib/validation.ts) and the table checks them again.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, lower(new.email), trim(coalesce(m->>'first_name', '') || ' ' || coalesce(m->>'last_name', '')))
  on conflict (id) do nothing;

  -- Only a family sign-up from the registration form carries these. Staff sign up the same way.
  if m ? 'first_name' and m ? 'grade' then
    insert into public.students (
      user_id, first_name, last_name, date_of_birth, gender, grade,
      school_name, school_board, school_city, section, roll_number,
      address_line1, address_line2, city, district, state, pincode,
      father_name, mother_name, guardian_name, registered_by, parent_phone, alt_phone, parent_email,
      parent_consent, camera_consent, updates_opt_in, consent_version, consent_at)
    values (
      new.id, trim(m->>'first_name'), trim(m->>'last_name'), (m->>'date_of_birth')::date,
      nullif(m->>'gender', ''), (m->>'grade')::smallint,
      trim(m->>'school_name'), nullif(m->>'school_board', ''), trim(m->>'school_city'),
      nullif(m->>'section', ''), nullif(m->>'roll_number', ''),
      trim(m->>'address_line1'), nullif(m->>'address_line2', ''), trim(m->>'city'), nullif(m->>'district', ''),
      m->>'state', m->>'pincode',
      nullif(trim(m->>'father_name'), ''), nullif(trim(m->>'mother_name'), ''), nullif(trim(m->>'guardian_name'), ''),
      m->>'registered_by', m->>'parent_phone', nullif(m->>'alt_phone', ''), lower(m->>'parent_email'),
      coalesce((m->>'parent_consent')::boolean, false), coalesce((m->>'camera_consent')::boolean, false),
      coalesce((m->>'updates_opt_in')::boolean, false), coalesce(m->>'consent_version', ''), now())
    on conflict (user_id) do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in step when a user changes their email.
create or replace function public.handle_user_email() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end $$;
drop trigger if exists on_auth_user_email on auth.users;
create trigger on_auth_user_email after update of email on auth.users
  for each row when (old.email is distinct from new.email) execute function public.handle_user_email();

-- Families may edit their details on the Account page, but not the class, name,
-- date of birth or consent record. Admins (and the server) may change anything.
create or replace function public.students_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    new.user_id := old.user_id;
    new.grade := old.grade;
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
drop trigger if exists students_guard on public.students;
create trigger students_guard before update on public.students
  for each row execute function public.students_guard();

-- ---------------------------------------------------------------- fulfil a paid class order (idempotent)
-- Called by /api/checkout/verify, the Razorpay webhook and the 100% coupon path.
-- Marks the order paid, gives it a receipt number, and creates (or re-activates)
-- the enrolment for exactly that class and academic year. Safe to call twice.
create or replace function public.fulfil_order(
  p_order_id uuid, p_payment_id text, p_method text, p_valid_from date, p_valid_until date)
returns void language plpgsql security definer set search_path = public as $$
declare o public.orders;
begin
  select * into o from public.orders where id = p_order_id for update;
  if not found then raise exception 'order % not found', p_order_id; end if;
  if o.status = 'paid' then return; end if;

  update public.orders
     set status = 'paid', paid_at = now(), failure_reason = null,
         razorpay_payment_id = coalesce(p_payment_id, razorpay_payment_id),
         method = coalesce(p_method, method),
         receipt_no = 'BW-' || left(o.academic_year, 4) || '-' || lpad(nextval('public.receipt_seq')::text, 6, '0')
   where id = p_order_id;

  insert into public.enrolments (user_id, grade, academic_year, valid_from, valid_until, source, order_id, revoked)
  values (o.user_id, o.grade, o.academic_year, p_valid_from, p_valid_until,
          case when p_payment_id is null then 'coupon' else 'payment' end, o.id, false)
  on conflict (user_id, grade, academic_year) do update
     set revoked = false, valid_from = least(enrolments.valid_from, excluded.valid_from),
         valid_until = greatest(enrolments.valid_until, excluded.valid_until),
         source = excluded.source, order_id = excluded.order_id;

  if o.coupon_code is not null then
    update public.coupons set used_count = used_count + 1 where code = o.coupon_code;
  end if;

  insert into public.audit_log (actor, action, target, details)
  values (o.user_id, 'order.paid', o.id::text, jsonb_build_object('grade', o.grade, 'ay', o.academic_year, 'amount', o.amount_paise));
end $$;

revoke all on function public.fulfil_order(uuid, text, text, date, date) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.handle_user_email() from public, anon, authenticated;

-- ---------------------------------------------------------------- privileges
-- Supabase normally grants these; stated here so the policies below are the only gate.
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to anon, authenticated, service_role;
grant all on all sequences in schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- ---------------------------------------------------------------- row level security
alter table public.profiles       enable row level security;
alter table public.students       enable row level security;
alter table public.teacher_grades enable row level security;
alter table public.courses        enable row level security;
alter table public.coupons        enable row level security;
alter table public.orders         enable row level security;
alter table public.enrolments     enable row level security;
alter table public.lab_state      enable row level security;
alter table public.progress       enable row level security;
alter table public.announcements  enable row level security;
alter table public.data_requests  enable row level security;
alter table public.audit_log      enable row level security;
-- coupons and audit_log: no policies at all, so only the server can read or write them.

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());

drop policy if exists "own student row" on public.students;
create policy "own student row" on public.students for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "edit own student row" on public.students;
create policy "edit own student row" on public.students for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "own teacher grades" on public.teacher_grades;
create policy "own teacher grades" on public.teacher_grades for select to authenticated
  using (teacher_id = auth.uid() or public.is_admin());

drop policy if exists "class prices are public" on public.courses;
create policy "class prices are public" on public.courses for select to anon, authenticated
  using (true);

drop policy if exists "own orders" on public.orders;
create policy "own orders" on public.orders for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "own enrolments" on public.enrolments;
create policy "own enrolments" on public.enrolments for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "own lab state" on public.lab_state;
create policy "own lab state" on public.lab_state for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists "own progress" on public.progress;
create policy "own progress" on public.progress for select to authenticated
  using (user_id = auth.uid() or public.is_admin() or public.teaches(grade));

drop policy if exists "read announcements" on public.announcements;
create policy "read announcements" on public.announcements for select to authenticated
  using (
    grade is null or public.is_admin() or public.teaches(grade)
    or exists (select 1 from public.students s where s.user_id = auth.uid() and s.grade = announcements.grade)
    or exists (select 1 from public.enrolments e where e.user_id = auth.uid() and e.grade = announcements.grade and not e.revoked)
  );
drop policy if exists "teachers post to their classes" on public.announcements;
create policy "teachers post to their classes" on public.announcements for insert to authenticated
  with check (created_by = auth.uid() and (public.is_admin() or (grade is not null and public.teaches(grade))));

drop policy if exists "own data requests" on public.data_requests;
create policy "own data requests" on public.data_requests for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "ask for own data" on public.data_requests;
create policy "ask for own data" on public.data_requests for insert to authenticated
  with check (user_id = auth.uid() and status = 'open');

-- ---------------------------------------------------------------- the six class labs
-- Prices are placeholders: change them in Admin -> Courses.
insert into public.courses (grade, slug, title, tagline, description, lab_name, price_paise, is_active) values
  (3, 'class-3', 'Class 3 · What can AI do with words and sounds?', 'Meet AI through speech, text and chatbots',
   'Connect blocks into AI pipelines, use speech and text, and build chatbots that respond. Learn how computers hear, read, understand and speak without writing code.',
   'AI Starter IDE', 199900, true),
  (4, 'class-4', 'Class 4 · What is AI?', 'Teach a computer to see, no typing needed',
   'Build vision models with blocks. Learn the difference between rules and learning, teach the AI with your own photos and find out why it sometimes fails.',
   'AI Vision Studio', 199900, true),
  (5, 'class-5', 'Class 5 · Python that sees faces', 'Real Python + computer vision',
   'Learn Python properly, then build face detection, face-to-name recognition, emotion and mask projects, and test them like an AI scientist.',
   'AI Vision Code Lab', 249900, true),
  (6, 'class-6', 'Class 6 · Hands, gestures & teaching AI', 'Code games you control with your hands',
   'Event-driven Python with hand tracking: finger counters, air drawing, gesture games, and your own nearest-neighbour model.',
   'AI Gesture Studio', 249900, true),
  (7, 'class-7', 'Class 7 · Building & judging real AI', 'From face ID to your own language model',
   'Face recognition, ID verification, body pose, objects, voice, a mini language model, fairness audits and responsible AI.',
   'AI Vision Pro', 299900, true),
  (8, 'class-8', 'Class 8 · Build the brain', 'Code neural networks, search engines and chatbots from scratch',
   'Build a neuron, a neural network, convolution filters, a tokenizer and a RAG chatbot in plain Python, test them with confusion matrices and cross-validation, and audit them for bias, privacy and safety.',
   'AI Vision Pro 8', 299900, true)
on conflict (grade) do nothing;
