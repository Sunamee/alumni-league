-- =====================================================================
-- Rivalry Talk: a discussion forum on the Rivalry Games page.
-- Signed-in players and fans start topics and reply. Every post is checked
-- against the blocked-language list (profanity, sexual/NSFW content, slurs);
-- blocked posts are refused, and 3 blocked attempts in 24 hours ban the account.
-- Anyone signed in can report a post; admins hide posts and ban or unban people.
-- Run after schema.sql. Safe to re-run.
-- =====================================================================
create table if not exists public.forum_names (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text not null check (length(display_name) between 2 and 30 and display_name ~ '^[A-Za-z0-9][A-Za-z0-9 ._''-]*$'),
  agreed_at    timestamptz not null default now()
);
create unique index if not exists forum_names_lower on public.forum_names (lower(display_name));

create table if not exists public.forum_threads (
  id           uuid primary key default gen_random_uuid(),
  title        text not null check (length(title) between 3 and 120),
  created_by   uuid not null references auth.users(id) on delete cascade,
  author_name  text not null,
  status       text not null default 'visible' check (status in ('visible','hidden')),
  pinned       boolean not null default false,
  post_count   int not null default 0,
  last_post_at timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create index if not exists forum_threads_last on public.forum_threads (pinned desc, last_post_at desc);

create table if not exists public.forum_posts (
  id          uuid primary key default gen_random_uuid(),
  thread_id   uuid not null references public.forum_threads(id) on delete cascade,
  body        text not null check (length(body) between 1 and 2000),
  created_by  uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  status      text not null default 'visible' check (status in ('visible','hidden')),
  created_at  timestamptz not null default now()
);
create index if not exists forum_posts_thread on public.forum_posts (thread_id, created_at);
create index if not exists forum_posts_author on public.forum_posts (created_by, created_at desc);

create table if not exists public.forum_reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.forum_posts(id) on delete cascade,
  reporter    uuid not null references auth.users(id) on delete cascade,
  reason      text check (length(reason) <= 300),
  resolved    boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (post_id, reporter)
);
create table if not exists public.forum_bans (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  reason      text not null,
  banned_by   uuid,
  automatic   boolean not null default false,
  created_at  timestamptz not null default now()
);
create table if not exists public.forum_flags (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  matched     text not null,
  excerpt     text,
  created_at  timestamptz not null default now()
);
create index if not exists forum_flags_user on public.forum_flags (user_id, created_at desc);
create table if not exists public.forum_blocked_words (
  word     text primary key check (word ~ '^[a-z]{2,30}$'),
  anywhere boolean not null default false   -- true: also caught inside other words and with spaces or symbols between letters
);

alter table public.forum_names enable row level security;
alter table public.forum_threads enable row level security;
alter table public.forum_posts enable row level security;
alter table public.forum_reports enable row level security;
alter table public.forum_bans enable row level security;
alter table public.forum_flags enable row level security;
alter table public.forum_blocked_words enable row level security;
do $$ declare r record; begin
  for r in select policyname, tablename from pg_policies where schemaname = 'public' and tablename like 'forum\_%' loop
    execute format('drop policy %I on public.%I', r.policyname, r.tablename);
  end loop;
end $$;
-- reading: visible topics and posts for anyone who can view the site; admins see everything
create policy forum_threads_read on public.forum_threads for select using ((status = 'visible' and private.can_view()) or private.is_admin());
create policy forum_posts_read   on public.forum_posts   for select using ((status = 'visible' and private.can_view()) or private.is_admin());
create policy forum_names_read   on public.forum_names   for select using (user_id = auth.uid() or private.is_admin());
create policy forum_bans_self    on public.forum_bans    for select using (user_id = auth.uid() or private.is_admin());
create policy forum_reports_admin on public.forum_reports for select using (private.is_admin());
create policy forum_flags_admin  on public.forum_flags   for select using (private.is_admin());
create policy forum_words_admin  on public.forum_blocked_words for select using (private.is_admin());
-- all writes go through the functions below
grant select on public.forum_threads, public.forum_posts, public.forum_names, public.forum_bans to anon, authenticated;
grant select on public.forum_reports, public.forum_flags, public.forum_blocked_words to authenticated;
revoke insert, update, delete on public.forum_threads, public.forum_posts, public.forum_names, public.forum_bans,
  public.forum_reports, public.forum_flags, public.forum_blocked_words from anon, authenticated;
grant all on public.forum_threads, public.forum_posts, public.forum_names, public.forum_bans, public.forum_reports,
  public.forum_flags, public.forum_blocked_words to service_role;

