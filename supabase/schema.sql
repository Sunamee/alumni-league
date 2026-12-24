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
  ('lacrosse','Lacrosse',14)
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
  kind         text not null check (kind in ('school','athlete','award','news','team_photo','correction','removal')),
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
                public.athletes, public.awards, public.news to anon, authenticated;
grant insert, update, delete on public.sports, public.schools, public.teams, public.team_photos,
                public.athletes, public.awards, public.news, public.sources to authenticated;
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
                 from public.awards w where w.athlete_id = a.id), '[]'::jsonb) as awards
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
       p.caption, p.credit, p.source_url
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
  return v;
end $$;

-- Save an athlete and replace their awards. p uses the page's field names.
create or replace function private.save_athlete(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare v uuid := p_id; sch uuid; w jsonb;
begin
  perform require_admin();
  sch := resolve_school(p);
  if v is null then
    insert into athletes (name, school_id, school_name, city, sport_slug, position, grad_year, path, college, college_level, pro_team, bio, created_by)
    values (trim(p->>'name'), sch, nullif(trim(p->>'school'),''), nullif(p->>'city',''), sport_slug_for(p->>'sport'),
            nullif(p->>'position',''), nullif(p->>'gradYear','')::int, nullif(p->>'path',''), nullif(p->>'college',''),
            nullif(p->>'collegeLevel',''), nullif(p->>'proTeam',''), nullif(p->>'bio',''), auth.uid())
    returning id into v;
  else
    update athletes set name = coalesce(nullif(trim(p->>'name'),''), name), school_id = coalesce(sch, school_id),
      school_name = coalesce(nullif(trim(p->>'school'),''), school_name), city = nullif(p->>'city',''),
      sport_slug = coalesce(sport_slug_for(p->>'sport'), sport_slug), position = nullif(p->>'position',''),
      grad_year = nullif(p->>'gradYear','')::int, path = nullif(p->>'path',''), college = nullif(p->>'college',''),
      college_level = nullif(p->>'collegeLevel',''), pro_team = coalesce(nullif(p->>'proTeam',''), pro_team)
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
