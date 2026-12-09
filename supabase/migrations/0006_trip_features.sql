-- Richer stops, safe editing, copying and link sharing.

-- ========== 1. Stops: optional date, note and link ==========
alter table public.stop_points
  add column stop_date date,
  add column notes text check (char_length(notes) <= 1000),
  add column url text check (char_length(url) <= 2000 and url ~ '^https?://[^[:space:]]+$');

-- One place that writes a trip's stops, used by create_trip and update_trip.
-- Runs with the caller's permissions, so only the trip's owner can change anything.
-- p_stops example:
--   [{"name":"Naivasha","type":"food","lat":-0.717,"lng":36.431,
--     "stop_date":"2027-01-10","notes":"Lunch by the lake","url":"https://example.com"}]
create function public.replace_trip_stops(p_trip_id uuid, p_stops jsonb) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if jsonb_typeof(p_stops) <> 'array' or jsonb_array_length(p_stops) > 50 then
    raise exception 'A trip can have at most 50 stops' using errcode = '23514';
  end if;

  delete from public.stop_points where trip_id = p_trip_id;

  insert into public.stop_points (trip_id, position, name, type, lat, lng, stop_date, notes, url)
  select p_trip_id, (s.ord - 1)::int, s.elem ->> 'name', s.elem ->> 'type',
         (s.elem ->> 'lat')::double precision, (s.elem ->> 'lng')::double precision,
         nullif(s.elem ->> 'stop_date', '')::date, nullif(s.elem ->> 'notes', ''), nullif(s.elem ->> 'url', '')
  from jsonb_array_elements(p_stops) with ordinality as s(elem, ord);
end $$;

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
  insert into public.locations (name) values (trim(p_location))
  on conflict (lower(name)) do nothing;

  select id into v_location_id from public.locations where lower(name) = lower(trim(p_location));

  insert into public.trips (location_id, name, start_date, end_date, notes, is_public)
  values (v_location_id, p_name, p_start, p_end, p_notes, p_is_public)
  returning id into v_trip_id;

  perform public.replace_trip_stops(v_trip_id, p_stops);
  return v_trip_id;
end $$;

-- ========== 2. Editing: refuse to overwrite changes made somewhere else ==========
-- The app sends the updated_at it loaded. If the trip has changed since (another tab, another
-- device), the save is refused with code WT409 instead of silently wiping those changes.
drop function public.update_trip(uuid, text, text, date, date, text, boolean, jsonb);

create function public.update_trip(
  p_trip_id uuid, p_name text, p_location text, p_start date, p_end date,
  p_notes text default null, p_is_public boolean default false,
  p_stops jsonb default '[]', p_expected_updated_at timestamptz default null
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_location_id bigint;
  v_current timestamptz;
begin
  -- Lock the row so two saves at the same moment are handled one after the other.
  select updated_at into v_current from public.trips
   where id = p_trip_id and user_id = (select auth.uid()) for update;

  if not found then
    raise exception 'Trip not found or not yours' using errcode = '42501';
  end if;
  if p_expected_updated_at is not null and v_current <> p_expected_updated_at then
    raise exception 'This trip was changed somewhere else since you opened it' using errcode = 'WT409';
  end if;

  insert into public.locations (name) values (trim(p_location))
  on conflict (lower(name)) do nothing;

  select id into v_location_id from public.locations where lower(name) = lower(trim(p_location));

  update public.trips
     set location_id = v_location_id, name = p_name, start_date = p_start, end_date = p_end,
         notes = p_notes, is_public = p_is_public
   where id = p_trip_id;

  perform public.replace_trip_stops(p_trip_id, p_stops);
end $$;

-- updated_at must move on every edit, even two in the same transaction.
create or replace function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = clock_timestamp();
  return new;
end $$;

-- ========== 3. Share by link ==========
-- A trip with a row here can be opened by anyone who has the link, without being listed on Explore.
-- The token is only readable by the trip's owner; visitors go through get_shared_trip below.
create table public.trip_shares (
  trip_id    uuid primary key references public.trips (id) on delete cascade,
  token      uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table public.trip_shares enable row level security;

create policy "owner manages share link" on public.trip_shares for all to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

-- Start from nothing, so the token column can never be written directly even if tables get broad default permissions.
revoke all on public.trip_shares from anon, authenticated;
grant select, delete on public.trip_shares to authenticated;
grant insert (trip_id) on public.trip_shares to authenticated;   -- the token is always generated by the database

-- Runs with elevated permissions (security definer) because the visitor has no right to read the
-- trip directly. It returns exactly one trip, and only for a matching token.
create function public.get_shared_trip(p_token uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'id', t.id, 'user_id', t.user_id, 'name', t.name, 'start_date', t.start_date, 'end_date', t.end_date,
    'notes', t.notes, 'is_public', t.is_public, 'updated_at', t.updated_at,
    'locations', jsonb_build_object('name', l.name),
    'profiles', jsonb_build_object('username', p.username, 'display_name', p.display_name),
    'stop_points', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id, 'position', s.position, 'name', s.name, 'type', s.type, 'lat', s.lat, 'lng', s.lng,
        'stop_date', s.stop_date, 'notes', s.notes, 'url', s.url) order by s.position)
      from public.stop_points s where s.trip_id = t.id), '[]'::jsonb))
  from public.trip_shares sh
  join public.trips t on t.id = sh.trip_id
  join public.locations l on l.id = t.location_id
  join public.profiles p on p.id = t.user_id
  where sh.token = p_token
$$;

-- ========== 4. Copy a trip into your own list ==========
-- Works for your own trips, public trips, and trips you hold a share link for.
-- Security definer so that link-shared trips can be read; every check is written out below,
-- and the copy always belongs to the caller and starts private.
create function public.copy_trip(p_trip_id uuid, p_share_token uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_src public.trips%rowtype;
  v_new uuid;
begin
  if v_uid is null then
    raise exception 'Log in to copy a trip' using errcode = '42501';
  end if;

  select t.* into v_src from public.trips t
   where t.id = p_trip_id
     and (t.is_public
          or t.user_id = v_uid
          or exists (select 1 from public.trip_shares sh where sh.trip_id = t.id and sh.token = p_share_token));
  if not found then
    raise exception 'Trip not found' using errcode = '42501';
  end if;

  insert into public.trips (user_id, location_id, name, start_date, end_date, notes, is_public)
  values (v_uid, v_src.location_id, left('Copy of ' || v_src.name, 255), v_src.start_date, v_src.end_date, v_src.notes, false)
  returning id into v_new;

  insert into public.stop_points (trip_id, position, name, type, lat, lng, stop_date, notes, url)
  select v_new, position, name, type, lat, lng, stop_date, notes, url
  from public.stop_points where trip_id = p_trip_id;

  return v_new;
end $$;

-- ========== 5. Who may call what ==========
revoke execute on function public.replace_trip_stops(uuid, jsonb) from public, anon;
revoke execute on function public.update_trip(uuid, text, text, date, date, text, boolean, jsonb, timestamptz) from public, anon;
revoke execute on function public.copy_trip(uuid, uuid) from public, anon;
revoke execute on function public.get_shared_trip(uuid) from public;
grant execute on function public.replace_trip_stops(uuid, jsonb) to authenticated;
grant execute on function public.update_trip(uuid, text, text, date, date, text, boolean, jsonb, timestamptz) to authenticated;
grant execute on function public.copy_trip(uuid, uuid) to authenticated;
grant execute on function public.get_shared_trip(uuid) to anon, authenticated;
