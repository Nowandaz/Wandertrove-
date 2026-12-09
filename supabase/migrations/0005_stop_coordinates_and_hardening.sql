-- Phase 5: coordinates for the stop map, plus three small hardening fixes.

-- ========== 1. Optional coordinates on stops ==========
-- Both empty (stop is not on the map) or both set and inside the valid range.
alter table public.stop_points
  add column lat double precision,
  add column lng double precision,
  add constraint stop_points_coords_valid check (
    (lat is null and lng is null)
    or (lat is not null and lng is not null and lat between -90 and 90 and lng between -180 and 180)
  );

-- ========== 2. Save and edit functions: store coordinates, cap the number of stops ==========
-- Same signatures as before, so the permissions from 0004 still apply.
-- p_stops example: [{"name":"Naivasha","type":"food","lat":-0.717,"lng":36.431},{"name":"Nanyuki","type":"sleep"}]

create or replace function public.create_trip(
  p_name text, p_location text, p_start date, p_end date,
  p_notes text default null, p_is_public boolean default false,
  p_stops jsonb default '[]'
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  v_location_id bigint;
  v_trip_id uuid;
begin
  if jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) > 50 then
    raise exception 'A trip can have at most 50 stops' using errcode = '23514';
  end if;

  insert into public.locations (name) values (trim(p_location))
  on conflict (lower(name)) do nothing;

  select id into v_location_id from public.locations where lower(name) = lower(trim(p_location));

  insert into public.trips (location_id, name, start_date, end_date, notes, is_public)
  values (v_location_id, p_name, p_start, p_end, p_notes, p_is_public)
  returning id into v_trip_id;

  insert into public.stop_points (trip_id, position, name, type, lat, lng)
  select v_trip_id, (s.ord - 1)::int, s.elem ->> 'name', s.elem ->> 'type',
         (s.elem ->> 'lat')::double precision, (s.elem ->> 'lng')::double precision
  from jsonb_array_elements(p_stops) with ordinality as s(elem, ord);

  return v_trip_id;
end $$;

create or replace function public.update_trip(
  p_trip_id uuid, p_name text, p_location text, p_start date, p_end date,
  p_notes text default null, p_is_public boolean default false,
  p_stops jsonb default '[]'
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_location_id bigint;
begin
  if jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) > 50 then
    raise exception 'A trip can have at most 50 stops' using errcode = '23514';
  end if;

  insert into public.locations (name) values (trim(p_location))
  on conflict (lower(name)) do nothing;

  select id into v_location_id from public.locations where lower(name) = lower(trim(p_location));

  update public.trips
     set location_id = v_location_id, name = p_name, start_date = p_start, end_date = p_end,
         notes = p_notes, is_public = p_is_public
   where id = p_trip_id;

  if not found then
    raise exception 'Trip not found or not yours' using errcode = '42501';
  end if;

  delete from public.stop_points where trip_id = p_trip_id;

  insert into public.stop_points (trip_id, position, name, type, lat, lng)
  select p_trip_id, (s.ord - 1)::int, s.elem ->> 'name', s.elem ->> 'type',
         (s.elem ->> 'lat')::double precision, (s.elem ->> 'lng')::double precision
  from jsonb_array_elements(p_stops) with ordinality as s(elem, ord);
end $$;

-- ========== 3. Usernames are unique regardless of case ==========
-- Without this, "Amy" and "amy" could both exist and pass for each other.
-- (If this fails on an existing database, two accounts already differ only by case: rename one first.)
create unique index profiles_username_lower_key on public.profiles (lower(username));

-- ========== 4. Avatar links: also allow http on this machine ==========
-- A local Supabase (`supabase start`) serves files from http://127.0.0.1, which the https-only
-- rule from 0003 rejected, so picture uploads failed in local development and in CI.
alter table public.profiles drop constraint profiles_avatar_url_https;
alter table public.profiles
  add constraint profiles_avatar_url_https check (
    avatar_url is null
    or avatar_url ~ '^https://'
    or avatar_url ~ '^http://(127\.0\.0\.1|localhost)(:[0-9]+)?/'
  );
