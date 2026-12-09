-- Explicit, minimal table and function permissions for the API roles.
-- Row Level Security still decides which rows each person can touch; these grants only decide
-- which operations are possible at all. Being explicit means the app keeps working even if
-- Supabase stops granting access to new tables automatically.

grant usage on schema public to anon, authenticated;

-- Visitors who are not logged in: read-only (RLS limits this to public trips).
grant select on public.profiles, public.locations, public.trips, public.stop_points to anon;

-- Logged-in users
grant select on public.profiles, public.locations, public.trips, public.stop_points to authenticated;
grant update (username, display_name, avatar_url) on public.profiles to authenticated;
grant insert on public.locations to authenticated;
grant insert, update, delete on public.trips, public.stop_points to authenticated;
grant usage on all sequences in schema public to authenticated;

-- Functions: only logged-in users may save or edit trips; nobody calls the sign-up trigger directly.
revoke execute on function public.create_trip(text, text, date, date, text, boolean, jsonb) from public, anon;
revoke execute on function public.update_trip(uuid, text, text, date, date, text, boolean, jsonb) from public, anon;
grant execute on function public.create_trip(text, text, date, date, text, boolean, jsonb) to authenticated;
grant execute on function public.update_trip(uuid, text, text, date, date, text, boolean, jsonb) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
