-- Checks stop coordinates, the stop limit and case-insensitive usernames. Run after 0001-0005.
-- Everything is rolled back at the end.
begin;

create function pg_temp.expect(label text, ok boolean) returns void language plpgsql as $$
begin raise notice '% : %', case when ok then 'PASS' else 'FAIL' end, label; end $$;
create function pg_temp.act_as(uid uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('sub', uid)::text, true);
  execute 'set local role authenticated';
end $$;

reset role;
insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', '{"username":"amy","display_name":"Amy"}'),
  ('00000000-0000-0000-0000-00000000000b', '{"username":"bob","display_name":"Bob"}');

-- usernames that differ only by case are refused
savepoint u0;
do $$ begin
  insert into auth.users (id, raw_user_meta_data) values
    ('00000000-0000-0000-0000-00000000000c', '{"username":"AMY","display_name":"Fake Amy"}');
  raise notice 'FAIL : username differing only by case accepted';
exception when unique_violation then raise notice 'PASS : username differing only by case rejected'; end $$;
rollback to u0;

-- coordinates are saved when given and left empty when not
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
select public.create_trip('Mapped', 'Nanyuki', '2027-01-10', '2027-01-12', null, true,
  '[{"name":"Naivasha","type":"food","lat":-0.717,"lng":36.431},{"name":"Somewhere","type":"other"}]') as trip_id \gset
select set_config('t.trip', :'trip_id', true);
select pg_temp.expect('coordinates saved', (select lat = -0.717 and lng = 36.431 from public.stop_points where name = 'Naivasha'));
select pg_temp.expect('stop without coordinates stays off the map', (select lat is null and lng is null from public.stop_points where name = 'Somewhere'));

-- editing replaces coordinates too
select public.update_trip(:'trip_id', 'Mapped', 'Nanyuki', '2027-01-10', '2027-01-12', null, true,
  '[{"name":"Nanyuki","type":"sleep","lat":0.0167,"lng":37.0667}]');
select pg_temp.expect('edit replaces coordinates', (select count(*) = 1 and min(lat) = 0.0167 and min(lng) = 37.0667 from public.stop_points));

-- bad coordinates are rejected and leave nothing behind
savepoint s1;
do $$ begin
  perform public.create_trip('Off the planet', 'Nanyuki', '2027-01-10', '2027-01-12', null, false, '[{"name":"x","type":"food","lat":95,"lng":10}]');
  raise notice 'FAIL : latitude 95 accepted';
exception when check_violation then raise notice 'PASS : out-of-range latitude rejected'; end $$;
rollback to s1;
do $$ begin
  perform public.create_trip('Half a pin', 'Nanyuki', '2027-01-10', '2027-01-12', null, false, '[{"name":"x","type":"food","lat":1}]');
  raise notice 'FAIL : latitude without longitude accepted';
exception when check_violation then raise notice 'PASS : latitude without longitude rejected'; end $$;
rollback to s1;
do $$ begin
  perform public.create_trip('Too many', 'Nanyuki', '2027-01-10', '2027-01-12', null, false,
    (select jsonb_agg(jsonb_build_object('name', 'stop ' || n, 'type', 'other')) from generate_series(1, 51) n));
  raise notice 'FAIL : 51 stops accepted';
exception when check_violation then raise notice 'PASS : more than 50 stops rejected'; end $$;
rollback to s1;
select pg_temp.expect('failed saves left nothing behind', (select count(*) from public.trips) = 1);

-- other people see the coordinates of a public trip but cannot move its pins
reset role; select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect('coordinates of a public trip are readable', (select count(*) from public.stop_points where lat is not null) = 1);
with u as (update public.stop_points set lat = 1, lng = 1 returning 1)
select pg_temp.expect('others cannot move the pins', (select count(*) from u) = 0);

-- local avatar links are accepted, other plain-http links are not
reset role;
update public.profiles set avatar_url = 'http://127.0.0.1:54321/storage/v1/object/public/avatars/x/avatar.webp' where username = 'amy';
select pg_temp.expect('local http avatar link accepted', (select avatar_url is not null from public.profiles where username = 'amy'));
savepoint a0;
do $$ begin
  update public.profiles set avatar_url = 'http://example.com/a.webp' where username = 'amy';
  raise notice 'FAIL : remote http avatar link accepted';
exception when check_violation then raise notice 'PASS : remote http avatar link rejected'; end $$;
rollback to a0;

rollback;