-- the blocked-language list (admins add more on admin.html > Forum)
insert into public.forum_blocked_words (word, anywhere) values
 ('fuck',true),('motherfucker',true),('shit',true),('bullshit',true),('cunt',true),('nigger',true),('nigga',true),('faggot',true),
 ('blowjob',true),('handjob',true),('asshole',true),('dickhead',true),('jizz',true),('pussy',true),('whore',true),('slut',true),
 ('bitch',true),('bastard',true),('wanker',true),('twat',true),('dildo',true),('porn',true),('retard',true),
 ('ass',false),('dick',false),('cock',false),('piss',false),('prick',false),('tits',false),('titties',false),('boobs',false),
 ('cum',false),('nude',false),('nudes',false),('sex',false),('sexy',false),('horny',false),('penis',false),('vagina',false),
 ('fag',false),('kike',false),('spic',false),('chink',false),('tranny',false),('douche',false),
 ('stfu',false),('wtf',false),('kys',false)
on conflict (word) do nothing;

-- does the text use blocked language? returns the matched word or null
create or replace function private.forum_blocked(p text) returns text
language plpgsql stable security definer set search_path = private, public as $$
declare t text; letters text; squeezed text; masked text; w record;
begin
  t := lower(coalesce(p, ''));
  t := translate(t, '0134578@$!|', 'oieastbasil');           -- common look-alike characters
  squeezed := regexp_replace(t, '([a-z])\1+', '\1', 'g');     -- fuuuck -> fuck
  letters := regexp_replace(squeezed, '[^a-z]', '', 'g');     -- f.u c-k -> fuck
  masked := regexp_replace(lower(coalesce(p, '')), '[^a-z*#]', '', 'g');
  for w in select word, anywhere from forum_blocked_words loop
    if t ~ ('\m' || w.word || '\M') or squeezed ~ ('\m' || regexp_replace(w.word, '([a-z])\1+', '\1', 'g') || '\M') then return w.word; end if;
    if w.anywhere and (position(w.word in t) > 0 or position(regexp_replace(w.word, '([a-z])\1+', '\1', 'g') in letters) > 0) then return w.word; end if;
    -- masked letters: f*ck, sh#t
    if masked ~ '[*#]' and masked ~ (left(w.word, 1) || regexp_replace(substr(w.word, 2), '([a-z])', '[\1*#]', 'g')) and length(w.word) >= 3 then return w.word; end if;
  end loop;
  return null;
end $$;

-- shared checks before any post: signed in, can view, not banned, has a name, not posting too fast, clean language
create or replace function private.forum_gate(p_text text) returns text
language plpgsql security definer set search_path = private, public as $$
declare uid uuid := auth.uid(); nm text; hit text; strikes int; recent int;
begin
  if uid is null then raise exception 'Sign in to post.' using errcode = '28000'; end if;
  if not private.can_view() then raise exception 'The site is in private preview.' using errcode = '42501'; end if;
  if exists (select 1 from forum_bans where user_id = uid) then raise exception 'This account is banned from Rivalry Talk.' using errcode = '42501'; end if;
  select display_name into nm from forum_names where user_id = uid;
  if nm is null then raise exception 'Choose a display name and agree to the rules first.' using errcode = '22023'; end if;
  select count(*) into recent from forum_posts where created_by = uid and created_at > now() - interval '1 minute';
  if recent >= 5 then raise exception 'You''re posting too fast. Wait a minute and try again.' using errcode = '54000'; end if;
  hit := private.forum_blocked(p_text);
  if hit is not null then
    insert into forum_flags (user_id, matched, excerpt) values (uid, hit, left(p_text, 300));
    select count(*) into strikes from forum_flags where user_id = uid and created_at > now() - interval '24 hours';
    if strikes >= 3 then
      insert into forum_bans (user_id, reason, automatic) values (uid, 'Blocked language 3 times in 24 hours', true) on conflict (user_id) do nothing;
      return 'BANNED';
    end if;
    return 'BLOCKED:' || (3 - strikes);
  end if;
  return nm;
end $$;

create or replace function private.forum_set_name(p_name text) returns text
language plpgsql security definer set search_path = private, public as $$
declare uid uuid := auth.uid(); n text := btrim(regexp_replace(coalesce(p_name, ''), '\s+', ' ', 'g'));
begin
  if uid is null then raise exception 'Sign in first.' using errcode = '28000'; end if;
  if not private.can_view() then raise exception 'The site is in private preview.' using errcode = '42501'; end if;
  if exists (select 1 from forum_bans where user_id = uid) then raise exception 'This account is banned from Rivalry Talk.' using errcode = '42501'; end if;
  if n !~ '^[A-Za-z0-9][A-Za-z0-9 ._''-]{1,29}$' then raise exception 'Use 2 to 30 letters, numbers, spaces, dots, dashes or apostrophes.' using errcode = '22023'; end if;
  if private.forum_blocked(n) is not null then raise exception 'That name isn''t allowed. Choose another.' using errcode = '22023'; end if;
  if exists (select 1 from forum_names where lower(display_name) = lower(n) and user_id <> uid) then raise exception 'That name is taken. Choose another.' using errcode = '23505'; end if;
  insert into forum_names (user_id, display_name) values (uid, n)
  on conflict (user_id) do update set display_name = excluded.display_name;
  return n;
