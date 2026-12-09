-- Profile pictures that can only point at our own storage, account deletion, and the Explore search.

-- ========== 1. Profile pictures ==========
-- Before: profiles.avatar_url held a full link, which a user could point at any website.
-- Now: the picture always lives at avatars/<user id>/avatar.webp and the app builds the link itself.
-- avatar_updated_at says whether a picture exists (and changes when it does, so browsers re-fetch it).
alter table public.profiles add column avatar_updated_at timestamptz;
update public.profiles set avatar_updated_at = now() where avatar_url is not null;
alter table public.profiles drop column avatar_url;
grant update (avatar_updated_at) on public.profiles to authenticated;

-- ========== 2. Delete my account ==========
-- Removes the signed-in user. Their profile, trips, stops and share links go with it
-- (each table is linked with "on delete cascade"). The app removes the picture file first.
-- Security definer because ordinary users cannot touch auth.users; it can only ever delete the caller.
create function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Not logged in' using errcode = '42501';
  end if;
  delete from auth.users where id = v_uid;
end $$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- ========== 3. Explore search ==========
-- Matches the trip name, its location, or any of its stops. Optional date range, author and sort.
-- Runs with the caller's permissions and also filters on is_public, so it can only ever return public trips.
create function public.search_public_trips(
  p_query text default '', p_sort text default 'newest',
  p_from date default null, p_to date default null,
  p_username text default null, p_limit integer default 10, p_offset integer default 0
) returns table (
  id uuid, name text, start_date date, end_date date, location_name text,
  user_id uuid, username text, display_name text, avatar_updated_at timestamptz, total_count bigint
)
language sql stable security invoker set search_path = '' as $$
  with q as (
    -- % and _ are wildcards in ILIKE; escape them so they are searched for literally.
    select '%' || replace(replace(replace(trim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern,
           trim(coalesce(p_query, '')) = '' as is_empty
  )
  select t.id, t.name, t.start_date, t.end_date, l.name, t.user_id, p.username, p.display_name, p.avatar_updated_at, count(*) over ()
  from public.trips t
  join public.locations l on l.id = t.location_id
  join public.profiles p on p.id = t.user_id
  cross join q
  where t.is_public
    and (q.is_empty
         or t.name ilike q.pattern
         or l.name ilike q.pattern
         or exists (select 1 from public.stop_points s where s.trip_id = t.id and s.name ilike q.pattern))
    and (p_from is null or t.end_date >= p_from)
    and (p_to is null or t.start_date <= p_to)
    and (p_username is null or lower(p.username) = lower(p_username))
  order by
    case when p_sort = 'soonest' then t.start_date end asc,
    case when p_sort = 'latest' then t.start_date end desc,
    t.created_at desc, t.id
  limit least(greatest(coalesce(p_limit, 10), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

revoke execute on function public.search_public_trips(text, text, date, date, text, integer, integer) from public;
grant execute on function public.search_public_trips(text, text, date, date, text, integer, integer) to anon, authenticated;
