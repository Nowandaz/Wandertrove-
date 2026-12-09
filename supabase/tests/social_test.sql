-- Checks likes, comments, connections, messages, trips sent in messages, and the feed.
-- Run after all migrations. Everything is rolled back at the end.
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
  ('00000000-0000-0000-0000-00000000000b', '{"username":"bob","display_name":"Bob"}'),
  ('00000000-0000-0000-0000-00000000000c', '{"username":"cat","display_name":"Cat"}');
select set_config('t.amy', '00000000-0000-0000-0000-00000000000a', true);
select set_config('t.bob', '00000000-0000-0000-0000-00000000000b', true);
select set_config('t.cat', '00000000-0000-0000-0000-00000000000c', true);

-- ---------- posting ----------
select pg_temp.act_as(current_setting('t.amy')::uuid);
select public.create_trip('Coast run', 'Mombasa', '2027-06-01', '2027-06-05', 'Sun and sand', true, '[{"name":"Diani","type":"sleep"}]') as pub \gset
select public.create_trip('Secret hike', 'Aberdares', '2027-07-01', '2027-07-02', null, false, '[{"name":"Hut","type":"sleep"}]') as priv \gset
select set_config('t.pub', :'pub', true);
select set_config('t.priv', :'priv', true);
select pg_temp.expect('a public trip gets a posted time, a private one does not',
  (select posted_at is not null from public.trips where id = :'pub') and (select posted_at is null from public.trips where id = :'priv'));
select posted_at as first_posted from public.trips where id = :'pub' \gset
update public.trips set posted_at = '2099-01-01', name = 'Coast run!' where id = :'pub';
select pg_temp.expect('the posted time cannot be set by hand', (select posted_at = :'first_posted' from public.trips where id = :'pub'));
update public.trips set is_public = false where id = :'pub';
select pg_temp.expect('making a trip private clears the posted time', (select posted_at is null from public.trips where id = :'pub'));
update public.trips set is_public = true where id = :'pub';
select pg_temp.expect('posting again gives a new posted time', (select posted_at > :'first_posted' from public.trips where id = :'pub'));

-- ---------- likes ----------
reset role; select pg_temp.act_as(current_setting('t.bob')::uuid);
insert into public.trip_likes (trip_id) values (:'pub');
select pg_temp.expect('like saved as the caller', (select count(*) from public.trip_likes where user_id = current_setting('t.bob')::uuid) = 1);
do $$ begin
  insert into public.trip_likes (trip_id) values (current_setting('t.pub')::uuid);
  raise notice 'FAIL : liked the same trip twice';
exception when unique_violation then raise notice 'PASS : one like per person per trip'; end $$;
do $$ begin
  insert into public.trip_likes (trip_id, user_id) values (current_setting('t.pub')::uuid, current_setting('t.cat')::uuid);
  raise notice 'FAIL : liked as someone else';
exception when insufficient_privilege then raise notice 'PASS : cannot like as someone else'; end $$;
do $$ begin
  insert into public.trip_likes (trip_id) values (current_setting('t.priv')::uuid);
  raise notice 'FAIL : liked a private trip';
exception when insufficient_privilege then raise notice 'PASS : cannot like a private trip'; end $$;

-- ---------- comments ----------
insert into public.trip_comments (trip_id, body) values (:'pub', 'Looks great');
do $$ begin
  insert into public.trip_comments (trip_id, body) values (current_setting('t.pub')::uuid, '   ');
  raise notice 'FAIL : empty comment accepted';
exception when check_violation then raise notice 'PASS : empty comment refused'; end $$;
do $$ begin
  insert into public.trip_comments (trip_id, body) values (current_setting('t.priv')::uuid, 'hi');
  raise notice 'FAIL : commented on a private trip';
exception when insufficient_privilege then raise notice 'PASS : cannot comment on a private trip'; end $$;

reset role; select pg_temp.act_as(current_setting('t.cat')::uuid);
insert into public.trip_comments (trip_id, body) values (:'pub', 'Me too');
with d as (delete from public.trip_comments where body = 'Looks great' returning 1)
select pg_temp.expect('cannot delete someone else''s comment', (select count(*) from d) = 0);
with d as (delete from public.trip_likes returning 1)
select pg_temp.expect('cannot remove someone else''s like', (select count(*) from d) = 0);

