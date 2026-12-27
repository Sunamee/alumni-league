-- =====================================================================
-- 1) Ticket links: each rivalry game can link to an outside ticket seller.
-- 2) Site messages: the Contact Us, Join Us, Fundraiser and Fitness forms.
--    Anyone can send one through public.send_message (rate limited);
--    only admins can read them (admin.html > Messages). Nothing is public.
-- Safe to re-run.
-- =====================================================================

-- ---------- 1) ticket links ----------
alter table public.rivalry_games add column if not exists ticket_url text;
alter table public.rivalry_games drop constraint if exists rivalry_games_ticket_url_check;
alter table public.rivalry_games add constraint rivalry_games_ticket_url_check
  check (ticket_url is null or (length(ticket_url) <= 500 and ticket_url ~ '^https://[^\s<>"]+$'));

-- ---------- 2) site messages ----------
create table if not exists public.site_messages (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('contact','join','fundraiser','fitness')),
  name        text not null check (length(name) between 2 and 120),
  email       text not null check (length(email) <= 200 and email ~ '^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$'),
  phone       text check (length(phone) <= 40),
  topic       text check (length(topic) <= 120),
  organization text check (length(organization) <= 160),
  message     text not null check (length(message) between 1 and 4000),
  details     jsonb not null default '{}'::jsonb check (jsonb_typeof(details) = 'object' and length(details::text) <= 4000),
  user_id     uuid default auth.uid() references auth.users(id) on delete set null,
  status      text not null default 'new' check (status in ('new','handled','archived')),
  created_at  timestamptz not null default now()
);
create index if not exists site_messages_created on public.site_messages (created_at desc);
create index if not exists site_messages_user on public.site_messages (user_id, created_at desc);

alter table public.site_messages enable row level security;
drop policy if exists site_messages_admin_read on public.site_messages;
drop policy if exists site_messages_admin_update on public.site_messages;
drop policy if exists site_messages_admin_delete on public.site_messages;
create policy site_messages_admin_read   on public.site_messages for select using (private.is_admin());
create policy site_messages_admin_update on public.site_messages for update using (private.is_admin()) with check (private.is_admin());
create policy site_messages_admin_delete on public.site_messages for delete using (private.is_admin());
revoke all on public.site_messages from anon, authenticated;
grant select, update, delete on public.site_messages to authenticated;
grant all on public.site_messages to service_role;

create or replace function private.send_message(p_kind text, p_name text, p_email text, p_phone text, p_topic text,
  p_organization text, p_message text, p_details jsonb) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare uid uuid := auth.uid(); em text := lower(btrim(coalesce(p_email, ''))); d jsonb := coalesce(p_details, '{}'::jsonb); k text; v jsonb; clean jsonb := '{}'::jsonb;
begin
  if p_kind not in ('contact','join','fundraiser','fitness') then raise exception 'Unknown form.' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_name, ''))) < 2 then raise exception 'Add your name.' using errcode = '22023'; end if;
  if uid is not null then select coalesce(nullif(em, ''), lower(email)) into em from auth.users where id = uid; end if;
  if em !~ '^[^@\s<>"]+@[^@\s<>"]+\.[a-z]{2,}$' or length(em) > 200 then raise exception 'Check your email address.' using errcode = '22023'; end if;
  if length(btrim(coalesce(p_message, ''))) < 1 then raise exception 'Add a message.' using errcode = '22023'; end if;
  if length(p_message) > 4000 then raise exception 'Keep your message under 4,000 characters.' using errcode = '22023'; end if;
  if jsonb_typeof(d) <> 'object' then d := '{}'::jsonb; end if;
  -- keep only short text values and lists of short text
  for k, v in select * from jsonb_each(d) loop
    if k !~ '^[a-z_]{1,40}$' then continue; end if;
    if jsonb_typeof(v) = 'string' then clean := clean || jsonb_build_object(k, left(v #>> '{}', 300));
    elsif jsonb_typeof(v) = 'array' then clean := clean || jsonb_build_object(k, (select coalesce(jsonb_agg(left(x, 120)), '[]'::jsonb) from (select jsonb_array_elements_text(v) x limit 20) s));
    end if;
  end loop;
  -- limits: 5 an hour per account; for visitors who aren't signed in, 30 an hour in total
  if uid is not null then
    if (select count(*) from site_messages where user_id = uid and created_at > now() - interval '1 hour') >= 5 then
      raise exception 'You''ve sent 5 messages this hour. Please try again later.' using errcode = '54000'; end if;
  elsif (select count(*) from site_messages where user_id is null and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'We''re getting a lot of messages right now. Please try again in a little while.' using errcode = '54000';
  end if;
  insert into site_messages (kind, name, email, phone, topic, organization, message, details, user_id)
  values (p_kind, left(btrim(p_name), 120), em, nullif(left(btrim(coalesce(p_phone, '')), 40), ''), nullif(left(btrim(coalesce(p_topic, '')), 120), ''),
          nullif(left(btrim(coalesce(p_organization, '')), 160), ''), btrim(p_message), clean, uid);
  return jsonb_build_object('ok', true);
end $$;
revoke all on function private.send_message(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function private.send_message(text, text, text, text, text, text, text, jsonb) to anon, authenticated;
create or replace function public.send_message(p_kind text, p_name text, p_email text, p_phone text, p_topic text,
  p_organization text, p_message text, p_details jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select private.send_message(p_kind, p_name, p_email, p_phone, p_topic, p_organization, p_message, p_details) $$;
revoke all on function public.send_message(text, text, text, text, text, text, text, jsonb) from public;
grant execute on function public.send_message(text, text, text, text, text, text, text, jsonb) to anon, authenticated;
