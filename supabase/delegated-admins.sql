-- =====================================================================
-- School, Sport and Player Admins (delegated admins).
--   School Admin : one school, every sport and player at that school
--   Sport Admin  : one sport at one school, and its players
--   Player Admin : one player
-- People request a role (request_role); it waits as 'pending' until a site
-- admin approves it (admin.html > Access). Approved delegated admins still
-- cannot publish anything: everything they upload goes into the review queue
-- like any member's, labeled with their role (submissions.scope_label), so a
-- site admin approves it before it goes live. Safe to re-run.
-- =====================================================================
create table if not exists public.delegated_roles (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  email       text,
  full_name   text check (length(full_name) <= 120),
  role        text not null check (role in ('school','sport','player')),
  school_id   uuid references public.schools(id) on delete cascade,
  sport_slug  text references public.sports(slug) on delete cascade,
  athlete_id  uuid references public.athletes(id) on delete cascade,
  title       text check (length(title) <= 80),
  note        text check (length(note) <= 1000),
  status      text not null default 'pending' check (status in ('pending','approved','rejected','revoked')),
  decided_by  uuid references auth.users(id) on delete set null,
  decided_at  timestamptz,
  decision_note text check (length(decision_note) <= 500),
  created_at  timestamptz not null default now(),
  constraint delegated_roles_scope check (
    (role = 'school' and school_id is not null and athlete_id is null) or
    (role = 'sport'  and school_id is not null and sport_slug is not null and athlete_id is null) or
    (role = 'player' and athlete_id is not null))
);
create unique index if not exists delegated_roles_one_active on public.delegated_roles
  (user_id, role, coalesce(school_id::text,''), coalesce(sport_slug,''), coalesce(athlete_id::text,''))
  where status in ('pending','approved');
create index if not exists delegated_roles_user on public.delegated_roles (user_id, status);

alter table public.delegated_roles enable row level security;
drop policy if exists delegated_roles_read on public.delegated_roles;
create policy delegated_roles_read on public.delegated_roles for select using (user_id = auth.uid() or private.is_admin());
revoke all on public.delegated_roles from anon, authenticated;
grant select on public.delegated_roles to authenticated;
grant all on public.delegated_roles to service_role;

-- ask for a role
create or replace function private.request_role(p_role text, p_school text, p_sport text, p_athlete uuid, p_title text, p_name text, p_note text)
returns jsonb language plpgsql security definer set search_path = private, public as $$
declare uid uuid := auth.uid(); sid uuid; sp text; aid uuid; rid uuid;
begin
  if uid is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if p_role not in ('school','sport','player') then raise exception 'Choose a role.' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_name,''))) < 2 then raise exception 'Add your name.' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_title,''))) < 2 then raise exception 'Say how you are connected (for example Athletic Director, Head Coach, Parent).' using errcode = '22023'; end if;
  if p_role in ('school','sport') then
    sid := resolve_school(jsonb_build_object('school', p_school));
    if sid is null then raise exception 'Pick a school from the list.' using errcode = '22023'; end if;
  end if;
  if p_role = 'sport' then
    select slug into sp from sports where slug = slugify(p_sport) or lower(name) = lower(btrim(p_sport)) limit 1;
    if sp is null then raise exception 'Pick a sport.' using errcode = '22023'; end if;
  end if;
  if p_role = 'player' then
    select id into aid from athletes where id = p_athlete and status = 'published';
    if aid is null then raise exception 'Pick a player from the list.' using errcode = '22023'; end if;
  end if;
  if (select count(*) from delegated_roles where user_id = uid and status = 'pending') >= 5 then
    raise exception 'You have 5 requests waiting. Please wait for those to be reviewed.' using errcode = '54000';
  end if;
  begin
    insert into delegated_roles (user_id, email, full_name, role, school_id, sport_slug, athlete_id, title, note)
    values (uid, (select email from auth.users where id = uid), left(btrim(p_name),120), p_role, sid, sp, aid, left(btrim(p_title),80), nullif(left(btrim(coalesce(p_note,'')),1000),''))
    returning id into rid;
  exception when unique_violation then
    raise exception 'You already have this role or a request for it.' using errcode = '23505';
  end;
  return jsonb_build_object('ok', true, 'id', rid);