end $$;

create or replace function private.forum_new_thread(p_title text, p_body text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare g text; tid uuid; t text := btrim(coalesce(p_title, '')); b text := btrim(coalesce(p_body, ''));
begin
  if length(t) < 3 or length(t) > 120 then raise exception 'Give the topic a title of 3 to 120 characters.' using errcode = '22023'; end if;
  if length(b) < 1 or length(b) > 2000 then raise exception 'Write a first post of up to 2,000 characters.' using errcode = '22023'; end if;
  g := private.forum_gate(t || E'\n' || b);
  if g = 'BANNED' or g like 'BLOCKED:%' then return jsonb_build_object('ok', false, 'blocked', true, 'banned', g = 'BANNED', 'left', case when g like 'BLOCKED:%' then split_part(g, ':', 2)::int else 0 end); end if;
  if (select count(*) from forum_threads where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You can start up to 5 topics an hour.' using errcode = '54000'; end if;
  insert into forum_threads (title, created_by, author_name, post_count) values (t, auth.uid(), g, 1) returning id into tid;
  insert into forum_posts (thread_id, body, created_by, author_name) values (tid, b, auth.uid(), g);
  return jsonb_build_object('ok', true, 'id', tid);
end $$;

create or replace function private.forum_reply(p_thread uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare g text; pid uuid; b text := btrim(coalesce(p_body, ''));
begin
  if length(b) < 1 or length(b) > 2000 then raise exception 'Replies can be up to 2,000 characters.' using errcode = '22023'; end if;
  if not exists (select 1 from forum_threads where id = p_thread and status = 'visible') then raise exception 'That topic isn''t available.' using errcode = 'P0002'; end if;
  g := private.forum_gate(b);
  if g = 'BANNED' or g like 'BLOCKED:%' then return jsonb_build_object('ok', false, 'blocked', true, 'banned', g = 'BANNED', 'left', case when g like 'BLOCKED:%' then split_part(g, ':', 2)::int else 0 end); end if;
  insert into forum_posts (thread_id, body, created_by, author_name) values (p_thread, b, auth.uid(), g) returning id into pid;
  update forum_threads set post_count = post_count + 1, last_post_at = now() where id = p_thread;
  return jsonb_build_object('ok', true, 'id', pid);
end $$;

create or replace function private.forum_report(p_post uuid, p_reason text) returns void
language plpgsql security definer set search_path = private, public as $$
begin
  if auth.uid() is null then raise exception 'Sign in to report a post.' using errcode = '28000'; end if;
  if not exists (select 1 from forum_posts where id = p_post and status = 'visible') then raise exception 'That post isn''t available.' using errcode = 'P0002'; end if;
  insert into forum_reports (post_id, reporter, reason) values (p_post, auth.uid(), left(btrim(coalesce(p_reason, '')), 300))
  on conflict (post_id, reporter) do nothing;
end $$;

-- admin moderation
create or replace function private.forum_moderate(p_action text, p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = private, public as $$
declare tid uuid;
begin
  perform private.require_admin();
  if p_action = 'hide_post' then
    update forum_posts set status = 'hidden' where id = p_id returning thread_id into tid;
    update forum_reports set resolved = true where post_id = p_id;
    update forum_threads t set post_count = (select count(*) from forum_posts p where p.thread_id = t.id and p.status = 'visible') where id = tid;
    -- a topic whose first post is hidden is hidden too
    update forum_threads t set status = 'hidden' where id = tid
      and (select p.status from forum_posts p where p.thread_id = t.id order by p.created_at limit 1) = 'hidden';
  elsif p_action = 'show_post' then
    update forum_posts set status = 'visible' where id = p_id returning thread_id into tid;
    update forum_threads t set status = 'visible', post_count = (select count(*) from forum_posts p where p.thread_id = t.id and p.status = 'visible') where id = tid;
  elsif p_action = 'dismiss_reports' then
    update forum_reports set resolved = true where post_id = p_id;
  elsif p_action = 'hide_thread' then
    update forum_threads set status = 'hidden' where id = p_id;
  elsif p_action = 'pin_thread' then
    update forum_threads set pinned = not pinned where id = p_id;
  elsif p_action = 'ban' then
    if p_id = auth.uid() then raise exception 'You can''t ban your own account.'; end if;
    insert into forum_bans (user_id, reason, banned_by) values (p_id, coalesce(nullif(btrim(p_reason), ''), 'Broke the Rivalry Talk rules'), auth.uid())
    on conflict (user_id) do update set reason = excluded.reason, banned_by = excluded.banned_by, automatic = false;
  elsif p_action = 'unban' then
    delete from forum_bans where user_id = p_id;
    delete from forum_flags where user_id = p_id;
  else
    raise exception 'Unknown action';
  end if;
end $$;

create or replace function private.forum_words(p_action text, p_word text, p_anywhere boolean default false) returns void
language plpgsql security definer set search_path = private, public as $$
declare w text := lower(btrim(coalesce(p_word, '')));
begin
  perform private.require_admin();
  if w !~ '^[a-z]{2,30}$' then raise exception 'Use one word of 2 to 30 letters.'; end if;
  if p_action = 'add' then insert into forum_blocked_words (word, anywhere) values (w, coalesce(p_anywhere, false)) on conflict (word) do update set anywhere = excluded.anywhere;
  elsif p_action = 'remove' then delete from forum_blocked_words where word = w;
  else raise exception 'Unknown action'; end if;
end $$;

-- names of people in the moderation lists (admins only)
create or replace function private.forum_people() returns table (user_id uuid, display_name text, banned boolean, reason text, automatic boolean, banned_at timestamptz, flags_24h int)
language plpgsql stable security definer set search_path = private, public as $$
begin
  perform private.require_admin();
  return query
    select n.user_id, n.display_name, b.user_id is not null, b.reason, coalesce(b.automatic, false), b.created_at,
      (select count(*)::int from forum_flags f where f.user_id = n.user_id and f.created_at > now() - interval '24 hours')
    from forum_names n left join forum_bans b on b.user_id = n.user_id
    union all
    select b.user_id, null, true, b.reason, b.automatic, b.created_at, 0 from forum_bans b where not exists (select 1 from forum_names n where n.user_id = b.user_id);
end $$;

revoke all on function private.forum_blocked(text), private.forum_gate(text) from public, anon, authenticated;
revoke all on function private.forum_set_name(text), private.forum_new_thread(text, text), private.forum_reply(uuid, text),
  private.forum_report(uuid, text), private.forum_moderate(text, uuid, text), private.forum_words(text, text, boolean), private.forum_people() from public;
grant execute on function private.forum_set_name(text), private.forum_new_thread(text, text), private.forum_reply(uuid, text),
  private.forum_report(uuid, text), private.forum_moderate(text, uuid, text), private.forum_words(text, text, boolean), private.forum_people() to authenticated;

create or replace function public.forum_set_name(p_name text) returns text language sql security invoker set search_path = '' as $$ select private.forum_set_name(p_name) $$;
create or replace function public.forum_new_thread(p_title text, p_body text) returns jsonb language sql security invoker set search_path = '' as $$ select private.forum_new_thread(p_title, p_body) $$;
create or replace function public.forum_reply(p_thread uuid, p_body text) returns jsonb language sql security invoker set search_path = '' as $$ select private.forum_reply(p_thread, p_body) $$;
create or replace function public.forum_report(p_post uuid, p_reason text) returns void language sql security invoker set search_path = '' as $$ select private.forum_report(p_post, p_reason) $$;
create or replace function public.forum_moderate(p_action text, p_id uuid, p_reason text default null) returns void language sql security invoker set search_path = '' as $$ select private.forum_moderate(p_action, p_id, p_reason) $$;
create or replace function public.forum_words(p_action text, p_word text, p_anywhere boolean default false) returns void language sql security invoker set search_path = '' as $$ select private.forum_words(p_action, p_word, p_anywhere) $$;
create or replace function public.forum_people() returns table (user_id uuid, display_name text, banned boolean, reason text, automatic boolean, banned_at timestamptz, flags_24h int)
  language sql stable security invoker set search_path = '' as $$ select * from private.forum_people() $$;
revoke all on function public.forum_set_name(text), public.forum_new_thread(text, text), public.forum_reply(uuid, text), public.forum_report(uuid, text),
  public.forum_moderate(text, uuid, text), public.forum_words(text, text, boolean), public.forum_people() from public, anon;
grant execute on function public.forum_set_name(text), public.forum_new_thread(text, text), public.forum_reply(uuid, text), public.forum_report(uuid, text),
  public.forum_moderate(text, uuid, text), public.forum_words(text, text, boolean), public.forum_people() to authenticated;

-- private.forum_gate writes flags and bans that must survive the function returning normally
