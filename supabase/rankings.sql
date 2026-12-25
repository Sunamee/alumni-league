-- =====================================================================
-- All-Time Top 25: signed-in fans build their own all-time Top 25 for a sport and
-- position group (e.g. Football -> Quarterbacks) and say why each pick belongs.
-- The community ranking adds the ballots up: #1 earns 25 points, #25 earns 1.
-- Reasons go through the same language filter and strikes as Rivalry Talk.
-- Run after schema.sql and forum.sql. Safe to re-run.
-- =====================================================================
create table if not exists public.rank_ballots (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  sport       text not null check (length(sport) between 2 and 40),
  category    text not null check (category ~ '^[A-Za-z &/,.''-]{2,40}$'),
  voter_name  text not null,
  status      text not null default 'visible' check (status in ('visible','hidden')),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, sport, category)
);
create index if not exists rank_ballots_list on public.rank_ballots (sport, category, status);
create table if not exists public.rank_picks (
  ballot_id   uuid not null references public.rank_ballots(id) on delete cascade,
  rank        int not null check (rank between 1 and 25),
  athlete_id  uuid not null references public.athletes(id) on delete cascade,
  reason      text not null check (length(reason) between 10 and 500),
  primary key (ballot_id, rank),
  unique (ballot_id, athlete_id)
);
create index if not exists rank_picks_athlete on public.rank_picks (athlete_id);

alter table public.rank_ballots enable row level security;
alter table public.rank_picks enable row level security;
drop policy if exists rank_ballots_read on public.rank_ballots;
drop policy if exists rank_picks_read on public.rank_picks;
create policy rank_ballots_read on public.rank_ballots for select using ((status = 'visible' and private.can_view()) or user_id = auth.uid() or private.is_admin());
create policy rank_picks_read on public.rank_picks for select using (exists (select 1 from public.rank_ballots b where b.id = ballot_id
  and ((b.status = 'visible' and private.can_view()) or b.user_id = auth.uid() or private.is_admin())));
grant select on public.rank_ballots, public.rank_picks to anon, authenticated;
revoke insert, update, delete on public.rank_ballots, public.rank_picks from anon, authenticated;
grant all on public.rank_ballots, public.rank_picks to service_role;

-- save (or replace) the caller's ballot. p_picks: [{athlete_id, reason}, ...] in rank order
create or replace function private.rank_save(p_sport text, p_category text, p_picks jsonb) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare g text; bid uuid; n int; item jsonb; i int := 0; aid uuid; why text; all_text text := ''; sl text := slugify(p_sport);
begin
  if jsonb_typeof(p_picks) <> 'array' then raise exception 'Picks must be a list.' using errcode = '22023'; end if;
  n := jsonb_array_length(p_picks);
  if n < 1 or n > 25 then raise exception 'Rank between 1 and 25 athletes.' using errcode = '22023'; end if;
  if p_category !~ '^[A-Za-z &/,.''-]{2,40}$' then raise exception 'Choose a category.' using errcode = '22023'; end if;
  if not exists (select 1 from sports where slug = sl) then raise exception 'Choose a sport.' using errcode = '22023'; end if;
  for item in select * from jsonb_array_elements(p_picks) loop
    why := btrim(coalesce(item->>'reason', ''));
    if length(why) < 10 then raise exception 'Say why pick #% belongs in your Top 25 (at least 10 characters).', i + 1 using errcode = '22023'; end if;
    if length(why) > 500 then raise exception 'Keep the reason for pick #% under 500 characters.', i + 1 using errcode = '22023'; end if;
    begin aid := (item->>'athlete_id')::uuid; exception when others then raise exception 'Pick #% isn''t a valid athlete.', i + 1 using errcode = '22023'; end;
    if not exists (select 1 from athletes where id = aid and sport_slug = sl and status = 'published') then raise exception 'Pick #% isn''t a % athlete on record.', i + 1, p_sport using errcode = '22023'; end if;
    all_text := all_text || E'\n' || why; i := i + 1;
  end loop;
  if (select count(distinct x->>'athlete_id') from jsonb_array_elements(p_picks) x) <> n then raise exception 'Each athlete can appear only once.' using errcode = '22023'; end if;
  g := private.forum_gate(all_text);
  if g = 'BANNED' or g like 'BLOCKED:%' then return jsonb_build_object('ok', false, 'blocked', true, 'banned', g = 'BANNED', 'left', case when g like 'BLOCKED:%' then split_part(g, ':', 2)::int else 0 end); end if;
  insert into rank_ballots (user_id, sport, category, voter_name) values (auth.uid(), (select name from sports where slug = sl), p_category, g)
  on conflict (user_id, sport, category) do update set voter_name = excluded.voter_name, updated_at = now()
  returning id into bid;
  delete from rank_picks where ballot_id = bid;
  i := 0;
  for item in select * from jsonb_array_elements(p_picks) loop
    i := i + 1;
    insert into rank_picks (ballot_id, rank, athlete_id, reason) values (bid, i, (item->>'athlete_id')::uuid, btrim(item->>'reason'));
  end loop;
  return jsonb_build_object('ok', true, 'id', bid, 'picks', n);
