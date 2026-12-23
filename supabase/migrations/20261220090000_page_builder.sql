-- =====================================================================
-- Page builder: admins design course pages and stand-alone web pages from
-- blocks and templates, keep a private draft, and publish when ready.
--
--  * catalog_courses     gains start/end dates and how the course is taught.
--  * site_pages          one row per designed page. With course_id it is the
--                        design of /courses/<slug>; without, it is /pages/<slug>.
--                        `draft` is what the editor shows, `published` is live.
--  * site_page_versions  every published version, so one can be brought back.
--  * page_templates      templates that admins saved from their own pages.
--  * storage: site-media public bucket for pictures used on pages.
--
-- The three tables have RLS on and NO policies: only the server (service role)
-- reads or writes them, so a draft can never be fetched from a browser.
-- Run this in the Supabase SQL editor. It is safe to run more than once.
-- =====================================================================

alter table public.catalog_courses add column if not exists start_date date;
alter table public.catalog_courses add column if not exists end_date date;
alter table public.catalog_courses add column if not exists delivery_modes text[] not null default '{}';
alter table public.catalog_courses drop constraint if exists catalog_courses_dates;
alter table public.catalog_courses add constraint catalog_courses_dates
  check (start_date is null or end_date is null or end_date >= start_date);
alter table public.catalog_courses drop constraint if exists catalog_courses_delivery;
alter table public.catalog_courses add constraint catalog_courses_delivery
  check (delivery_modes <@ array['in_person', 'live_online', 'recorded']);

create table if not exists public.site_pages (
  id            uuid primary key default gen_random_uuid(),
  course_id     uuid unique references public.catalog_courses (id) on delete cascade,
  slug          text unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 60),
  title         text not null check (length(title) between 1 and 120),
  in_footer     boolean not null default false,
  draft         jsonb not null check (jsonb_typeof(draft) = 'object'),
  published     jsonb check (jsonb_typeof(published) = 'object'),
  revision      integer not null default 1,        -- goes up with every saved draft
  published_revision integer,
  published_at  timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((course_id is null) <> (slug is null))    -- a course page uses the course's address
);

create table if not exists public.site_page_versions (
  id          uuid primary key default gen_random_uuid(),
  page_id     uuid not null references public.site_pages (id) on delete cascade,
  data        jsonb not null,
  created_at  timestamptz not null default clock_timestamp(),
  created_by  uuid references auth.users (id) on delete set null
);
create index if not exists site_page_versions_page on public.site_page_versions (page_id, created_at desc);

create table if not exists public.page_templates (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (length(name) between 2 and 60),
  description text not null default '' check (length(description) <= 200),
  data        jsonb not null check (jsonb_typeof(data) = 'object'),
  created_at  timestamptz not null default now(),
  created_by  uuid references auth.users (id) on delete set null
);

alter table public.site_pages         enable row level security;
alter table public.site_page_versions enable row level security;
alter table public.page_templates     enable row level security;
revoke all on public.site_pages, public.site_page_versions, public.page_templates from anon, authenticated;
grant all on public.site_pages, public.site_page_versions, public.page_templates to service_role;

-- ---------------------------------------------------------------- publish
-- Makes the draft live and records the version, in one step. Fails if the draft
-- changed since the caller last saw it. The newest 50 versions are kept.
create or replace function public.publish_site_page(p_id uuid, p_revision integer, p_actor uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p public.site_pages;
begin
  select * into p from public.site_pages where id = p_id for update;
  if not found then raise exception 'page not found' using errcode = 'P0002'; end if;
  if p.revision <> p_revision then raise exception 'the draft has changed' using errcode = '40001'; end if;
  update public.site_pages
     set published = p.draft, published_revision = p.revision, published_at = now()
   where id = p_id;
  insert into public.site_page_versions (page_id, data, created_by) values (p_id, p.draft, p_actor);
  delete from public.site_page_versions where page_id = p_id and id not in
    (select id from public.site_page_versions where page_id = p_id order by created_at desc limit 50);
end $$;
revoke all on function public.publish_site_page(uuid, integer, uuid) from public, anon, authenticated;
grant execute on function public.publish_site_page(uuid, integer, uuid) to service_role;

-- ---------------------------------------------------------------- pictures
-- Public to read (they are shown on public pages); only the server uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-media', 'site-media', true, 4194304, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
