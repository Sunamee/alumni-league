-- =====================================================================
-- Alumni League Arizona: database schema for Supabase (Postgres 15+)
-- Run once in the Supabase SQL editor, then run storage.sql.
-- Safe to re-run: every object is created "if not exists" or replaced.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- helpers ---------------------------------------------------
create or replace function public.slugify(t text) returns text
language sql immutable set search_path = public as $$
  select trim(both '-' from regexp_replace(lower(coalesce(t,'')), '[^a-z0-9]+', '-', 'g'))
$$;

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = public as $$ begin new.updated_at = now(); return new; end $$;

-- ---------- admins ------------------------------------------------------
-- Add a row here (user id from Authentication > Users) to make someone an admin.
create table if not exists public.admins (
  user_id    uuid primary key,
  email      text,
  created_at timestamptz not null default now()
);

-- Functions that run with extra rights live in a "private" schema, which the
-- public web API can't reach. Small public stand-ins (bottom of file) call them.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

-- Upgrade from the first version, which kept these functions in public.
-- CASCADE also drops the access rules that used them; this file and storage.sql recreate them.
do $$
declare f text;
begin
  for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.prosecdef
             and p.proname in ('is_admin','require_admin','resolve_school','save_athlete','save_news',
                               'approve_submission','reject_submission','approve_run','ticket_rows') loop
    execute 'drop function ' || f || ' cascade';
  end loop;
end $$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;
revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated, service_role;

-- ---------- private preview (development lock) ----------------------
-- While dev_lock is true, only admins and people on the testers list can read
-- anything or send submissions. Turn it off at launch:
--   select public.set_dev_lock(false);   (as an admin)  or edit app_settings in the dashboard
create table if not exists public.app_settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.app_settings (key, value) values ('dev_lock', 'true'::jsonb) on conflict (key) do nothing;

create table if not exists public.testers (
  user_id  uuid primary key,
  email    text,
  added_at timestamptz not null default now()
);

create or replace function private.dev_locked() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select value = 'true'::jsonb from public.app_settings where key = 'dev_lock'), false)
$$;
create or replace function private.can_view() returns boolean
language sql stable security definer set search_path = public as $$
  select not private.dev_locked() or private.is_admin()
      or exists (select 1 from public.testers where user_id = auth.uid())
$$;
revoke all on function private.dev_locked(), private.can_view() from public;
grant execute on function private.dev_locked(), private.can_view() to anon, authenticated, service_role;

-- ---------- reference data ---------------------------------------------
create table if not exists public.sports (
  slug text primary key,
  name text not null unique,
  sort int  not null default 100
);

insert into public.sports (slug, name, sort) values
  ('basketball','Basketball',1),('football','Football',2),('baseball','Baseball',3),
  ('softball','Softball',4),('soccer','Soccer',5),('volleyball','Volleyball',6),
  ('track-field','Track & Field',7),('cross-country','Cross Country',8),
  ('wrestling','Wrestling',9),('swimming-diving','Swimming & Diving',10),
  ('tennis','Tennis',11),('golf','Golf',12),('beach-volleyball','Beach Volleyball',13),
  ('lacrosse','Lacrosse',14),('gymnastics','Gymnastics',15),('field-hockey','Field Hockey',16),('ice-hockey','Ice Hockey',17),
  ('cycling','Cycling',18),('archery','Archery',19),('judo','Judo',20),('boxing','Boxing',21),
  ('mixed-martial-arts','Mixed Martial Arts',22),('badminton','Badminton',23)
on conflict (slug) do nothing;

create or replace function public.sport_slug_for(t text) returns text
language sql stable set search_path = public as $$
  select slug from public.sports
  where slug = public.slugify(t) or lower(name) = lower(trim(t))
     or (public.slugify(t) in ('track-and-field','track') and slug = 'track-field')
     or (public.slugify(t) in ('swimming','swim-dive','swimming-and-diving') and slug = 'swimming-diving')
  limit 1
$$;