end $$;

create or replace function private.rank_delete(p_sport text, p_category text) returns void
language plpgsql security definer set search_path = private, public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  delete from rank_ballots where user_id = auth.uid() and sport = (select name from sports where slug = slugify(p_sport)) and category = p_category;
end $$;

-- admins: hide a ballot (for example one with abusive reasons)
create or replace function private.rank_moderate(p_ballot uuid, p_hide boolean) returns void
language plpgsql security definer set search_path = private, public as $$
begin
  perform private.require_admin();
  update rank_ballots set status = case when p_hide then 'hidden' else 'visible' end where id = p_ballot;
end $$;

revoke all on function private.rank_save(text, text, jsonb), private.rank_delete(text, text), private.rank_moderate(uuid, boolean) from public;
grant execute on function private.rank_save(text, text, jsonb), private.rank_delete(text, text), private.rank_moderate(uuid, boolean) to authenticated;
create or replace function public.rank_save(p_sport text, p_category text, p_picks jsonb) returns jsonb language sql security invoker set search_path = '' as $$ select private.rank_save(p_sport, p_category, p_picks) $$;
create or replace function public.rank_delete(p_sport text, p_category text) returns void language sql security invoker set search_path = '' as $$ select private.rank_delete(p_sport, p_category) $$;
create or replace function public.rank_moderate(p_ballot uuid, p_hide boolean) returns void language sql security invoker set search_path = '' as $$ select private.rank_moderate(p_ballot, p_hide) $$;
revoke all on function public.rank_save(text, text, jsonb), public.rank_delete(text, text), public.rank_moderate(uuid, boolean) from public, anon;
grant execute on function public.rank_save(text, text, jsonb), public.rank_delete(text, text), public.rank_moderate(uuid, boolean) to authenticated;

-- the community Top 25 for a sport and category (25 points for #1 ... 1 point for #25)
create or replace function public.rank_results(p_sport text, p_category text)
returns table (athlete_id uuid, points int, ballots int, first_place int, best_rank int)
language sql stable security invoker set search_path = '' as $$
  select p.athlete_id, sum(26 - p.rank)::int, count(*)::int, count(*) filter (where p.rank = 1)::int, min(p.rank)::int
  from public.rank_picks p join public.rank_ballots b on b.id = p.ballot_id
  where b.sport = p_sport and b.category = p_category and b.status = 'visible'
  group by p.athlete_id
  order by 2 desc, 4 desc, 5, 3 desc
  limit 25
$$;
grant execute on function public.rank_results(text, text) to anon, authenticated;

-- how many fans have voted in each list
create or replace function public.rank_counts()
returns table (sport text, category text, ballots int)
language sql stable security invoker set search_path = '' as $$
  select b.sport, b.category, count(*)::int from public.rank_ballots b where b.status = 'visible' group by 1, 2
$$;
grant execute on function public.rank_counts() to anon, authenticated;
