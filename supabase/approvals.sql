-- =====================================================================
-- Everything end users post waits for an admin before it goes live.
-- (Photos, videos, team photos, stories, athlete profiles, corrections and
--  photo tags already go through the review queue; this adds the two that
--  used to publish instantly: Rivalry Talk posts and Top 25 ballots.)
-- Admins' own posts and ballots still go live right away.
-- Authors can see their own waiting items, marked "Waiting for approval".
-- =====================================================================

-- ---------- Rivalry Talk ----------
alter table public.forum_threads drop constraint if exists forum_threads_status_check;
alter table public.forum_threads add constraint forum_threads_status_check check (status in ('visible','hidden','pending'));
alter table public.forum_posts drop constraint if exists forum_posts_status_check;
alter table public.forum_posts add constraint forum_posts_status_check check (status in ('visible','hidden','pending'));

drop policy if exists forum_threads_read on public.forum_threads;
create policy forum_threads_read on public.forum_threads for select
  using ((status = 'visible' and private.can_view()) or (status = 'pending' and created_by = auth.uid()) or private.is_admin());
drop policy if exists forum_posts_read on public.forum_posts;
create policy forum_posts_read on public.forum_posts for select
  using ((status = 'visible' and private.can_view()) or (status = 'pending' and created_by = auth.uid()) or private.is_admin());

