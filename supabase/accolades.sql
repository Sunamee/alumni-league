-- =====================================================================
-- Gender, more honor types (Player of the Year, All-Conference, All-Region, All-City,
-- All-American, State Champion, Hall of Fame), first/second/third-team levels,
-- and the sheet's accolades, draft and international notes.
-- Run after schema.sql. Safe to re-run.
-- =====================================================================
alter table public.athletes add column if not exists gender text;
alter table public.athletes add column if not exists hs_accolades text;
alter table public.athletes add column if not exists draft text;
alter table public.athletes add column if not exists international text;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'athletes_gender_check') then
    alter table public.athletes add constraint athletes_gender_check check (gender in ('Male','Female'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'athletes_extras_len') then
    alter table public.athletes add constraint athletes_extras_len check (length(hs_accolades) <= 1500 and length(draft) <= 300 and length(international) <= 800);
  end if;
end $$;
create index if not exists athletes_gender on public.athletes (gender);

alter table public.awards add column if not exists team text;
alter table public.awards drop constraint if exists awards_type_check;
alter table public.awards add constraint awards_type_check check (type in ('Player of the Year','All-American','All-State','All-Conference','All-Region',
  'All-League','All-City','Honorable Mention','State Champion','Hall of Fame'));
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'awards_team_check') then
    alter table public.awards add constraint awards_team_check check (team in ('First Team','Second Team','Third Team'));
  end if;
end $$;
alter table public.awards drop constraint if exists awards_athlete_id_type_year_key;
create unique index if not exists awards_one_each on public.awards (athlete_id, type, coalesce(year, 0), coalesce(team, ''));

-- the athlete view the site reads: new columns go on the end
create or replace view public.athlete_cards with (security_invoker = true) as
select a.id,
       a.name,
       coalesce(s.name, a.school_name) as school,
       s.slug                          as school_slug,
       coalesce(a.city, s.city)        as city,
       sp.name                         as sport,
       a.position,
       a.grad_year                     as "gradYear",
       a.path,
       a.college,
       a.college_level                 as "collegeLevel",
       a.pro_team                      as "proTeam",
       a.updated_at                    as "updatedAt",
       coalesce((select jsonb_agg(jsonb_build_object('type', w.type, 'year', w.year, 'team', w.team, 'note', w.note) order by w.year desc nulls last)
                 from public.awards w where w.athlete_id = a.id), '[]'::jsonb) as awards,
       a.bio,
       (select ph.image_path from public.athlete_photos ph
         where ph.athlete_id = a.id and ph.status = 'published' and ph.media_type = 'photo' order by ph.sort, ph.created_at limit 1) as "photoPath",
       a.height_in                     as "heightIn",
       a.weight_lb                     as "weightLb",
       a.socials,
       a.sources,
       a.verification,
       a.record_notes                  as "recordNotes",
       a.gender,
       a.hs_accolades                  as "hsAccolades",
       a.draft,
       a.international
from public.athletes a
left join public.schools s on s.id = a.school_id
left join public.sports sp on sp.slug = a.sport_slug;

-- saving an athlete from the site: gender and first/second/third-team honors too
create or replace function private.save_athlete(p_id uuid, p jsonb) returns uuid
language plpgsql security definer set search_path = private, public as $$
declare v uuid := p_id; sch uuid; w jsonb; gen text := nullif(p->>'gender','');
begin
  perform require_admin();
  sch := resolve_school(p);
  if gen is not null and gen not in ('Male','Female') then gen := null; end if;
  if v is null then
    insert into athletes (name, school_id, school_name, city, sport_slug, position, grad_year, path, college, college_level, pro_team, bio,
                          height_in, weight_lb, socials, gender, created_by)
    values (trim(p->>'name'), sch, nullif(trim(p->>'school'),''), nullif(p->>'city',''), sport_slug_for(p->>'sport'),
            nullif(p->>'position',''), nullif(p->>'gradYear','')::int, nullif(p->>'path',''), nullif(p->>'college',''),
            nullif(p->>'collegeLevel',''), nullif(p->>'proTeam',''), nullif(left(trim(p->>'bio'), 4000),''),
            nullif(p->>'heightIn','')::int, nullif(p->>'weightLb','')::int, clean_socials(coalesce(p->'socials','{}'::jsonb)), gen, auth.uid())
    returning id into v;
  else
    update athletes set name = coalesce(nullif(trim(p->>'name'),''), name), school_id = coalesce(sch, school_id),
      school_name = coalesce(nullif(trim(p->>'school'),''), school_name), city = nullif(p->>'city',''),
      sport_slug = coalesce(sport_slug_for(p->>'sport'), sport_slug), position = nullif(p->>'position',''),
      grad_year = nullif(p->>'gradYear','')::int, path = nullif(p->>'path',''), college = nullif(p->>'college',''),
      college_level = nullif(p->>'collegeLevel',''), pro_team = coalesce(nullif(p->>'proTeam',''), pro_team),
      bio = case when p ? 'bio' then nullif(left(trim(p->>'bio'), 4000), '') else bio end,
      height_in = case when p ? 'heightIn' then nullif(p->>'heightIn','')::int else height_in end,
      weight_lb = case when p ? 'weightLb' then nullif(p->>'weightLb','')::int else weight_lb end,
      socials = case when p ? 'socials' then clean_socials(p->'socials') else socials end,
      gender = case when p ? 'gender' then gen else gender end
    where id = v;
    if not found then raise exception 'athlete % not found', v; end if;
  end if;
  if p ? 'awards' then
    delete from awards where athlete_id = v;
    for w in select * from jsonb_array_elements(coalesce(p->'awards','[]'::jsonb)) loop
      insert into awards (athlete_id, type, year, team, note, source_url)
      values (v, w->>'type', nullif(w->>'year','')::int, nullif(w->>'team',''), nullif(left(w->>'note', 200),''), nullif(w->>'source_url',''))
      on conflict do nothing;
    end loop;
  end if;
  return v;