-- ---------- schools & teams --------------------------------------------
create table if not exists public.schools (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique,
  name        text not null,
  city        text,
  conference  text,            -- AIA conference, e.g. 6A
  region      text,            -- AIA region, e.g. Desert Valley
  mascot      text,
  colors      text,
  website     text,
  logo_path   text,            -- path in the "media" storage bucket
  status      text not null default 'published' check (status in ('published','hidden')),
  last_researched_at timestamptz,  -- used by the AI worker to rotate through schools
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists schools_name_idx on public.schools (lower(name));

create table if not exists public.teams (
  id         uuid primary key default gen_random_uuid(),
  school_id  uuid not null references public.schools(id) on delete cascade,
  sport_slug text not null references public.sports(slug),
  label      text,             -- e.g. "Varsity Girls"
  created_at timestamptz not null default now(),
  unique (school_id, sport_slug)
);

create table if not exists public.team_photos (
  id          uuid primary key default gen_random_uuid(),
  team_id     uuid not null references public.teams(id) on delete cascade,
  season_year int  not null check (season_year between 1900 and 2100),  -- year the season ended
  image_path  text not null,   -- path in the "media" storage bucket
  caption     text,
  credit      text,            -- photographer or source, shown under the photo
  source_url  text,
  status      text not null default 'published' check (status in ('published','hidden')),
  created_by  uuid,
  created_at  timestamptz not null default now()
);
create index if not exists team_photos_team_idx on public.team_photos (team_id, season_year);

-- ---------- athletes & awards ------------------------------------------
create table if not exists public.athletes (
  id            uuid primary key default gen_random_uuid(),
  name          text not null,
  school_id     uuid references public.schools(id) on delete set null,
  school_name   text,          -- kept for display when the school isn't in the schools table yet
  city          text,
  sport_slug    text references public.sports(slug),
  position      text,
  grad_year     int check (grad_year between 1900 and 2100),
  path          text check (path in ('College','Pro','Coaching','Other')),
  college       text,
  college_level text,
  pro_team      text,
  bio           text,
  status        text not null default 'published' check (status in ('published','hidden')),
  created_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
-- profile details (added later; safe on existing databases)
alter table public.athletes add column if not exists height_in int check (height_in between 48 and 96);
alter table public.athletes add column if not exists weight_lb int check (weight_lb between 70 and 450);
alter table public.athletes add column if not exists socials jsonb not null default '{}'::jsonb;
-- where a record came from (shown on the profile) and which bulk import added it (for undo)
alter table public.athletes add column if not exists sources jsonb not null default '[]'::jsonb;
alter table public.athletes add column if not exists verification text;
alter table public.athletes add column if not exists record_notes text;
alter table public.athletes add column if not exists import_batch text;
alter table public.schools  add column if not exists import_batch text;
create index if not exists athletes_import_idx on public.athletes (import_batch) where import_batch is not null;
create index if not exists athletes_school_idx on public.athletes (school_id, sport_slug);
create index if not exists athletes_name_idx on public.athletes (lower(name));

create table if not exists public.awards (
  id         uuid primary key default gen_random_uuid(),
  athlete_id uuid not null references public.athletes(id) on delete cascade,
  type       text not null check (type in ('All-State','All-League','Honorable Mention')),
  year       int  check (year between 1900 and 2100),
  note       text,
  source_url text,
  unique (athlete_id, type, year)
);

-- Any number of photos and videos per athlete. Files live in the "media" bucket under athletes/;
-- video links (YouTube, Vimeo, Hudl) are stored as addresses.
create table if not exists public.athlete_photos (
  id          uuid primary key default gen_random_uuid(),
  athlete_id  uuid not null references public.athletes(id) on delete cascade,
  image_path  text,
  caption     text,
  credit      text,
  sort        int  not null default 0,
  status      text not null default 'published' check (status in ('published','hidden')),
  created_by  uuid,
  created_at  timestamptz not null default now()
);
alter table public.athlete_photos add column if not exists media_type text not null default 'photo';
alter table public.athlete_photos add column if not exists video_url text;
alter table public.athlete_photos alter column image_path drop not null;
alter table public.athlete_photos drop constraint if exists athlete_photos_image_path_check;
alter table public.athlete_photos drop constraint if exists athlete_media_check;
alter table public.athlete_photos add constraint athlete_media_check check (
  (media_type in ('photo','video') and image_path ~ '^athletes/' and video_url is null) or
  (media_type = 'link' and image_path is null and video_url ~ '^https://[^\s]+$' and length(video_url) <= 500));
create index if not exists athlete_photos_athlete_idx on public.athlete_photos (athlete_id, sort, created_at);

-- Which athletes appear in which team photo
create table if not exists public.team_photo_athletes (
  team_photo_id uuid not null references public.team_photos(id) on delete cascade,
  athlete_id    uuid not null references public.athletes(id) on delete cascade,
  created_at    timestamptz not null default now(),
  primary key (team_photo_id, athlete_id)
);
create index if not exists team_photo_athletes_athlete_idx on public.team_photo_athletes (athlete_id);

-- ---------- news -------------------------------------------------------
create table if not exists public.news (
  id           uuid primary key default gen_random_uuid(),
  title        text not null,
  category     text not null default 'League news',
  published_on date not null default current_date,
  summary      text,
  body         text,
  photo_path   text,           -- path in the "media" storage bucket
  photo_alt    text,
  featured     boolean not null default true,
  school_id    uuid references public.schools(id) on delete set null,
  source_url   text,
  status       text not null default 'published' check (status in ('published','hidden')),
  created_by   uuid,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

-- ---------- rivalry ticket reservations (one per signed-in person) -----
create table if not exists public.tickets (
  user_id    uuid primary key default auth.uid(),
  event      text not null default 'copper-cup',
  name       text not null check (length(name) <= 40),
  side       text not null default 'home' check (side in ('home','away')),
  adult      int  not null default 0 check (adult between 0 and 20),
  student    int  not null default 0 check (student between 0 and 20),
  family     int  not null default 0 check (family between 0 and 10),
  updated_at timestamptz not null default now()
);

-- ---------- review queue: AI research, scraping and user submissions ---
create table if not exists public.research_runs (
  id                uuid primary key default gen_random_uuid(),
  kind              text not null,   -- discover-schools | research | sources
  started_at        timestamptz not null default now(),
  finished_at       timestamptz,
  schools_processed int not null default 0,
  items_queued      int not null default 0,
  input_tokens      bigint not null default 0,
  output_tokens     bigint not null default 0,
  web_searches      int not null default 0,
  error             text
);

create table if not exists public.submissions (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null,
  target_id    uuid,            -- existing record this updates, if any
  payload      jsonb not null,
  sources      jsonb not null default '[]'::jsonb,   -- [{url,title}]
  origin       text not null default 'user' check (origin in ('ai_research','scrape','user')),
  confidence   numeric check (confidence between 0 and 1),
  summary      text,
  status       text not null default 'pending' check (status in ('pending','approved','rejected')),
  dedupe_key   text unique,     -- stops the AI from suggesting the same thing twice
  run_id       uuid references public.research_runs(id) on delete set null,
  submitted_by uuid default auth.uid(),
  reviewed_by  uuid,
  reviewed_at  timestamptz,
  review_note  text,
  applied_id   uuid,
  created_at   timestamptz not null default now()
);
create index if not exists submissions_status_idx on public.submissions (status, created_at desc);
alter table public.submissions drop constraint if exists submissions_kind_check;
alter table public.submissions add constraint submissions_kind_check
  check (kind in ('school','athlete','award','news','team_photo','athlete_photo','correction','removal'));

-- Pages the scraper reads (school athletics news pages, RSS feeds). Admin managed.
create table if not exists public.sources (
  id              uuid primary key default gen_random_uuid(),
  url             text not null unique check (url ~ '^https://'),
  school_id       uuid references public.schools(id) on delete cascade,
  kind            text not null default 'news_page' check (kind in ('news_page','rss','roster','other')),
  active          boolean not null default true,
  notes           text,
  last_fetched_at timestamptz,
  last_hash       text,
  created_at      timestamptz not null default now()
);

-- ---------- triggers ---------------------------------------------------
drop trigger if exists t_schools_touch on public.schools;
create trigger t_schools_touch before update on public.schools for each row execute function public.touch_updated_at();
drop trigger if exists t_athletes_touch on public.athletes;
create trigger t_athletes_touch before update on public.athletes for each row execute function public.touch_updated_at();
drop trigger if exists t_news_touch on public.news;
create trigger t_news_touch before update on public.news for each row execute function public.touch_updated_at();
drop trigger if exists t_tickets_touch on public.tickets;
create trigger t_tickets_touch before update on public.tickets for each row execute function public.touch_updated_at();

-- =====================================================================
-- Row level security
-- =====================================================================
alter table public.admins        enable row level security;
alter table public.sports        enable row level security;
alter table public.schools       enable row level security;
alter table public.teams         enable row level security;
alter table public.team_photos   enable row level security;
alter table public.athletes      enable row level security;
alter table public.awards        enable row level security;
alter table public.news          enable row level security;
alter table public.tickets       enable row level security;
alter table public.submissions   enable row level security;
alter table public.sources       enable row level security;
alter table public.research_runs enable row level security;
alter table public.app_settings  enable row level security;
alter table public.testers       enable row level security;
alter table public.athlete_photos      enable row level security;
alter table public.team_photo_athletes enable row level security;

do $$
declare t text;
begin
  -- drop old policies so this file can be re-run
  for t in select format('drop policy if exists %I on %I.%I', policyname, schemaname, tablename)
           from pg_policies where schemaname = 'public' loop
    execute t;
  end loop;
end $$;

-- public read of published records; admins see and change everything
create policy sports_read   on public.sports   for select using (true);
create policy sports_admin  on public.sports   for all using (private.is_admin()) with check (private.is_admin());

create policy schools_read  on public.schools  for select using ((status = 'published' and private.can_view()) or private.is_admin());
create policy schools_admin on public.schools  for all using (private.is_admin()) with check (private.is_admin());

create policy teams_read    on public.teams    for select using (private.can_view());
create policy teams_admin   on public.teams    for all using (private.is_admin()) with check (private.is_admin());

create policy photos_read   on public.team_photos for select using ((status = 'published' and private.can_view()) or private.is_admin());
create policy photos_admin  on public.team_photos for all using (private.is_admin()) with check (private.is_admin());

create policy athletes_read  on public.athletes for select using ((status = 'published' and private.can_view()) or private.is_admin());
create policy athletes_admin on public.athletes for all using (private.is_admin()) with check (private.is_admin());

create policy awards_read   on public.awards   for select using (private.is_admin() or (private.can_view() and exists (select 1 from public.athletes a where a.id = athlete_id and a.status = 'published')));
create policy awards_admin  on public.awards   for all using (private.is_admin()) with check (private.is_admin());

create policy aphotos_read  on public.athlete_photos for select using (private.is_admin() or (status = 'published' and private.can_view()
  and exists (select 1 from public.athletes a where a.id = athlete_id and a.status = 'published')));
create policy aphotos_admin on public.athlete_photos for all using (private.is_admin()) with check (private.is_admin());

create policy tags_read     on public.team_photo_athletes for select using (private.can_view());
create policy tags_admin    on public.team_photo_athletes for all using (private.is_admin()) with check (private.is_admin());

create policy news_read     on public.news     for select using ((status = 'published' and private.can_view()) or private.is_admin());
create policy news_admin    on public.news     for all using (private.is_admin()) with check (private.is_admin());

-- tickets: you see and change only your own row (totals come from ticket_public)
create policy tickets_own   on public.tickets  for all using (user_id = auth.uid() or private.is_admin()) with check (user_id = auth.uid() and private.can_view());

-- submissions: signed-in people may send; they see their own; admins review
create policy subs_insert   on public.submissions for insert to authenticated
  with check (submitted_by = auth.uid() and origin = 'user' and status = 'pending'
              and reviewed_by is null and applied_id is null and run_id is null and dedupe_key is null
              and private.can_view());
create policy subs_read     on public.submissions for select using (submitted_by = auth.uid() or private.is_admin());
create policy subs_admin    on public.submissions for update using (private.is_admin()) with check (private.is_admin());
create policy subs_delete   on public.submissions for delete using (private.is_admin());

create policy admins_read   on public.admins   for select using (private.is_admin());
create policy sources_admin on public.sources  for all using (private.is_admin()) with check (private.is_admin());
create policy runs_admin    on public.research_runs for select using (private.is_admin());
create policy settings_admin on public.app_settings for all using (private.is_admin()) with check (private.is_admin());
create policy testers_admin on public.testers  for all using (private.is_admin()) with check (private.is_admin());

-- table privileges (RLS above decides which rows)
grant usage on schema public to anon, authenticated, service_role;
-- the AI worker uses the service role, which skips RLS
grant all on all tables in schema public to service_role;
grant all on all functions in schema public to service_role;
grant select on public.sports, public.schools, public.teams, public.team_photos,
                public.athletes, public.awards, public.news, public.athlete_photos, public.team_photo_athletes to anon, authenticated;
grant insert, update, delete on public.sports, public.schools, public.teams, public.team_photos,
                public.athletes, public.awards, public.news, public.sources,
                public.athlete_photos, public.team_photo_athletes to authenticated;
grant select on public.sources, public.research_runs, public.admins to authenticated;
grant select, insert, update, delete on public.tickets to authenticated;
grant select, insert on public.submissions to authenticated;
grant update, delete on public.submissions to authenticated;

-- =====================================================================
-- Views the website reads (shapes match the page's existing code)
-- =====================================================================
create or replace view public.athlete_cards with (security_invoker = true) as
select a.id,
       a.name,
       coalesce(s.name, a.school_name) as school,
       s.slug                          as school_slug,
       coalesce(a.city, s.city)        as city,
       sp.name                         as sport,
       a.position,
       a.grad_year                     as "gradYear",
       a.path,
       a.college,
       a.college_level                 as "collegeLevel",
       a.pro_team                      as "proTeam",
       a.updated_at                    as "updatedAt",
       coalesce((select jsonb_agg(jsonb_build_object('type', w.type, 'year', w.year) order by w.year desc nulls last)
                 from public.awards w where w.athlete_id = a.id), '[]'::jsonb) as awards,
       a.bio,
       (select ph.image_path from public.athlete_photos ph
         where ph.athlete_id = a.id and ph.status = 'published' and ph.media_type = 'photo' order by ph.sort, ph.created_at limit 1) as "photoPath",
       a.height_in                     as "heightIn",
       a.weight_lb                     as "weightLb",
       a.socials,
       a.sources,
       a.verification,
       a.record_notes                  as "recordNotes"
from public.athletes a
left join public.schools s on s.id = a.school_id
left join public.sports sp on sp.slug = a.sport_slug;

create or replace view public.news_cards with (security_invoker = true) as
select n.id, n.title, n.category as cat, n.published_on as date, n.summary, n.body,
       n.photo_path as "photoId", n.photo_alt as "photoAlt", n.featured, n.source_url as "sourceUrl",
       s.slug as school_slug, n.created_at as "createdAt"
from public.news n left join public.schools s on s.id = n.school_id;

create or replace view public.team_slides with (security_invoker = true) as
select p.id, s.slug as school_slug, t.sport_slug, sp.name as sport, p.season_year, p.image_path,
       p.caption, p.credit, p.source_url,
       coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name) order by a.name)
                 from public.team_photo_athletes x join public.athletes a on a.id = x.athlete_id
                 where x.team_photo_id = p.id and a.status = 'published'), '[]'::jsonb) as athletes
