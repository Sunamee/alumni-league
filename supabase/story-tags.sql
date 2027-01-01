-- =====================================================================
-- Story tags. Each story can carry:
--   tags          topic tags, e.g. Nutrition, Fitness, Rivalry game
--   tag_athletes  players the story is about (athlete ids)
--   tag_schools   schools or teams the story is about (names)
-- "Home page" is the existing featured flag (home page slideshow).
-- The Nutrition page shows stories tagged Nutrition. Safe to re-run.
-- =====================================================================
alter table public.news add column if not exists tags         text[] not null default '{}';
alter table public.news add column if not exists tag_athletes uuid[] not null default '{}';
alter table public.news add column if not exists tag_schools  text[] not null default '{}';
alter table public.news drop constraint if exists news_tags_check;
alter table public.news add constraint news_tags_check check (cardinality(tags) <= 20 and cardinality(tag_athletes) <= 50 and cardinality(tag_schools) <= 30);
create index if not exists news_tags_gin on public.news using gin (tags);
create index if not exists news_tag_athletes_gin on public.news using gin (tag_athletes);

create or replace view public.news_cards with (security_invoker = true) as
 SELECT n.id,
    n.title,
    n.category AS cat,
    n.published_on AS date,
    n.summary,
    n.body,
    n.photo_path AS "photoId",
    n.photo_alt AS "photoAlt",
    n.featured,
    n.source_url AS "sourceUrl",
    s.slug AS school_slug,
    n.created_at AS "createdAt",
    n.tags,
    n.tag_athletes AS "tagAthletes",
    n.tag_schools AS "tagSchools"
   FROM news n
     LEFT JOIN schools s ON s.id = n.school_id;

-- clean a list of short text tags: trimmed, 1-60 chars, no duplicates (case-insensitive), at most n
create or replace function private.clean_tags(p jsonb, n int) returns text[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(t order by o), '{}') from (
    select distinct on (lower(t)) t, o from (
      select left(btrim(regexp_replace(x, '[<>"]', '', 'g')), 60) t, o
      from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) with ordinality a(x, o)) q
    where length(t) >= 1 order by lower(t), o) d
  where o <= 1000 limit n $$;
create or replace function private.clean_uuids(p jsonb, n int) returns uuid[]
language sql immutable set search_path = '' as $$
  select coalesce(array_agg(distinct x::uuid), '{}') from (
    select x from jsonb_array_elements_text(case when jsonb_typeof(p) = 'array' then p else '[]'::jsonb end) x
    where x ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' limit n) q $$;

create or replace function private.save_news(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare v uuid := p_id;
begin
  perform require_admin();
  if v is null then
    insert into news (title, category, published_on, summary, body, photo_path, photo_alt, featured, school_id, source_url, created_by, tags, tag_athletes, tag_schools)
    values (trim(p->>'title'), coalesce(nullif(p->>'cat',''),'League news'), coalesce(nullif(p->>'date','')::date, current_date),
            nullif(p->>'summary',''), nullif(p->>'body',''), nullif(p->>'photoId',''), nullif(p->>'photoAlt',''),
            coalesce((p->>'featured')::boolean, true), resolve_school(p), nullif(p->>'sourceUrl',''), auth.uid(),
            private.clean_tags(p->'tags', 20), private.clean_uuids(p->'tagAthletes', 50), private.clean_tags(p->'tagSchools', 30))
    returning id into v;
  else
    update news set title = trim(p->>'title'), category = coalesce(nullif(p->>'cat',''),'League news'),
      published_on = coalesce(nullif(p->>'date','')::date, published_on), summary = nullif(p->>'summary',''), body = nullif(p->>'body',''),
      photo_path = nullif(p->>'photoId',''), photo_alt = nullif(p->>'photoAlt',''), featured = coalesce((p->>'featured')::boolean, featured),
      tags = case when p ? 'tags' then private.clean_tags(p->'tags', 20) else tags end,
      tag_athletes = case when p ? 'tagAthletes' then private.clean_uuids(p->'tagAthletes', 50) else tag_athletes end,
      tag_schools = case when p ? 'tagSchools' then private.clean_tags(p->'tagSchools', 30) else tag_schools end
    where id = v;
    if not found then raise exception 'story % not found', v; end if;
  end if;
  return v;
end $$;
