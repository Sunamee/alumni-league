-- =====================================================================
-- Schedule: games and events for every sport across the calendar year.
-- An event (tournament, rivalry night, alumni game, camp…) holds one or
-- more games: date, time, location, Team A vs Team B.
-- visibility: 'public'  = everyone who can view the site
--             'private' = admins only (drafts, internal or invite-only)
-- Only admins add, edit or delete. Safe to re-run.
-- =====================================================================
create table if not exists public.schedule_events (
  id            uuid primary key default gen_random_uuid(),
  sport         text not null check (length(sport) between 2 and 40),
  title         text not null check (length(title) between 3 and 140),
  kind          text not null default 'Event' check (length(kind) between 2 and 40),
  contact_name  text check (length(contact_name) <= 120),
  contact_url   text check (contact_url is null or (length(contact_url) <= 500 and contact_url ~ '^(https://[^\s<>"]+|mailto:[^\s<>"@]+@[^\s<>"]+)$')),
  notes         text check (length(notes) <= 1000),
  visibility    text not null default 'public' check (visibility in ('public','private')),
  created_by    uuid default auth.uid() references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create table if not exists public.schedule_games (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.schedule_events(id) on delete cascade,
  game_date  date not null,
  game_time  time,
  location   text check (length(location) <= 160),
  team_a     text check (length(team_a) <= 100),
  team_b     text check (length(team_b) <= 100),
  label      text check (length(label) <= 80),
  sort       int not null default 0
);
create index if not exists schedule_games_event on public.schedule_games (event_id, game_date, game_time);
create index if not exists schedule_games_date on public.schedule_games (game_date);

alter table public.schedule_events enable row level security;
alter table public.schedule_games enable row level security;
drop policy if exists schedule_events_read on public.schedule_events;
drop policy if exists schedule_events_admin on public.schedule_events;
drop policy if exists schedule_games_read on public.schedule_games;
drop policy if exists schedule_games_admin on public.schedule_games;
create policy schedule_events_read on public.schedule_events for select
  using ((visibility = 'public' and private.can_view()) or private.is_admin());
create policy schedule_events_admin on public.schedule_events for all
  using (private.is_admin()) with check (private.is_admin());
create policy schedule_games_read on public.schedule_games for select
  using (exists (select 1 from public.schedule_events e where e.id = event_id and ((e.visibility = 'public' and private.can_view()) or private.is_admin())));
create policy schedule_games_admin on public.schedule_games for all
  using (private.is_admin()) with check (private.is_admin());
revoke all on public.schedule_events, public.schedule_games from anon, authenticated;
grant select on public.schedule_events, public.schedule_games to anon, authenticated;
grant insert, update, delete on public.schedule_events, public.schedule_games to authenticated;
grant all on public.schedule_events, public.schedule_games to service_role;

create or replace function private.touch_schedule_event() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists t_schedule_events_touch on public.schedule_events;
create trigger t_schedule_events_touch before update on public.schedule_events for each row execute function private.touch_schedule_event();