from public.team_photos p
join public.teams t on t.id = p.team_id
join public.schools s on s.id = t.school_id
join public.sports sp on sp.slug = t.sport_slug;

-- Ticket totals for everyone, without other people's names.
-- The function runs with its owner's rights so it can count every row; it only returns
-- the signed-in person's own name and id, and anonymous ids for everyone else.
create or replace function private.ticket_rows()
returns table (id text, name text, side text, adult int, student int, family int, "updatedAt" timestamptz)
language sql stable security definer set search_path = public as $$
  select case when t.user_id = auth.uid() then t.user_id::text else md5(t.user_id::text) end,
         case when t.user_id = auth.uid() then t.name end,
         t.side, t.adult, t.student, t.family, t.updated_at
  from public.tickets t
  where private.can_view()
$$;
drop view if exists public.ticket_public;
create view public.ticket_public with (security_invoker = true) as select * from private.ticket_rows();
revoke all on function private.ticket_rows() from public;
grant execute on function private.ticket_rows() to anon, authenticated, service_role;

grant select on public.athlete_cards, public.news_cards, public.team_slides, public.ticket_public to anon, authenticated;

-- =====================================================================
-- Admin functions: apply approved queue items in one place
-- =====================================================================
create or replace function private.require_admin() returns void
language plpgsql stable security definer set search_path = private, public as $$
begin
  if not private.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