end $$;

-- Update athletes already on record from the original research sheet (admin.html > Import).
-- Matches on name + sport + high school. Replaces only honors that came from imports
-- (no source link), and fills gender, accolades, draft and international notes.
create or replace function private.update_athlete_extras(p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = private, public as $$
declare r jsonb; aid uuid; matched int := 0; missed int := 0; honors int := 0; w jsonb; gen text; misses jsonb := '[]'::jsonb;
begin
  perform require_admin();
  if jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then raise exception 'Send up to 500 rows at a time.'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    select a.id into aid from athletes a left join schools s on s.id = a.school_id
     where lower(a.name) = lower(trim(r->>'name')) and a.sport_slug = sport_slug_for(r->>'sport')
       and (lower(coalesce(s.name, a.school_name, '')) = lower(trim(coalesce(r->>'school',''))) or s.id = resolve_school(r))
     order by a.import_batch nulls last limit 1;
    if aid is null then
      missed := missed + 1;
      if jsonb_array_length(misses) < 25 then misses := misses || jsonb_build_array(r->>'name'); end if;
      continue;
    end if;
    matched := matched + 1;
    gen := nullif(r->>'gender','');
    update athletes set
      gender        = coalesce(case when gen in ('Male','Female') then gen end, gender),
      hs_accolades  = coalesce(nullif(left(trim(r->>'hsAccolades'), 1500), ''), hs_accolades),
      draft         = coalesce(nullif(left(trim(r->>'draft'), 300), ''), draft),
      international = coalesce(nullif(left(trim(r->>'international'), 800), ''), international)
    where id = aid;
    if jsonb_array_length(coalesce(r->'awards', '[]'::jsonb)) > 0 then
      delete from awards where athlete_id = aid and source_url is null;
      for w in select * from jsonb_array_elements(r->'awards') loop
        begin
          insert into awards (athlete_id, type, year, team, note)
          values (aid, w->>'type', nullif(w->>'year','')::int, nullif(w->>'team',''), nullif(left(w->>'note', 200), ''))
          on conflict do nothing;
          honors := honors + 1;
        exception when check_violation then null;
        end;
      end loop;
    end if;
  end loop;
  -- sports only one gender plays in Arizona high schools
  update athletes set gender = 'Female' where gender is null and sport_slug in ('softball','beach-volleyball');
  update athletes set gender = 'Male'   where gender is null and sport_slug in ('football','baseball');
  return jsonb_build_object('matched', matched, 'missed', missed, 'honors', honors, 'missedNames', misses);
end $$;
revoke all on function private.update_athlete_extras(jsonb) from public, anon;
grant execute on function private.update_athlete_extras(jsonb) to authenticated, service_role;
create or replace function public.update_athlete_extras(p_rows jsonb) returns jsonb
language sql security invoker set search_path = '' as $$ select private.update_athlete_extras(p_rows) $$;
revoke all on function public.update_athlete_extras(jsonb) from public, anon;
grant execute on function public.update_athlete_extras(jsonb) to authenticated;

-- sports only one gender plays in Arizona high schools
update public.athletes set gender = 'Female' where gender is null and sport_slug in ('softball','beach-volleyball');
update public.athletes set gender = 'Male'   where gender is null and sport_slug in ('football','baseball');
