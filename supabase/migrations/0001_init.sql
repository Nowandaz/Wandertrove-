-- WanderTrove: initial schema, security rules and helper functions (Postgres / Supabase)

-- ========== Tables ==========

-- Public profile info only. Email stays private in auth.users.
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  username     text not null unique check (username ~ '^[A-Za-z0-9_]{3,30}$'),
  display_name text not null check (char_length(display_name) between 1 and 100),
  avatar_url   text,
  created_at   timestamptz not null default now()
);

create table public.locations (
  id         bigint generated always as identity primary key,
  name       text not null check (char_length(name) between 1 and 255),
  created_at timestamptz not null default now()
);
create unique index locations_name_lower_key on public.locations (lower(name));

create table public.trips (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  location_id bigint not null references public.locations (id),
  name        text not null check (char_length(name) between 1 and 255),
  start_date  date not null,
  end_date    date not null,
  notes       text check (char_length(notes) <= 5000),
  is_public   boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (end_date >= start_date)
);
create index trips_user_id_idx on public.trips (user_id);
create index trips_public_idx  on public.trips (created_at desc) where is_public;

create table public.stop_points (
  id       bigint generated always as identity primary key,
  trip_id  uuid not null references public.trips (id) on delete cascade,
  position integer not null check (position >= 0),
  name     text not null check (char_length(name) between 1 and 255),
  type     text not null check (type in ('fuel', 'food', 'sleep', 'sight', 'other'))
);
create index stop_points_trip_id_idx on public.stop_points (trip_id, position);

-- ========== Triggers ==========

create function public.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create trigger trips_set_updated_at before update on public.trips
for each row execute function public.set_updated_at();

-- Create a profile automatically when someone signs up.
-- Pass username and display_name in the sign-up call's options.data.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    new.raw_user_meta_data ->> 'username',
    coalesce(new.raw_user_meta_data ->> 'display_name', new.raw_user_meta_data ->> 'username')
  );
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- ========== Row Level Security ==========

alter table public.profiles    enable row level security;
alter table public.locations   enable row level security;
alter table public.trips       enable row level security;
alter table public.stop_points enable row level security;

-- profiles: readable by everyone (needed to show trip authors); users edit only their own
create policy "profiles are public"   on public.profiles for select using (true);
create policy "edit own profile"      on public.profiles for update to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- locations: shared lookup list; signed-in users may add, nobody edits or deletes
create policy "locations are public"  on public.locations for select using (true);
create policy "add locations"         on public.locations for insert to authenticated with check (true);

-- trips: owner sees everything of theirs; everyone sees public trips
create policy "read own or public trips" on public.trips for select
  using (is_public or (select auth.uid()) = user_id);
create policy "create own trips"      on public.trips for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "update own trips"      on public.trips for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "delete own trips"      on public.trips for delete to authenticated
  using ((select auth.uid()) = user_id);

-- stop_points: visibility follows the parent trip (the subquery is itself filtered by trips' policies)
create policy "read stops of visible trips" on public.stop_points for select
  using (exists (select 1 from public.trips t where t.id = trip_id));
create policy "write stops of own trips" on public.stop_points for all to authenticated
  using (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())))
  with check (exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

-- ========== Save a trip and its stops in one transaction ==========
-- Runs with the caller's permissions (security invoker), so the policies above still apply.
-- p_stops example: [{"name":"Naivasha","type":"food"},{"name":"Nanyuki","type":"sleep"}]

create function public.create_trip(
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

  insert into public.stop_points (trip_id, position, name, type)
  select v_trip_id, (s.ord - 1)::int, s.elem ->> 'name', s.elem ->> 'type'
  from jsonb_array_elements(p_stops) with ordinality as s(elem, ord);

  return v_trip_id;
end $$;