end $$;

-- Find or create a school from a name or slug (used when applying athletes and photos)
create or replace function private.resolve_school(p jsonb) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare v uuid; nm text := nullif(trim(coalesce(p->>'school','')), ''); sl text := nullif(p->>'school_slug','');
begin
  if sl is not null then select id into v from schools where slug = sl; end if;
  if v is null and nm is not null then
    select id into v from schools where lower(name) = lower(nm) or slug = slugify(nm) limit 1;
  end if;
  -- short names: "Peoria" -> Peoria High School
  if v is null and nm is not null then
    select id into v from schools where slug = slugify(nm || ' High School') limit 1;
  end if;
  return v;
end $$;

-- Keep only known social networks with https addresses
create or replace function private.clean_socials(p jsonb) returns jsonb
language sql immutable set search_path = public as $$
  select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
  from jsonb_each_text(case when jsonb_typeof(p) = 'object' then p else '{}'::jsonb end) e
  where e.key in ('instagram','x','tiktok','youtube','hudl','facebook','website')
    and e.value ~ '^https://[^\s<>"]+$' and length(e.value) <= 300
$$;
revoke all on function private.clean_socials(jsonb) from public;
grant execute on function private.clean_socials(jsonb) to authenticated, service_role;

-- Save an athlete and replace their awards. p uses the page's field names.
create or replace function private.save_athlete(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare v uuid := p_id; sch uuid; w jsonb;
begin
  perform require_admin();
  sch := resolve_school(p);
  if v is null then
    insert into athletes (name, school_id, school_name, city, sport_slug, position, grad_year, path, college, college_level, pro_team, bio,
                          height_in, weight_lb, socials, created_by)
    values (trim(p->>'name'), sch, nullif(trim(p->>'school'),''), nullif(p->>'city',''), sport_slug_for(p->>'sport'),
            nullif(p->>'position',''), nullif(p->>'gradYear','')::int, nullif(p->>'path',''), nullif(p->>'college',''),
            nullif(p->>'collegeLevel',''), nullif(p->>'proTeam',''), nullif(left(trim(p->>'bio'), 4000),''),
            nullif(p->>'heightIn','')::int, nullif(p->>'weightLb','')::int, clean_socials(coalesce(p->'socials','{}'::jsonb)), auth.uid())
    returning id into v;
  else
    update athletes set name = coalesce(nullif(trim(p->>'name'),''), name), school_id = coalesce(sch, school_id),
      school_name = coalesce(nullif(trim(p->>'school'),''), school_name), city = nullif(p->>'city',''),
      sport_slug = coalesce(sport_slug_for(p->>'sport'), sport_slug), position = nullif(p->>'position',''),
      grad_year = nullif(p->>'gradYear','')::int, path = nullif(p->>'path',''), college = nullif(p->>'college',''),
      college_level = nullif(p->>'collegeLevel',''), pro_team = coalesce(nullif(p->>'proTeam',''), pro_team),
      bio = case when p ? 'bio' then nullif(left(trim(p->>'bio'), 4000), '') else bio end,
      height_in = case when p ? 'heightIn' then nullif(p->>'heightIn','')::int else height_in end,
      weight_lb = case when p ? 'weightLb' then nullif(p->>'weightLb','')::int else weight_lb end,
      socials = case when p ? 'socials' then clean_socials(p->'socials') else socials end
    where id = v;
    if not found then raise exception 'athlete % not found', v; end if;
  end if;
  if p ? 'awards' then
    delete from awards where athlete_id = v;
    for w in select * from jsonb_array_elements(coalesce(p->'awards','[]'::jsonb)) loop
      insert into awards (athlete_id, type, year, source_url)
      values (v, w->>'type', nullif(w->>'year','')::int, nullif(w->>'source_url',''))
      on conflict (athlete_id, type, year) do nothing;
    end loop;
  end if;
  return v;
end $$;

create or replace function private.save_news(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare v uuid := p_id;
begin
  perform require_admin();
  if v is null then
    insert into news (title, category, published_on, summary, body, photo_path, photo_alt, featured, school_id, source_url, created_by)
    values (trim(p->>'title'), coalesce(nullif(p->>'cat',''),'League news'), coalesce(nullif(p->>'date','')::date, current_date),
            nullif(p->>'summary',''), nullif(p->>'body',''), nullif(p->>'photoId',''), nullif(p->>'photoAlt',''),
            coalesce((p->>'featured')::boolean, true), resolve_school(p), nullif(p->>'sourceUrl',''), auth.uid())
    returning id into v;
  else
    update news set title = trim(p->>'title'), category = coalesce(nullif(p->>'cat',''),'League news'),
      published_on = coalesce(nullif(p->>'date','')::date, published_on), summary = nullif(p->>'summary',''),
      body = nullif(p->>'body',''), photo_path = nullif(p->>'photoId',''), photo_alt = nullif(p->>'photoAlt',''),
      featured = coalesce((p->>'featured')::boolean, featured)
    where id = v;
    if not found then raise exception 'story % not found', v; end if;
  end if;
  return v;
end $$;

-- Approve one queue item. p_payload lets the reviewer correct it first.
create or replace function private.approve_submission(p_id uuid, p_payload jsonb default null) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare s submissions; p jsonb; v uuid; sch uuid; tm uuid; ath uuid; sp text;
begin
  perform require_admin();
  select * into s from submissions where id = p_id for update;
  if not found then raise exception 'submission % not found', p_id; end if;
  if s.status <> 'pending' then raise exception 'submission % is already %', p_id, s.status; end if;
  p := coalesce(p_payload, s.payload);

  if s.kind = 'school' then
    insert into schools (slug, name, city, conference, region, mascot, colors, website)
    values (coalesce(nullif(p->>'slug',''), slugify(p->>'name')), trim(p->>'name'), p->>'city', p->>'conference',
            p->>'region', p->>'mascot', p->>'colors', case when p->>'website' ~ '^https?://' then p->>'website' end)
    on conflict (slug) do update set
      city = coalesce(excluded.city, schools.city), conference = coalesce(excluded.conference, schools.conference),
      region = coalesce(excluded.region, schools.region), mascot = coalesce(excluded.mascot, schools.mascot),
      colors = coalesce(excluded.colors, schools.colors), website = coalesce(excluded.website, schools.website)
    returning id into v;

  elsif s.kind = 'athlete' then
    v := save_athlete(s.target_id, p);

  elsif s.kind = 'award' then
    ath := coalesce(s.target_id, nullif(p->>'athlete_id','')::uuid);
    if ath is null then raise exception 'award needs an athlete'; end if;
    insert into awards (athlete_id, type, year, source_url)
    values (ath, p->>'type', nullif(p->>'year','')::int, nullif(p->>'source_url',''))
    on conflict (athlete_id, type, year) do update set source_url = coalesce(excluded.source_url, awards.source_url)
    returning id into v;

  elsif s.kind = 'news' then
    v := save_news(s.target_id, p);

  elsif s.kind = 'team_photo' then
    sch := resolve_school(p);
    sp := sport_slug_for(p->>'sport');
    if sch is null or sp is null then raise exception 'team photo needs a known school and sport'; end if;
    if coalesce(p->>'image_path','') !~ '^teams/' then raise exception 'move the photo into the media bucket (teams/...) before approving'; end if;
    insert into teams (school_id, sport_slug) values (sch, sp) on conflict (school_id, sport_slug) do nothing;
    select id into tm from teams where school_id = sch and sport_slug = sp;
    insert into team_photos (team_id, season_year, image_path, caption, credit, source_url, created_by)
    values (tm, (p->>'season_year')::int, p->>'image_path', nullif(p->>'caption',''), nullif(p->>'credit',''),
            nullif(p->>'source_url',''), s.submitted_by)
    returning id into v;

  elsif s.kind = 'athlete_photo' then
    ath := coalesce(s.target_id, nullif(p->>'athlete_id','')::uuid);
    if ath is null then raise exception 'athlete photo needs an athlete'; end if;
    if coalesce(p->>'media_type','photo') = 'link' then
      if coalesce(p->>'video_url','') !~ '^https://' then raise exception 'video link must start with https://'; end if;
      insert into athlete_photos (athlete_id, media_type, video_url, caption, credit, sort, created_by)
      values (ath, 'link', p->>'video_url', nullif(p->>'caption',''), nullif(p->>'credit',''),
              coalesce((select max(sort) + 1 from athlete_photos where athlete_id = ath), 0), s.submitted_by)
      returning id into v;
    else
      if coalesce(p->>'image_path','') !~ '^athletes/' then raise exception 'move the file into the media bucket (athletes/...) before approving'; end if;
      insert into athlete_photos (athlete_id, media_type, image_path, caption, credit, sort, created_by)
      values (ath, case when p->>'media_type' = 'video' then 'video' else 'photo' end, p->>'image_path', nullif(p->>'caption',''), nullif(p->>'credit',''),
              coalesce((select max(sort) + 1 from athlete_photos where athlete_id = ath), 0), s.submitted_by)
      returning id into v;
    end if;

  elsif s.kind = 'correction' then
    if s.target_id is null then raise exception 'correction needs a target athlete'; end if;
    v := save_athlete(s.target_id, p);

  elsif s.kind = 'removal' then
    if s.target_id is null then raise exception 'removal needs a target athlete'; end if;
    update athletes set status = 'hidden' where id = s.target_id;
    v := s.target_id;
  end if;

  update submissions set status = 'approved', payload = p, reviewed_by = auth.uid(), reviewed_at = now(), applied_id = v
  where id = p_id;
  return v;
end $$;

create or replace function private.reject_submission(p_id uuid, p_note text default null) returns void
language plpgsql security definer set search_path = private, public as $$
begin
  perform require_admin();
  update submissions set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now(), review_note = p_note
  where id = p_id and status = 'pending';
end $$;

-- Approve every pending item of one kind from one AI run (e.g. all schools found), skipping failures.
create or replace function private.approve_run(p_run uuid, p_kind text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare r record; ok int := 0; bad int := 0;
begin
  perform require_admin();
  for r in select id from submissions where run_id = p_run and kind = p_kind and status = 'pending' order by created_at loop
    begin
      perform approve_submission(r.id, null); ok := ok + 1;
    exception when others then bad := bad + 1;
    end;
  end loop;
  return jsonb_build_object('approved', ok, 'failed', bad);
end $$;

-- ---------- private preview: who can see the site ------------------
create or replace function private.site_access() returns jsonb
language sql stable security definer set search_path = private, public as $$
  select jsonb_build_object('locked', private.dev_locked(), 'allowed', private.can_view(), 'admin', private.is_admin())
$$;
create or replace function private.set_dev_lock(p_on boolean) returns boolean
language plpgsql security definer set search_path = private, public as $$
begin
  perform require_admin();
  insert into public.app_settings (key, value, updated_at) values ('dev_lock', to_jsonb(coalesce(p_on, true)), now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  return coalesce(p_on, true);
end $$;
create or replace function private.add_tester(p_email text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare u record;
begin
  perform require_admin();
  select id, email into u from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if not found then
    raise exception 'No account uses that email yet. Create it in Supabase (Authentication, Users, Add user) or have them sign up, then add it here.';
  end if;
  insert into public.testers (user_id, email) values (u.id, u.email) on conflict (user_id) do nothing;
  return jsonb_build_object('user_id', u.id, 'email', u.email);
end $$;
create or replace function private.remove_tester(p_user uuid) returns void
language plpgsql security definer set search_path = private, public as $$
begin
  perform require_admin();
  delete from public.testers where user_id = p_user;
end $$;
create or replace function private.list_testers()
returns table (user_id uuid, email text, added_at timestamptz, confirmed boolean, last_sign_in timestamptz)
language plpgsql stable security definer set search_path = private, public as $$
begin
  perform require_admin();
  return query select t.user_id, coalesce(u.email::text, t.email), t.added_at, u.email_confirmed_at is not null, u.last_sign_in_at
    from public.testers t left join auth.users u on u.id = t.user_id order by t.added_at;
end $$;
revoke all on function private.site_access(), private.set_dev_lock(boolean), private.add_tester(text),
  private.remove_tester(uuid), private.list_testers() from public;
grant execute on function private.site_access() to anon, authenticated, service_role;
grant execute on function private.set_dev_lock(boolean), private.add_tester(text), private.remove_tester(uuid),
  private.list_testers() to authenticated, service_role;

-- ---------- bulk import (admin page, Import tab) ---------------------
-- p_rows: [{name, school, city, sport, position, gradYear, path, college, collegeLevel, proTeam, heightIn,
--           weightLb, bio, allState:[years], allLeague:[years], honorableMention:[years], sources:[urls],
--           verification, notes}]
-- Existing athletes (same name, sport and school) are updated, filling in what's given; new ones are
-- tagged with p_batch so the whole import can be undone.
create or replace function private.import_athletes(p_batch text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare r jsonb; sch uuid; sp text; aid uuid; t text; y jsonb; yr int; ins int := 0; upd int := 0; bad int := 0; newsch int := 0; errs jsonb := '[]'::jsonb;
begin
  perform require_admin();
  if coalesce(p_batch, '') = '' then raise exception 'an import needs a batch name'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    begin
      if coalesce(trim(r->>'name'), '') = '' or coalesce(trim(r->>'school'), '') = '' or coalesce(trim(r->>'sport'), '') = '' then
        raise exception 'name, school and sport are required';
      end if;
      if nullif(r->>'gradYear','')::int > extract(year from now())::int then raise exception 'graduation year is in the future'; end if;
      sp := sport_slug_for(r->>'sport');
      if sp is null then
        insert into sports (slug, name, sort) values (slugify(r->>'sport'), trim(r->>'sport'), 100) on conflict do nothing;
        sp := sport_slug_for(r->>'sport');
      end if;
      select id into sch from schools where slug = slugify(r->>'school');
      if sch is null then
        insert into schools (slug, name, city, import_batch) values (slugify(r->>'school'), trim(r->>'school'), nullif(trim(r->>'city'),''), p_batch)
        returning id into sch;
        newsch := newsch + 1;
      end if;
      select id into aid from athletes where school_id = sch and sport_slug = sp and lower(name) = lower(trim(r->>'name')) limit 1;
      if aid is null then
        insert into athletes (name, school_id, school_name, city, sport_slug, position, grad_year, path, college, college_level, pro_team,
                              bio, height_in, weight_lb, sources, verification, record_notes, import_batch, created_by)
        values (trim(r->>'name'), sch, trim(r->>'school'), nullif(trim(r->>'city'),''), sp, nullif(trim(r->>'position'),''),
                nullif(r->>'gradYear','')::int, nullif(r->>'path',''), nullif(trim(r->>'college'),''), nullif(r->>'collegeLevel',''),
                nullif(left(trim(r->>'proTeam'),90),''), nullif(left(trim(r->>'bio'),4000),''), nullif(r->>'heightIn','')::int,
                nullif(r->>'weightLb','')::int,
                coalesce((select jsonb_agg(u) from jsonb_array_elements_text(coalesce(r->'sources','[]'::jsonb)) u where u ~ '^https://[^\s<>"]+$'), '[]'::jsonb),
                nullif(left(trim(r->>'verification'),300),''), nullif(left(trim(r->>'notes'),300),''), p_batch, auth.uid())
        returning id into aid;
        ins := ins + 1;
      else
        update athletes set
          city = coalesce(nullif(trim(r->>'city'),''), city), position = coalesce(nullif(trim(r->>'position'),''), position),
          grad_year = coalesce(nullif(r->>'gradYear','')::int, grad_year), path = coalesce(nullif(r->>'path',''), path),
          college = coalesce(nullif(trim(r->>'college'),''), college), college_level = coalesce(nullif(r->>'collegeLevel',''), college_level),
          pro_team = coalesce(nullif(left(trim(r->>'proTeam'),90),''), pro_team), bio = coalesce(nullif(left(trim(r->>'bio'),4000),''), bio),
          height_in = coalesce(nullif(r->>'heightIn','')::int, height_in), weight_lb = coalesce(nullif(r->>'weightLb','')::int, weight_lb),
          sources = case when jsonb_array_length(coalesce(r->'sources','[]'::jsonb)) > 0 then
            coalesce((select jsonb_agg(distinct u) from (select jsonb_array_elements_text(sources) u union select jsonb_array_elements_text(r->'sources')) x
                      where u ~ '^https://[^\s<>"]+$'), '[]'::jsonb) else sources end,
          verification = coalesce(nullif(left(trim(r->>'verification'),300),''), verification),
          record_notes = coalesce(nullif(left(trim(r->>'notes'),300),''), record_notes)
        where id = aid;
        upd := upd + 1;
      end if;
      foreach t in array array['All-State','All-League','Honorable Mention'] loop
        for y in select * from jsonb_array_elements(coalesce(r->(case t when 'All-State' then 'allState' when 'All-League' then 'allLeague' else 'honorableMention' end), '[]'::jsonb)) loop
          yr := nullif(y #>> '{}', '')::int;
          if not exists (select 1 from awards where athlete_id = aid and type = t and year is not distinct from yr) then
            insert into awards (athlete_id, type, year) values (aid, t, yr);
          end if;
        end loop;
      end loop;
    exception when others then
      bad := bad + 1;
      if jsonb_array_length(errs) < 50 then errs := errs || jsonb_build_object('name', r->>'name', 'error', sqlerrm); end if;
    end;
  end loop;
  return jsonb_build_object('added', ins, 'updated', upd, 'failed', bad, 'schools_added', newsch, 'errors', errs);
end $$;

create or replace function private.list_imports()
returns table (batch text, athletes bigint, schools bigint, started timestamptz)
language plpgsql stable security definer set search_path = private, public as $$
begin
  perform require_admin();
  return query select a.import_batch, count(*), (select count(*) from schools s where s.import_batch = a.import_batch), min(a.created_at)
    from athletes a where a.import_batch is not null group by a.import_batch order by min(a.created_at) desc;
end $$;

create or replace function private.undo_import(p_batch text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare na int; ns int;
begin
  perform require_admin();
  delete from athletes where import_batch = p_batch; get diagnostics na = row_count;
  delete from schools s where s.import_batch = p_batch and not exists (select 1 from athletes a where a.school_id = s.id)
    and not exists (select 1 from teams t where t.school_id = s.id); get diagnostics ns = row_count;
  return jsonb_build_object('athletes_removed', na, 'schools_removed', ns);
end $$;
revoke all on function private.import_athletes(text, jsonb), private.list_imports(), private.undo_import(text) from public, anon;
grant execute on function private.import_athletes(text, jsonb), private.list_imports(), private.undo_import(text) to authenticated, service_role;

revoke all on function private.save_athlete(uuid, jsonb), private.save_news(uuid, jsonb),
  private.approve_submission(uuid, jsonb), private.reject_submission(uuid, text), private.approve_run(uuid, text),
  private.resolve_school(jsonb), private.require_admin() from public, anon;
grant execute on function private.save_athlete(uuid, jsonb), private.save_news(uuid, jsonb),
  private.approve_submission(uuid, jsonb), private.reject_submission(uuid, text), private.approve_run(uuid, text),
  private.resolve_school(jsonb), private.require_admin() to authenticated, service_role;

-- Public stand-ins the website and admin page call. They run with the caller's own
-- rights; every admin action is still checked inside the private function.
create or replace function public.is_admin() returns boolean
language sql stable security invoker set search_path = '' as $$ select private.is_admin() $$;
create or replace function public.save_athlete(p_id uuid, p jsonb) returns uuid
language sql security invoker set search_path = '' as $$ select private.save_athlete(p_id, p) $$;
create or replace function public.save_news(p_id uuid, p jsonb) returns uuid
language sql security invoker set search_path = '' as $$ select private.save_news(p_id, p) $$;
create or replace function public.approve_submission(p_id uuid, p_payload jsonb default null) returns uuid
language sql security invoker set search_path = '' as $$ select private.approve_submission(p_id, p_payload) $$;
create or replace function public.reject_submission(p_id uuid, p_note text default null) returns void
language sql security invoker set search_path = '' as $$ select private.reject_submission(p_id, p_note) $$;
create or replace function public.approve_run(p_run uuid, p_kind text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.approve_run(p_run, p_kind) $$;
create or replace function public.site_access() returns jsonb
language sql stable security invoker set search_path = '' as $$ select private.site_access() $$;
create or replace function public.set_dev_lock(p_on boolean) returns boolean
language sql security invoker set search_path = '' as $$ select private.set_dev_lock(p_on) $$;
create or replace function public.add_tester(p_email text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.add_tester(p_email) $$;
create or replace function public.remove_tester(p_user uuid) returns void
language sql security invoker set search_path = '' as $$ select private.remove_tester(p_user) $$;
create or replace function public.list_testers()
returns table (user_id uuid, email text, added_at timestamptz, confirmed boolean, last_sign_in timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.list_testers() $$;
create or replace function public.import_athletes(p_batch text, p_rows jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select private.import_athletes(p_batch, p_rows) $$;
create or replace function public.list_imports()
returns table (batch text, athletes bigint, schools bigint, started timestamptz)
language sql stable security invoker set search_path = '' as $$ select * from private.list_imports() $$;
create or replace function public.undo_import(p_batch text) returns jsonb
language sql security invoker set search_path = '' as $$ select private.undo_import(p_batch) $$;
revoke all on function public.import_athletes(text, jsonb), public.list_imports(), public.undo_import(text) from public, anon;
grant execute on function public.import_athletes(text, jsonb), public.list_imports(), public.undo_import(text) to authenticated;
revoke all on function public.set_dev_lock(boolean), public.add_tester(text), public.remove_tester(uuid), public.list_testers() from public, anon;
grant execute on function public.set_dev_lock(boolean), public.add_tester(text), public.remove_tester(uuid), public.list_testers() to authenticated;
grant execute on function public.site_access() to anon, authenticated;

revoke all on function public.save_athlete(uuid, jsonb), public.save_news(uuid, jsonb),
  public.approve_submission(uuid, jsonb), public.reject_submission(uuid, text), public.approve_run(uuid, text) from public, anon;
grant execute on function public.save_athlete(uuid, jsonb), public.save_news(uuid, jsonb),
  public.approve_submission(uuid, jsonb), public.reject_submission(uuid, text), public.approve_run(uuid, text)
  to authenticated;
grant execute on function public.is_admin(), public.slugify(text), public.sport_slug_for(text) to anon, authenticated;

-- Live updates on the website (Supabase Realtime), when that publication exists
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    begin alter publication supabase_realtime add table public.athletes, public.awards, public.news, public.tickets, public.team_photos;
    exception when duplicate_object then null; end;
  end if;
end $$;

-- views and functions created above, for the worker
grant all on all tables in schema public to service_role;
grant all on all functions in schema public to service_role;
grant all on all functions in schema private to service_role;

-- =====================================================================
-- Program logos: high schools, colleges and pro teams/leagues.
-- Managed on /program (admins). The site shows a logo wherever it has one,
-- and falls back to the initials badge otherwise.
-- =====================================================================
create table if not exists public.programs (
  id            bigint generated always as identity primary key,
  kind          text not null check (kind in ('school','college','pro')),
  key           text not null,          -- slugify(name); for schools, the school's slug
  name          text not null,          -- as it appears in the records
  label         text,                   -- nicer display name, e.g. GNB -> Green Bay Packers
  level         text,                   -- college level, or the pro league
  logo_url      text check (logo_url is null or (logo_url ~ '^https://[^\s<>"]+$' and length(logo_url) <= 600)),
  logo_path     text check (logo_path is null or logo_path ~ '^logos/[A-Za-z0-9/_.-]+$'),
  logo_source   text check (length(logo_source) <= 600),
  suggested_url    text check (suggested_url is null or (suggested_url ~ '^https://[^\s<>"]+$' and length(suggested_url) <= 600)),
  suggested_source text check (length(suggested_source) <= 600),
  suggested_note   text check (length(suggested_note) <= 600),
  suggested_at     timestamptz,
  athlete_count int not null default 0,
  updated_by    uuid,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (kind, key)
);
drop trigger if exists t_programs_touch on public.programs;
create trigger t_programs_touch before update on public.programs for each row execute function public.touch_updated_at();
alter table public.programs enable row level security;
drop policy if exists programs_read  on public.programs;
drop policy if exists programs_admin on public.programs;
create policy programs_read  on public.programs for select using (private.can_view());
create policy programs_admin on public.programs for all using (private.is_admin()) with check (private.is_admin());
grant select on public.programs to anon, authenticated;
grant insert, update, delete on public.programs to authenticated;

-- what the website reads: only programs that have a logo
alter table public.programs add column if not exists city  text check (length(city)  <= 80);
alter table public.programs add column if not exists state text check (length(state) <= 40);
create or replace view public.program_logos with (security_invoker = true) as
select kind, key, name, label, logo_url, logo_path, city, state from public.programs
where logo_url is not null or logo_path is not null or city is not null;
grant select on public.program_logos to anon, authenticated;

-- Add every school, college and pro team/league in the records, and refresh athlete counts
create or replace function private.sync_programs() returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare added int; total int;
begin
  perform private.require_admin();
  select count(*) into total from programs;
  insert into programs (kind, key, name)
    select 'school', s.slug, s.name from schools s
  on conflict (kind, key) do update set name = excluded.name where programs.name is distinct from excluded.name;
  insert into programs (kind, key, name, level)
    select 'college', slugify(a.college), min(trim(a.college)), mode() within group (order by a.college_level)
    from athletes a where coalesce(trim(a.college), '') <> '' and slugify(a.college) <> ''
    group by slugify(a.college)
  on conflict (kind, key) do nothing;
  insert into programs (kind, key, name)
    select 'pro', slugify(t), min(trim(t))
    from athletes a, unnest(string_to_array(a.pro_team, ';')) t
    where coalesce(trim(t), '') <> '' and slugify(t) <> ''
    group by slugify(t)
  on conflict (kind, key) do nothing;
  with c as (
    select 'school'::text as kind, s.slug as key, count(*)::int as n from athletes a join schools s on s.id = a.school_id group by s.slug
    union all
    select 'college', slugify(a.college), count(*)::int from athletes a where coalesce(trim(a.college), '') <> '' group by slugify(a.college)
    union all
    select 'pro', slugify(t), count(distinct a.id)::int from athletes a, unnest(string_to_array(a.pro_team, ';')) t
    where coalesce(trim(t), '') <> '' group by slugify(t)
  ), want as (
    select p2.id, coalesce(sum(c.n), 0)::int as n from programs p2 left join c on c.kind = p2.kind and c.key = p2.key group by p2.id
  )
  update programs p set athlete_count = want.n from want where want.id = p.id and p.athlete_count is distinct from want.n;
  select count(*) - total into added from programs;
  return jsonb_build_object('added', added, 'total', total + added);
end $$;
revoke all on function private.sync_programs() from public;
grant execute on function private.sync_programs() to authenticated, service_role;
create or replace function public.sync_programs() returns jsonb
language sql security invoker set search_path = '' as $$ select private.sync_programs() $$;
revoke all on function public.sync_programs() from public, anon;
grant execute on function public.sync_programs() to authenticated;
grant all on public.programs, public.program_logos to service_role;

-- =====================================================================
-- Advertising: the home page's 728x90 leaderboard and 300x250 medium rectangle.
-- Admins add ads on admin.html (Ads tab). The site shows a live ad for each slot,
-- picked at random by weight; with none live it shows a labeled sample ad.
-- =====================================================================
create table if not exists public.ads (
  id          uuid primary key default gen_random_uuid(),
  slot        text not null check (slot in ('leaderboard','rectangle')),
  advertiser  text not null check (length(advertiser) between 1 and 120),
  alt         text not null check (length(alt) between 1 and 200),
  image_path  text check (image_path is null or image_path ~ '^ads/[A-Za-z0-9/_.-]+$'),
  image_url   text check (image_url is null or (image_url ~ '^https://[^\s<>"]+$' and length(image_url) <= 600)),
  click_url   text not null check (click_url ~ '^https://[^\s<>"]+$' and length(click_url) <= 600),
  starts_on   date,
  ends_on     date,
  active      boolean not null default true,
  weight      int not null default 1 check (weight between 1 and 100),
  notes       text check (length(notes) <= 500),
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (image_path is not null or image_url is not null),
  check (ends_on is null or starts_on is null or ends_on >= starts_on)
);
drop trigger if exists t_ads_touch on public.ads;
create trigger t_ads_touch before update on public.ads for each row execute function public.touch_updated_at();
alter table public.ads enable row level security;
drop policy if exists ads_read  on public.ads;
drop policy if exists ads_admin on public.ads;
create policy ads_read  on public.ads for select using (
  (active and (starts_on is null or starts_on <= (now() at time zone 'America/Phoenix')::date)
          and (ends_on is null or ends_on >= (now() at time zone 'America/Phoenix')::date) and private.can_view())
  or private.is_admin());
create policy ads_admin on public.ads for all using (private.is_admin()) with check (private.is_admin());
grant select on public.ads to anon, authenticated;
grant insert, update, delete on public.ads to authenticated;

-- what the website reads: ads running today (Arizona time)
create or replace view public.ads_live with (security_invoker = true) as
select id, slot, advertiser, alt, image_path, image_url, click_url, weight from public.ads
where active and (starts_on is null or starts_on <= (now() at time zone 'America/Phoenix')::date)
  and (ends_on is null or ends_on >= (now() at time zone 'America/Phoenix')::date);
grant select on public.ads_live to anon, authenticated;
grant all on public.ads, public.ads_live to service_role;