reset role; set local role anon; select set_config('request.jwt.claims', '{}', true);
select pg_temp.expect('visitors can read likes and comments of public trips',
  (select count(*) from public.trip_likes) = 1 and (select count(*) from public.trip_comments) = 2);
do $$ begin
  insert into public.trip_comments (trip_id, body) values (current_setting('t.pub')::uuid, 'anon');
  raise notice 'FAIL : visitor commented';
exception when insufficient_privilege then raise notice 'PASS : visitors cannot comment'; end $$;

-- ---------- feed ----------
select pg_temp.expect('feed row has counts, preview and stops',
  (select like_count = 1 and comment_count = 2 and not liked_by_me and notes_preview = 'Sun and sand' and stop_count = 1 and posted_at is not null
   from public.search_public_trips('Coast')));
reset role; select pg_temp.act_as(current_setting('t.bob')::uuid);
select pg_temp.expect('feed knows what I liked', (select liked_by_me from public.search_public_trips('Coast')));
select public.create_trip('Bob trip', 'Kisumu', '2027-08-01', '2027-08-02', null, true, '[]');
select pg_temp.expect('most liked first', (select string_agg(name, ',') from public.search_public_trips('', 'popular')) = 'Coast run!,Bob trip');
select pg_temp.expect('connections-only feed is empty before connecting', (select count(*) from public.search_public_trips(p_connections => true)) = 0);

reset role; select pg_temp.act_as(current_setting('t.amy')::uuid);
with d as (delete from public.trip_comments where body = 'Me too' returning 1)
select pg_temp.expect('trip owner can remove a comment on their trip', (select count(*) from d) = 1);

-- ---------- connections ----------
reset role; select pg_temp.act_as(current_setting('t.bob')::uuid);
do $$ begin
  insert into public.messages (recipient_id, body) values (current_setting('t.amy')::uuid, 'hello?');
  raise notice 'FAIL : messaged a stranger';
exception when insufficient_privilege then raise notice 'PASS : cannot message someone you are not connected with'; end $$;
do $$ begin
  insert into public.connections (addressee_id, status) values (current_setting('t.amy')::uuid, 'accepted');
  raise notice 'FAIL : created an already-accepted connection';
exception when insufficient_privilege then raise notice 'PASS : a connection always starts as a request'; end $$;
do $$ begin
  insert into public.connections (addressee_id) values (current_setting('t.bob')::uuid);
  raise notice 'FAIL : connected with self';
exception when check_violation then raise notice 'PASS : cannot connect with yourself'; end $$;
insert into public.connections (addressee_id) values (current_setting('t.amy')::uuid);
with u as (update public.connections set status = 'accepted' returning 1)
select pg_temp.expect('the requester cannot accept their own request', (select count(*) from u) = 0);
do $$ begin
  insert into public.messages (recipient_id, body) values (current_setting('t.amy')::uuid, 'hello?');
  raise notice 'FAIL : messaged before the request was accepted';
exception when insufficient_privilege then raise notice 'PASS : cannot message while the request is pending'; end $$;

reset role; select pg_temp.act_as(current_setting('t.cat')::uuid);
select pg_temp.expect('other people cannot see the request', (select count(*) from public.connections) = 0);

reset role; select pg_temp.act_as(current_setting('t.amy')::uuid);
select pg_temp.expect('request listed as incoming', (select incoming and status = 'pending' and username = 'bob' from public.list_connections()));
do $$ begin
  insert into public.connections (addressee_id) values (current_setting('t.bob')::uuid);
  raise notice 'FAIL : second connection between the same two people';
exception when unique_violation then raise notice 'PASS : one connection per pair'; end $$;
update public.connections set status = 'accepted';
select pg_temp.expect('accepted, with a response time', (select status = 'accepted' and responded_at is not null from public.connections));
select pg_temp.expect('connections-only feed shows a connection''s trips', (select string_agg(name, ',') from public.search_public_trips(p_connections => true)) = 'Bob trip');

-- ---------- messages ----------
insert into public.messages (recipient_id, body) values (current_setting('t.bob')::uuid, 'Hi Bob');
do $$ begin
  insert into public.messages (recipient_id, body) values (current_setting('t.bob')::uuid, '  ');
  raise notice 'FAIL : empty message accepted';