create or replace function private.forum_new_thread(p_title text, p_body text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare g text; tid uuid; t text := btrim(coalesce(p_title, '')); b text := btrim(coalesce(p_body, '')); adm boolean := private.is_admin(); st text;
begin
  if length(t) < 3 or length(t) > 120 then raise exception 'Give the topic a title of 3 to 120 characters.' using errcode = '22023'; end if;
  if length(b) < 1 or length(b) > 2000 then raise exception 'Write a first post of up to 2,000 characters.' using errcode = '22023'; end if;
  g := private.forum_gate(t || E'\n' || b);
  if g = 'BANNED' or g like 'BLOCKED:%' then
    return jsonb_build_object('ok', false, 'blocked', true, 'banned', g = 'BANNED', 'left', case when g like 'BLOCKED:%' then split_part(g, ':', 2)::int else 0 end);
  end if;
  if (select count(*) from forum_threads where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'You can start up to 5 topics an hour.' using errcode = '54000';
  end if;
  st := case when adm then 'visible' else 'pending' end;
  insert into forum_threads (title, created_by, author_name, post_count, status) values (t, auth.uid(), g, case when adm then 1 else 0 end, st) returning id into tid;
  insert into forum_posts (thread_id, body, created_by, author_name, status) values (tid, b, auth.uid(), g, st);
  return jsonb_build_object('ok', true, 'id', tid, 'pending', not adm);
end $$;

create or replace function private.forum_reply(p_thread uuid, p_body text) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare g text; pid uuid; b text := btrim(coalesce(p_body, '')); adm boolean := private.is_admin();
begin
  if length(b) < 1 or length(b) > 2000 then raise exception 'Replies can be up to 2,000 characters.' using errcode = '22023'; end if;
  if not exists (select 1 from forum_threads where id = p_thread and status = 'visible') then raise exception 'That topic isn''t available.' using errcode = 'P0002'; end if;
  if (select count(*) from forum_posts where created_by = auth.uid() and status = 'pending') >= 20 then
    raise exception 'You have 20 posts waiting for approval. Please wait for those to be reviewed.' using errcode = '54000';
  end if;
  g := private.forum_gate(b);
  if g = 'BANNED' or g like 'BLOCKED:%' then
    return jsonb_build_object('ok', false, 'blocked', true, 'banned', g = 'BANNED', 'left', case when g like 'BLOCKED:%' then split_part(g, ':', 2)::int else 0 end);
  end if;
  insert into forum_posts (thread_id, body, created_by, author_name, status) values (p_thread, b, auth.uid(), g, case when adm then 'visible' else 'pending' end) returning id into pid;
  if adm then update forum_threads set post_count = post_count + 1, last_post_at = now() where id = p_thread; end if;
  return jsonb_build_object('ok', true, 'id', pid, 'pending', not adm);
end $$;

create or replace function private.forum_moderate(p_action text, p_id uuid, p_reason text default null) returns void
language plpgsql security definer set search_path = private, public as $$
declare tid uuid; first_id uuid;
begin
  perform private.require_admin();
  if p_action in ('approve_post', 'reject_post') then
    update forum_posts set status = case when p_action = 'approve_post' then 'visible' else 'hidden' end
      where id = p_id and status = 'pending' returning thread_id into tid;
    if tid is null then return; end if;
    select id into first_id from forum_posts where thread_id = tid order by created_at limit 1;
    if first_id = p_id then  -- the first post of a new topic decides the topic
      update forum_threads set status = case when p_action = 'approve_post' then 'visible' else 'hidden' end where id = tid and status = 'pending';
    end if;
    update forum_threads t set post_count = (select count(*) from forum_posts p where p.thread_id = t.id and p.status = 'visible'),
      last_post_at = coalesce((select max(p.created_at) from forum_posts p where p.thread_id = t.id and p.status = 'visible'), t.last_post_at)
      where id = tid;
  elsif p_action = 'hide_post' then
    update forum_posts set status = 'hidden' where id = p_id returning thread_id into tid;
    update forum_reports set resolved = true where post_id = p_id;
    update forum_threads t set post_count = (select count(*) from forum_posts p where p.thread_id = t.id and p.status = 'visible') where id = tid;
    update forum_threads t set status = 'hidden' where id = tid and (select p.status from forum_posts p where p.thread_id = t.id order by p.created_at limit 1) = 'hidden';
  elsif p_action = 'show_post' then
    update forum_posts set status = 'visible' where id = p_id returning thread_id into tid;
    update forum_threads t set status = 'visible', post_count = (select count(*) from forum_posts p where p.thread_id = t.id and p.status = 'visible') where id = tid;
  elsif p_action = 'dismiss_reports' then update forum_reports set resolved = true where post_id = p_id;
  elsif p_action = 'hide_thread' then update forum_threads set status = 'hidden' where id = p_id;
  elsif p_action = 'pin_thread' then update forum_threads set pinned = not pinned where id = p_id;
  elsif p_action = 'ban' then
    if p_id = auth.uid() then raise exception 'You can''t ban your own account.'; end if;
    insert into forum_bans (user_id, reason, banned_by) values (p_id, coalesce(nullif(btrim(p_reason), ''), 'Broke the Rivalry Talk rules'), auth.uid())
    on conflict (user_id) do update set reason = excluded.reason, banned_by = excluded.banned_by, automatic = false;
    update forum_posts set status = 'hidden' where created_by = p_id and status = 'pending';
    update forum_threads set status = 'hidden' where created_by = p_id and status = 'pending';
  elsif p_action = 'unban' then delete from forum_bans where user_id = p_id; delete from forum_flags where user_id = p_id;
  else raise exception 'Unknown action';
  end if;
end $$;

-- ---------- Top 25 ballots ----------
alter table public.rank_ballots drop constraint if exists rank_ballots_status_check;
alter table public.rank_ballots add constraint rank_ballots_status_check check (status in ('visible','hidden','pending'));

create or replace function private.rank_save(p_sport text, p_category text, p_picks jsonb) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare g text; bid uuid; n int; item jsonb; i int := 0; aid uuid; why text; all_text text := ''; sl text := slugify(p_sport); st text := case when private.is_admin() then 'visible' else 'pending' end;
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
    if not exists (select 1 from athletes where id = aid and sport_slug = sl and status = 'published') then
      raise exception 'Pick #% isn''t a % athlete on record.', i + 1, p_sport using errcode = '22023';
    end if;
    all_text := all_text || E'\n' || why; i := i + 1;
  end loop;
  if (select count(distinct x->>'athlete_id') from jsonb_array_elements(p_picks) x) <> n then raise exception 'Each athlete can appear only once.' using errcode = '22023'; end if;
  g := private.forum_gate(all_text);
  if g = 'BANNED' or g like 'BLOCKED:%' then
    return jsonb_build_object('ok', false, 'blocked', true, 'banned', g = 'BANNED', 'left', case when g like 'BLOCKED:%' then split_part(g, ':', 2)::int else 0 end);
  end if;
  insert into rank_ballots (user_id, sport, category, voter_name, status) values (auth.uid(), (select name from sports where slug = sl), p_category, g, st)
  on conflict (user_id, sport, category) do update set voter_name = excluded.voter_name, status = excluded.status, updated_at = now()
  returning id into bid;
  delete from rank_picks where ballot_id = bid;
  i := 0;
  for item in select * from jsonb_array_elements(p_picks) loop
    i := i + 1;
    insert into rank_picks (ballot_id, rank, athlete_id, reason) values (bid, i, (item->>'athlete_id')::uuid, btrim(item->>'reason'));
  end loop;
  return jsonb_build_object('ok', true, 'id', bid, 'picks', n, 'pending', st = 'pending');
end $$;
-- rank_moderate(ballot, false) approves a waiting ballot; (ballot, true) rejects or hides it.
