-- Database functions / RPC (Shared Contract, Section 7.3)
-- All use set search_path = '' and schema-qualified PostGIS calls.
-- PostGIS takes LONGITUDE first: st_makepoint(lng, lat).

-- Spots inside a lon/lat rectangle. Nearest first when a user location is given,
-- otherwise newest first. The data layer splits views that cross the date line.
create or replace function public.pois_in_view(
  min_lat float8, min_lng float8, max_lat float8, max_lng float8,
  search text default null,
  cat public.poi_category default null,
  user_lat float8 default null,
  user_lng float8 default null,
  max_results int default 200
)
returns table (
  id uuid, name text, category public.poi_category, lat float8, lng float8,
  cover_path text, photo_count int, distance_m float8
)
language sql
stable
set search_path = ''
as $$
  with params as (
    select
      case when user_lat is null or user_lng is null then null
           else extensions.st_setsrid(extensions.st_makepoint(user_lng, user_lat), 4326)::extensions.geography
      end as me,
      extensions.st_makeenvelope(
        greatest(-180, least(180, min_lng)), greatest(-90, least(90, min_lat)),
        greatest(-180, least(180, max_lng)), greatest(-90, least(90, max_lat)),
        4326) as box
  )
  select
    p.id,
    p.name,
    p.category,
    extensions.st_y(p.location::extensions.geometry) as lat,
    extensions.st_x(p.location::extensions.geometry) as lng,
    (select ph.storage_path
       from public.posts po
       join public.post_photos ph on ph.post_id = po.id
      where po.poi_id = p.id
      order by po.created_at desc, ph.position
      limit 1) as cover_path,
    (select count(*)::int
       from public.posts po
       join public.post_photos ph on ph.post_id = po.id
      where po.poi_id = p.id) as photo_count,
    case when params.me is null then null
         else extensions.st_distance(p.location, params.me) end as distance_m
  from public.pois p, params
  where (p.location::extensions.geometry) operator(extensions.&&) params.box
    and (search is null or search = '' or p.name ilike '%' || search || '%')
    and (cat is null or p.category = cat)
  order by
    case when params.me is null then null
         else extensions.st_distance(p.location, params.me) end asc nulls last,
    p.created_at desc
  limit greatest(0, least(coalesce(max_results, 200), 200));
$$;

-- Spots within radius_m metres of a point, nearest first (duplicate check, 50 m default).
create or replace function public.pois_nearby(
  lat float8, lng float8, radius_m int default 50
)
returns table (
  id uuid, name text, category public.poi_category, lat float8, lng float8, distance_m float8
)
language sql
stable
set search_path = ''
as $$
  with me as (
    select extensions.st_setsrid(extensions.st_makepoint(pois_nearby.lng, pois_nearby.lat), 4326)::extensions.geography as g
  )
  select
    p.id,
    p.name,
    p.category,
    extensions.st_y(p.location::extensions.geometry),
    extensions.st_x(p.location::extensions.geometry),
    extensions.st_distance(p.location, me.g)
  from public.pois p, me
  where extensions.st_dwithin(p.location, me.g, greatest(0, least(coalesce(radius_m, 50), 50000)))
  order by extensions.st_distance(p.location, me.g)
  limit 50;
$$;

-- Create a spot owned by the caller. Runs as the caller, so RLS applies.
create or replace function public.create_poi(
  name text, description text, category public.poi_category, lat float8, lng float8
)
returns uuid
language plpgsql
volatile
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if lat is null or lng is null or lat < -90 or lat > 90 or lng < -180 or lng > 180 then
    raise exception 'Invalid coordinates' using errcode = '23514';
  end if;

  insert into public.pois (name, description, category, location, created_by)
  values (
    trim(create_poi.name),
    nullif(trim(create_poi.description), ''),
    create_poi.category,
    extensions.st_setsrid(extensions.st_makepoint(create_poi.lng, create_poi.lat), 4326)::extensions.geography,
    auth.uid()
  )
  returning id into v_id;

  return v_id;
end;
$$;

-- True when no profile uses this username (case-insensitive).
create or replace function public.is_username_available(name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.profiles pr where pr.username = lower(trim(is_username_available.name))
  );
$$;

-- Internal helpers (not part of the contract's RPC list): PostgREST "computed
-- fields" so the data layer can read a spot's coordinates with a normal select,
-- e.g. .from('pois').select('id, lat:poi_lat, lng:poi_lng').
create or replace function public.poi_lat(p public.pois)
returns float8
language sql
immutable
set search_path = ''
as $$ select extensions.st_y(p.location::extensions.geometry) $$;

create or replace function public.poi_lng(p public.pois)
returns float8
language sql
immutable
set search_path = ''
as $$ select extensions.st_x(p.location::extensions.geometry) $$;

grant execute on function public.pois_in_view(float8, float8, float8, float8, text, public.poi_category, float8, float8, int) to anon, authenticated;
grant execute on function public.pois_nearby(float8, float8, int) to anon, authenticated;
grant execute on function public.create_poi(text, text, public.poi_category, float8, float8) to authenticated;
revoke execute on function public.create_poi(text, text, public.poi_category, float8, float8) from anon, public;
grant execute on function public.is_username_available(text) to anon, authenticated;
grant execute on function public.poi_lat(public.pois) to anon, authenticated;
grant execute on function public.poi_lng(public.pois) to anon, authenticated;

-- Trigger helpers should not be callable through the API.
revoke execute on function public.handle_new_user() from anon, authenticated, public;
revoke execute on function public.set_updated_at() from anon, authenticated, public;
