-- Snapmap schema (Shared Contract, Section 7.1)
-- Tables, enum, indexes, updated_at triggers and the profile-on-signup trigger.

create extension if not exists postgis with schema extensions;

create type public.poi_category as enum
  ('nature','viewpoint','cityscape','architecture','beach_water','street_art','food_cafe','night','other');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id           uuid primary key references auth.users(id) on delete cascade,
  username     text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 50),
  bio          text check (char_length(bio) <= 280),
  avatar_path  text,
  created_at   timestamptz not null default now()
);

create table public.pois (
  id          uuid primary key default gen_random_uuid(),
  name        text not null check (char_length(name) between 2 and 80),
  description text check (char_length(description) <= 1000),
  category    public.poi_category not null,
  location    extensions.geography(Point, 4326) not null,
  created_by  uuid not null references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index pois_location_gix on public.pois using gist (location);
-- Extra (internal) index: pois_in_view filters on a lon/lat rectangle, which is
-- exact in geometry space. This index keeps that filter fast.
create index pois_location_geom_gix on public.pois using gist ((location::extensions.geometry));
create index pois_created_by_idx on public.pois (created_by);

create table public.posts (
  id         uuid primary key default gen_random_uuid(),
  poi_id     uuid not null references public.pois(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  caption    text check (char_length(caption) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index posts_poi_idx  on public.posts (poi_id, created_at desc);
create index posts_user_idx on public.posts (user_id, created_at desc);

create table public.post_photos (
  id           uuid primary key default gen_random_uuid(),
  post_id      uuid not null references public.posts(id) on delete cascade,
  storage_path text not null unique,
  width        int  not null check (width > 0),
  height       int  not null check (height > 0),
  position     smallint not null check (position between 0 and 9),
  unique (post_id, position)
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger pois_set_updated_at
  before update on public.pois
  for each row execute function public.set_updated_at();

create trigger posts_set_updated_at
  before update on public.posts
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Profile on sign-up: reads username / display_name from the sign-up metadata.
-- signUp() checks is_username_available first, so a unique violation here is rare;
-- the data layer maps it to USERNAME_TAKEN.
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := lower(coalesce(new.raw_user_meta_data->>'username', ''));
  v_display  text := coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), '');
begin
  -- Users created outside the app (for example in the dashboard) get a safe fallback.
  if v_username !~ '^[a-z0-9_]{3,20}$' then
    v_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 12);
  end if;
  if v_display = '' then
    v_display := v_username;
  end if;

  insert into public.profiles (id, username, display_name)
  values (new.id, v_username, left(v_display, 50));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
