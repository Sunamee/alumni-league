-- =====================================================================
-- Registrations: coaches, players and school administrators sign up on #register.
-- One registration per account (it can be updated). Only the person and admins can read it.
-- Run after schema.sql. Safe to re-run.
-- =====================================================================
create table if not exists public.registrations (
  user_id          uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  role             text not null check (role in ('Coach','Player','School Administrator')),
  title            text not null check (title in ('Head Coach','Assistant Coach','Alum','Other')),
  title_other      text check (length(title_other) <= 80),
  full_name        text not null check (length(btrim(full_name)) between 2 and 120),
  email            text,
  high_school      text not null check (length(btrim(high_school)) between 2 and 160),
  grad_year        int check (grad_year between 1900 and 2100),
  college          text check (length(college) <= 160),
  pro_teams        text check (length(pro_teams) <= 300),
  honors           text check (length(honors) <= 2000),
  play_game        text not null check (play_game in ('Yes','No','Maybe')),
  coach_game       text not null check (coach_game in ('Yes','No','Maybe')),
  share_fundraising text not null check (share_fundraising in ('Yes','No','Maybe')),
  invites          jsonb not null default '[]'::jsonb,
  contact_ok       boolean not null default false check (contact_ok),
  reviewed         boolean not null default false,
  admin_notes      text check (length(admin_notes) <= 1000),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists registrations_created on public.registrations (created_at desc);

-- the email always comes from the account; invites are cleaned and checked
create or replace function private.registrations_clean() returns trigger
language plpgsql security definer set search_path = private, public as $$
declare item jsonb; out jsonb := '[]'::jsonb; seen text[] := '{}'; nm text; em text;
begin
  if tg_op = 'INSERT' then new.user_id := coalesce(auth.uid(), new.user_id); new.created_at := now(); end if;
  if tg_op = 'UPDATE' then new.user_id := old.user_id; new.created_at := old.created_at;
    if not private.is_admin() then new.reviewed := old.reviewed; new.admin_notes := old.admin_notes; end if;
  end if;
  select email into new.email from auth.users where id = new.user_id;
  if new.title <> 'Other' then new.title_other := null; end if;
  if jsonb_typeof(new.invites) <> 'array' then raise exception 'Invites must be a list.' using errcode = '22023'; end if;
  for item in select * from jsonb_array_elements(new.invites) loop
    nm := left(btrim(coalesce(item->>'name', '')), 80); em := lower(btrim(coalesce(item->>'email', '')));
    if nm = '' and em = '' then continue; end if;
    if em !~ '^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$' or length(em) > 200 then raise exception 'Check the email for %.', coalesce(nullif(nm, ''), 'an invited player') using errcode = '22023'; end if;
    if em = any(seen) or em = lower(coalesce(new.email, '')) then continue; end if;
    seen := seen || em; out := out || jsonb_build_object('name', nm, 'email', em);
  end loop;
  if jsonb_array_length(out) > 10 then raise exception 'You can invite up to 10 alumni.' using errcode = '22023'; end if;
  new.invites := out; new.updated_at := now();
  new.full_name := btrim(new.full_name); new.high_school := btrim(new.high_school);
  return new;
end $$;
drop trigger if exists t_registrations_clean on public.registrations;
create trigger t_registrations_clean before insert or update on public.registrations for each row execute function private.registrations_clean();

alter table public.registrations enable row level security;
drop policy if exists registrations_own_read on public.registrations;
drop policy if exists registrations_own_insert on public.registrations;
drop policy if exists registrations_own_update on public.registrations;
drop policy if exists registrations_admin on public.registrations;
create policy registrations_own_read   on public.registrations for select using (user_id = auth.uid() or private.is_admin());
create policy registrations_own_insert on public.registrations for insert with check (user_id = auth.uid() and private.can_view());
create policy registrations_own_update on public.registrations for update using (user_id = auth.uid() or private.is_admin()) with check (user_id = auth.uid() or private.is_admin());
create policy registrations_admin      on public.registrations for delete using (private.is_admin());
revoke all on public.registrations from anon;
grant select, insert, update, delete on public.registrations to authenticated;
grant all on public.registrations to service_role;