exception when insufficient_privilege then raise notice 'PASS : empty message refused'; end $$;
do $$ begin
  insert into public.messages (sender_id, recipient_id, body) values (current_setting('t.bob')::uuid, current_setting('t.amy')::uuid, 'forged');
  raise notice 'FAIL : sent as someone else';
exception when insufficient_privilege then raise notice 'PASS : cannot send as someone else'; end $$;
insert into public.messages (recipient_id, body, trip_id) values (current_setting('t.bob')::uuid, 'Come along?', :'priv');

reset role; select pg_temp.act_as(current_setting('t.cat')::uuid);
select pg_temp.expect('other people cannot read the messages', (select count(*) from public.messages) = 0);
select pg_temp.expect('other people still cannot see the private trip', (select count(*) from public.trips where id = :'priv') = 0);

reset role; select pg_temp.act_as(current_setting('t.bob')::uuid);
select pg_temp.expect('both messages arrive', (select count(*) from public.messages) = 2);
select pg_temp.expect('conversation shows the last message and unread count',
  (select username = 'amy' and last_body = 'Come along?' and last_has_trip and not last_from_me and unread_count = 2 from public.list_conversations()));
select pg_temp.expect('a private trip sent to me can be opened, with its stops',
  (select count(*) from public.trips where id = :'priv') = 1 and (select count(*) from public.stop_points where trip_id = :'priv') = 1);
with u as (update public.trips set name = 'hacked' where id = :'priv' returning 1)
select pg_temp.expect('but not changed', (select count(*) from u) = 0);
select pg_temp.expect('and it is not in the public feed', (select count(*) from public.search_public_trips('Secret')) = 0);
do $$ begin
  insert into public.messages (recipient_id, body, trip_id) values (current_setting('t.amy')::uuid, 'pass it on', current_setting('t.priv')::uuid);
  raise notice 'FAIL : forwarded someone else''s private trip';
exception when insufficient_privilege then raise notice 'PASS : cannot send on someone else''s private trip'; end $$;
do $$ begin
  update public.messages set body = 'edited';
  raise notice 'FAIL : edited a message';
exception when insufficient_privilege then raise notice 'PASS : messages cannot be edited'; end $$;
with d as (delete from public.messages returning 1)
select pg_temp.expect('cannot delete messages someone else sent', (select count(*) from d) = 0);
select public.mark_conversation_read(current_setting('t.amy')::uuid);
select pg_temp.expect('marked as read', (select unread_count = 0 from public.list_conversations()));
insert into public.messages (recipient_id, body) values (current_setting('t.amy')::uuid, 'Sure');

reset role; select pg_temp.act_as(current_setting('t.amy')::uuid);
select public.mark_conversation_read(current_setting('t.bob')::uuid);
select pg_temp.expect('marking read only touches messages sent to me',
  (select count(*) from public.messages where read_at is not null) = 3);
delete from public.messages where trip_id = :'priv';
reset role; select pg_temp.act_as(current_setting('t.bob')::uuid);
select pg_temp.expect('unsending the message takes the trip away again', (select count(*) from public.trips where id = :'priv') = 0);

-- ---------- ending a connection ----------
delete from public.connections;
do $$ begin
  insert into public.messages (recipient_id, body) values (current_setting('t.amy')::uuid, 'still there?');
  raise notice 'FAIL : messaged after the connection ended';
exception when insufficient_privilege then raise notice 'PASS : no messages after the connection ends'; end $$;

-- ---------- slow-down guard ----------
do $$ begin
  for i in 1..11 loop
    insert into public.trip_comments (trip_id, body) values (current_setting('t.pub')::uuid, 'spam ' || i);
  end loop;
  raise notice 'FAIL : eleven comments in a minute accepted';
exception when sqlstate 'WT429' then raise notice 'PASS : too many comments in a minute are refused'; end $$;

-- ---------- deleting an account ----------
select public.delete_account();
reset role;
select pg_temp.expect('a deleted account''s likes, comments and messages are gone',
  (select count(*) from public.trip_likes) = 0 and (select count(*) from public.trip_comments) = 0 and (select count(*) from public.messages) = 0);

rollback;
