-- Edit a trip and replace its stops in one transaction.
-- Runs with the caller's permissions (security invoker), so Row Level Security still applies:
-- anyone but the owner changes zero rows and gets an error.

create function public.update_trip(
  p_trip_id uuid, p_name text, p_location text, p_start date, p_end date,
  p_notes text default null, p_is_public boolean default false,
  p_stops jsonb default '[]'
) returns void
language plpgsql security invoker set search_path = '' as $$
declare
  v_location_id bigint;
begin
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

  insert into public.stop_points (trip_id, position, name, type)
  select p_trip_id, (s.ord - 1)::int, s.elem ->> 'name', s.elem ->> 'type'
  from jsonb_array_elements(p_stops) with ordinality as s(elem, ord);
end $$;
