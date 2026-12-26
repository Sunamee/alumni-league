-- =====================================================================
-- Team photo tags with positions.
-- Anyone signed in can tag a player in a team photo by clicking on them.
--  * An admin's tag is saved straight to team_photo_athletes (shown on the site).
--  * Anyone else's tag goes to photo_tag_requests and waits for an admin
--    (admin.html > Review > Photo tags) to approve or reject it.
-- x and y are the tag's position as a fraction of the photo's width and height (0 to 1).
-- =====================================================================
alter table public.team_photo_athletes add column if not exists x real check (x between 0 and 1);
alter table public.team_photo_athletes add column if not exists y real check (y between 0 and 1);
alter table public.team_photo_athletes add column if not exists tagged_by uuid;

create table if not exists public.photo_tag_requests (
  id            uuid primary key default gen_random_uuid(),
  team_photo_id uuid not null references public.team_photos(id) on delete cascade,
  athlete_id    uuid not null references public.athletes(id) on delete cascade,
  x             real not null check (x between 0 and 1),
  y             real not null check (y between 0 and 1),
  requested_by  uuid not null default auth.uid(),
  created_at    timestamptz not null default now(),
  unique (team_photo_id, athlete_id, requested_by)
);
create index if not exists photo_tag_requests_created on public.photo_tag_requests (created_at);
alter table public.photo_tag_requests enable row level security;
drop policy if exists tag_requests_read  on public.photo_tag_requests;
drop policy if exists tag_requests_admin on public.photo_tag_requests;
create policy tag_requests_read  on public.photo_tag_requests for select using (requested_by = auth.uid() or private.is_admin());
create policy tag_requests_admin on public.photo_tag_requests for delete using (private.is_admin());
grant select, delete on public.photo_tag_requests to authenticated;
grant all on public.photo_tag_requests to service_role;

-- Tag a player at a spot in a team photo. Returns 'approved' (admin) or 'pending' (sent for review).
create or replace function private.photo_tag(p_photo uuid, p_athlete uuid, p_x real, p_y real) returns text
language plpgsql security definer set search_path = private, public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Sign in to tag players.' using errcode = '28000'; end if;
  if not private.can_view() then raise exception 'The site is in private preview.' using errcode = '42501'; end if;
  if p_x is null or p_y is null or p_x < 0 or p_x > 1 or p_y < 0 or p_y > 1 then raise exception 'Click on the player in the photo.' using errcode = '22023'; end if;
  if not exists (select 1 from team_photos where id = p_photo and status = 'published') then raise exception 'That photo isn''t available.' using errcode = '22023'; end if;
  if not exists (select 1 from athletes where id = p_athlete and status = 'published') then raise exception 'Pick a player from the list.' using errcode = '22023'; end if;
  if private.is_admin() then
    insert into team_photo_athletes (team_photo_id, athlete_id, x, y, tagged_by) values (p_photo, p_athlete, p_x, p_y, uid)
    on conflict (team_photo_id, athlete_id) do update set x = excluded.x, y = excluded.y, tagged_by = excluded.tagged_by;
    delete from photo_tag_requests where team_photo_id = p_photo and athlete_id = p_athlete;
    return 'approved';
  end if;
  if exists (select 1 from forum_bans where user_id = uid) then raise exception 'This account can''t tag photos.' using errcode = '42501'; end if;
  if exists (select 1 from team_photo_athletes where team_photo_id = p_photo and athlete_id = p_athlete and x is not null) then
    raise exception 'That player is already tagged in this photo.' using errcode = '23505'; end if;
  if (select count(*) from photo_tag_requests where requested_by = uid and created_at > now() - interval '1 day') >= 40 then
    raise exception 'You''ve sent 40 tags today. Try again tomorrow.' using errcode = '54000'; end if;
  insert into photo_tag_requests (team_photo_id, athlete_id, x, y, requested_by) values (p_photo, p_athlete, p_x, p_y, uid)
  on conflict (team_photo_id, athlete_id, requested_by) do update set x = excluded.x, y = excluded.y, created_at = now();
  return 'pending';
end $$;

-- Admin: approve (copies the tag onto the photo) or reject a waiting tag.
create or replace function private.photo_tag_review(p_request uuid, p_approve boolean) returns void
language plpgsql security definer set search_path = private, public as $$
declare r photo_tag_requests;
begin
  if not private.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
  select * into r from photo_tag_requests where id = p_request;
  if not found then return; end if;
  if p_approve then
    insert into team_photo_athletes (team_photo_id, athlete_id, x, y, tagged_by) values (r.team_photo_id, r.athlete_id, r.x, r.y, r.requested_by)
    on conflict (team_photo_id, athlete_id) do update set x = excluded.x, y = excluded.y, tagged_by = excluded.tagged_by;
    delete from photo_tag_requests where team_photo_id = r.team_photo_id and athlete_id = r.athlete_id;
  else
    delete from photo_tag_requests where id = p_request;
  end if;
end $$;

revoke all on function private.photo_tag(uuid, uuid, real, real), private.photo_tag_review(uuid, boolean) from public;
grant execute on function private.photo_tag(uuid, uuid, real, real), private.photo_tag_review(uuid, boolean) to authenticated;
create or replace function public.photo_tag(p_photo uuid, p_athlete uuid, p_x real, p_y real) returns text language sql security invoker set search_path = '' as $$ select private.photo_tag(p_photo, p_athlete, p_x, p_y) $$;
create or replace function public.photo_tag_review(p_request uuid, p_approve boolean) returns void language sql security invoker set search_path = '' as $$ select private.photo_tag_review(p_request, p_approve) $$;
revoke all on function public.photo_tag(uuid, uuid, real, real), public.photo_tag_review(uuid, boolean) from public, anon;
grant execute on function public.photo_tag(uuid, uuid, real, real), public.photo_tag_review(uuid, boolean) to authenticated;

-- Team photos now carry each tag's position and the player's social links.
create or replace view public.team_slides with (security_invoker = true) as
select p.id, s.slug as school_slug, t.sport_slug, sp.name as sport, p.season_year, p.image_path,
       p.caption, p.credit, p.source_url,
       coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'x', x.x, 'y', x.y) order by a.name)
                 from public.team_photo_athletes x join public.athletes a on a.id = x.athlete_id
                 where x.team_photo_id = p.id and a.status = 'published'), '[]'::jsonb) as athletes
from public.team_photos p
join public.teams t on t.id = p.team_id
join public.schools s on s.id = t.school_id
join public.sports sp on sp.slug = t.sport_slug;