end $$;

-- approve, reject or revoke (site admins only)
create or replace function private.decide_role(p_id uuid, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = private, public as $$
begin
  perform private.require_admin();
  if p_action not in ('approve','reject','revoke') then raise exception 'Unknown action'; end if;
  update delegated_roles set status = case p_action when 'approve' then 'approved' when 'reject' then 'rejected' else 'revoked' end,
    decided_by = auth.uid(), decided_at = now(), decision_note = nullif(left(btrim(coalesce(p_note,'')),500),'')
  where id = p_id and (p_action = 'revoke' and status = 'approved' or p_action <> 'revoke' and status = 'pending');
  if not found then raise exception 'That request has already been handled.'; end if;
end $$;

-- label a submission with the submitter's matching approved role (most specific wins)
alter table public.submissions add column if not exists scope_role text check (scope_role in ('school','sport','player'));
alter table public.submissions add column if not exists scope_label text check (length(scope_label) <= 200);
create or replace function private.label_submission_scope() returns trigger
language plpgsql security definer set search_path = private, public as $$
declare aid uuid; sid uuid; sp text; r record;
begin
  new.scope_role := null; new.scope_label := null;            -- never trust the client for these
  if new.submitted_by is null or new.origin <> 'user' then return new; end if;
  if not exists (select 1 from delegated_roles where user_id = new.submitted_by and status = 'approved') then return new; end if;
  aid := coalesce(new.target_id, case when (new.payload->>'athlete_id') ~* '^[0-9a-f-]{36}$' then (new.payload->>'athlete_id')::uuid end);
  if new.kind in ('athlete','correction','removal','athlete_photo','award') and aid is not null then
    select a.school_id, a.sport_slug into sid, sp from athletes a where a.id = aid;
  end if;
  if sid is null then sid := resolve_school(new.payload); end if;
  if sp is null and coalesce(new.payload->>'sport','') <> '' then
    select slug into sp from sports where slug = slugify(new.payload->>'sport') or lower(name) = lower(new.payload->>'sport') limit 1;
  end if;
  select d.role, d.school_id, d.sport_slug, d.athlete_id into r from delegated_roles d
  where d.user_id = new.submitted_by and d.status = 'approved' and (
        (d.role = 'player' and aid is not null and d.athlete_id = aid) or
        (d.role = 'sport' and sid is not null and d.school_id = sid and sp is not null and d.sport_slug = sp) or
        (d.role = 'school' and sid is not null and d.school_id = sid))
  order by case d.role when 'player' then 1 when 'sport' then 2 else 3 end limit 1;
  if found then
    new.scope_role := r.role;
    new.scope_label := case r.role
      when 'school' then 'School Admin · ' || coalesce((select name from schools where id = r.school_id), 'school')
      when 'sport'  then 'Sport Admin · ' || coalesce((select name from schools where id = r.school_id), 'school') || ' ' || coalesce((select name from sports where slug = r.sport_slug), r.sport_slug)
      else 'Player Admin · ' || coalesce((select name from athletes where id = r.athlete_id), 'player') end;
  end if;
  return new;
end $$;
drop trigger if exists t_submissions_scope on public.submissions;
create trigger t_submissions_scope before insert on public.submissions for each row execute function private.label_submission_scope();

-- public wrappers
revoke all on function private.request_role(text, text, text, uuid, text, text, text), private.decide_role(uuid, text, text) from public;
grant execute on function private.request_role(text, text, text, uuid, text, text, text), private.decide_role(uuid, text, text) to authenticated;
create or replace function public.request_role(p_role text, p_school text, p_sport text, p_athlete uuid, p_title text, p_name text, p_note text)
returns jsonb language sql security invoker set search_path = '' as $$ select private.request_role(p_role, p_school, p_sport, p_athlete, p_title, p_name, p_note) $$;
create or replace function public.decide_role(p_id uuid, p_action text, p_note text default null)
returns void language sql security invoker set search_path = '' as $$ select private.decide_role(p_id, p_action, p_note) $$;
revoke all on function public.request_role(text, text, text, uuid, text, text, text), public.decide_role(uuid, text, text) from public, anon;
grant execute on function public.request_role(text, text, text, uuid, text, text, text), public.decide_role(uuid, text, text) to authenticated;
