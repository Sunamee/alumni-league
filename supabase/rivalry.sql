-- =====================================================================
-- Rivalry games: the Rivalry Games page's matchup banner (left/right arrows)
-- and its "Upcoming rivalry games" grid, plus the home page's Upcoming Events.
-- Admins add games on admin.html (Rivalry games tab). With no upcoming games
-- in the table, the site shows labeled example games.
-- =====================================================================
create table if not exists public.rivalry_games (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (length(title) between 1 and 120),
  kicker      text check (length(kicker) <= 120),
  sport       text check (length(sport) <= 60),
  game_date   date not null,
  game_time   text check (length(game_time) <= 20),
  doors_time  text check (length(doors_time) <= 20),
  venue       text check (length(venue) <= 160),
  home_name   text not null check (length(home_name) between 1 and 80),
  home_city   text check (length(home_city) <= 60),
  home_abbr   text check (length(home_abbr) <= 4),
  away_name   text not null check (length(away_name) between 1 and 80),
  away_city   text check (length(away_city) <= 60),
  away_abbr   text check (length(away_abbr) <= 4),
  active      boolean not null default true,
  created_by  uuid default auth.uid(),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists rivalry_games_date on public.rivalry_games (game_date);
drop trigger if exists t_rivalry_games_touch on public.rivalry_games;
create trigger t_rivalry_games_touch before update on public.rivalry_games for each row execute function public.touch_updated_at();
alter table public.rivalry_games enable row level security;
drop policy if exists rivalry_games_read  on public.rivalry_games;
drop policy if exists rivalry_games_admin on public.rivalry_games;
create policy rivalry_games_read  on public.rivalry_games for select using ((active and private.can_view()) or private.is_admin());
create policy rivalry_games_admin on public.rivalry_games for all using (private.is_admin()) with check (private.is_admin());
grant select on public.rivalry_games to anon, authenticated;
grant insert, update, delete on public.rivalry_games to authenticated;
grant all on public.rivalry_games to service_role;
