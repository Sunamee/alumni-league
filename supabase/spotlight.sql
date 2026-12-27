-- =====================================================================
-- Home page Spotlight: admins star athletes to feature them in the 4x4 grid
-- under the Game Day ad. featured_at is null when not featured; the newest
-- stars show first. Only admins can turn a star on or off.
-- =====================================================================
alter table public.athletes add column if not exists featured_at timestamptz;
create index if not exists athletes_featured_idx on public.athletes (featured_at desc) where featured_at is not null;

create or replace view public.athlete_cards with (security_invoker = true) as
SELECT a.id,
    a.name,
    COALESCE(s.name, a.school_name) AS school,
    s.slug AS school_slug,
    COALESCE(a.city, s.city) AS city,
    sp.name AS sport,
    a."position",
    a.grad_year AS "gradYear",
    a.path,
    a.college,
    a.college_level AS "collegeLevel",
    a.pro_team AS "proTeam",
    a.updated_at AS "updatedAt",
    COALESCE(( SELECT jsonb_agg(jsonb_build_object('type', w.type, 'year', w.year, 'team', w.team, 'note', w.note) ORDER BY w.year DESC NULLS LAST) AS jsonb_agg
           FROM awards w
          WHERE w.athlete_id = a.id), '[]'::jsonb) AS awards,
    a.bio,
    ( SELECT ph.image_path
           FROM athlete_photos ph
          WHERE ph.athlete_id = a.id AND ph.status = 'published'::text AND ph.media_type = 'photo'::text
          ORDER BY ph.sort, ph.created_at
         LIMIT 1) AS "photoPath",
    a.height_in AS "heightIn",
    a.weight_lb AS "weightLb",
    a.socials,
    a.sources,
    a.verification,
    a.record_notes AS "recordNotes",
    a.gender,
    a.hs_accolades AS "hsAccolades",
    a.draft,
    a.international,
    a.featured_at AS "featuredAt"
   FROM athletes a
     LEFT JOIN schools s ON s.id = a.school_id
     LEFT JOIN sports sp ON sp.slug = a.sport_slug;

create or replace function private.set_featured(p_id uuid, p_on boolean) returns timestamptz
language plpgsql security definer set search_path = private, public as $$
declare t timestamptz;
begin
  perform private.require_admin();
  if p_on and (select count(*) from athletes where featured_at is not null and id <> p_id) >= 16 then
    raise exception 'The Spotlight holds 16 athletes. Turn off a star first.' using errcode = '54000';
  end if;
  update athletes set featured_at = case when p_on then coalesce(featured_at, now()) else null end where id = p_id returning featured_at into t;
  if not found then raise exception 'Athlete not found.' using errcode = 'P0002'; end if;
  return t;
end $$;
revoke all on function private.set_featured(uuid, boolean) from public;
grant execute on function private.set_featured(uuid, boolean) to authenticated;
create or replace function public.set_featured(p_id uuid, p_on boolean) returns timestamptz language sql security invoker set search_path = '' as $$ select private.set_featured(p_id, p_on) $$;
revoke all on function public.set_featured(uuid, boolean) from public, anon;
grant execute on function public.set_featured(uuid, boolean) to authenticated;
