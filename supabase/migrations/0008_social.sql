-- Social features: a feed of posted trips with likes and comments, connections between two
-- people, and private messages between connected people (which can carry a trip).

-- ========== 0. Slow-down guard ==========
-- Used as a trigger: refuses a new row when the same person has added too many in the last minute.
-- Arguments: the column holding the author, and the most rows allowed per minute.
create function public.limit_rate() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_count integer;
begin
  execute format('select count(*) from public.%I where %I = $1 and created_at > now() - interval ''1 minute''', tg_table_name, tg_argv[0])
    into v_count using (select auth.uid());
  if v_count >= tg_argv[1]::integer then
    raise exception 'Too many in a short time. Wait a minute and try again.' using errcode = 'WT429';
  end if;
  return new;
end $$;
revoke execute on function public.limit_rate() from public, anon, authenticated;

-- ========== 1. When a trip was posted ==========
-- posted_at is set by the database the moment a trip becomes public, and cleared when it is made
-- private again. Nobody can set it by hand, so nobody can pin their trip to the top of the feed.
alter table public.trips add column posted_at timestamptz;
update public.trips set posted_at = created_at where is_public;

create function public.set_posted_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not new.is_public then
    new.posted_at = null;
  elsif tg_op = 'INSERT' or not old.is_public then
    new.posted_at = clock_timestamp();
  else
    new.posted_at = old.posted_at;
  end if;
  return new;
end $$;
revoke execute on function public.set_posted_at() from public, anon, authenticated;

create trigger trips_set_posted_at before insert or update on public.trips
for each row execute function public.set_posted_at();

drop index public.trips_public_idx;
create index trips_posted_idx on public.trips (posted_at desc) where is_public;

-- ========== 2. Likes ==========
create table public.trip_likes (
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (trip_id, user_id)
);
create index trip_likes_user_id_idx on public.trip_likes (user_id);
alter table public.trip_likes enable row level security;

-- Likes are visible wherever the trip is (the subquery is filtered by the trips policies).
create policy "read likes of visible trips" on public.trip_likes for select
  using (exists (select 1 from public.trips t where t.id = trip_id));
create policy "like public trips as yourself" on public.trip_likes for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.trips t where t.id = trip_id and t.is_public));
create policy "remove own like" on public.trip_likes for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.trip_likes from anon, authenticated;
grant select on public.trip_likes to anon, authenticated;
grant insert (trip_id), delete on public.trip_likes to authenticated;

-- ========== 3. Comments ==========
create table public.trip_comments (
  id         bigint generated always as identity primary key,
  trip_id    uuid not null references public.trips (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index trip_comments_trip_idx on public.trip_comments (trip_id, created_at);
create index trip_comments_user_idx on public.trip_comments (user_id, created_at);
alter table public.trip_comments enable row level security;

create policy "read comments of visible trips" on public.trip_comments for select
  using (exists (select 1 from public.trips t where t.id = trip_id));
create policy "comment on public trips as yourself" on public.trip_comments for insert to authenticated
  with check (user_id = (select auth.uid())
              and exists (select 1 from public.trips t where t.id = trip_id and t.is_public));
-- The writer can remove their comment; the trip's owner can remove any comment on their trip.
create policy "remove own comment or any on own trip" on public.trip_comments for delete to authenticated
  using (user_id = (select auth.uid())
         or exists (select 1 from public.trips t where t.id = trip_id and t.user_id = (select auth.uid())));

revoke all on public.trip_comments from anon, authenticated;
grant select on public.trip_comments to anon, authenticated;
grant insert (trip_id, body), delete on public.trip_comments to authenticated;

create trigger trip_comments_rate before insert on public.trip_comments
for each row execute function public.limit_rate('user_id', '10');

-- ========== 4. Connections ==========
-- One row per pair of people. The requester asks; the other person accepts (or deletes the row to decline).
create table public.connections (
  id           bigint generated always as identity primary key,
  requester_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status       text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at   timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);
-- Only one connection between two people, whichever of them asked.
create unique index connections_pair_key on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index connections_addressee_idx on public.connections (addressee_id);
alter table public.connections enable row level security;

create policy "see own connections" on public.connections for select to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));
create policy "ask to connect as yourself" on public.connections for insert to authenticated
  with check (requester_id = (select auth.uid()) and status = 'pending');
create policy "accept a request sent to you" on public.connections for update to authenticated
  using (addressee_id = (select auth.uid()) and status = 'pending')
  with check (addressee_id = (select auth.uid()) and status = 'accepted');
create policy "either person can end it" on public.connections for delete to authenticated
  using ((select auth.uid()) in (requester_id, addressee_id));

revoke all on public.connections from anon, authenticated;
-- Visitors get "select" only so the feed query (which mentions this table) runs for them; no policy lets them see a row.
grant select on public.connections to anon;
grant select, delete on public.connections to authenticated;
grant insert (addressee_id) on public.connections to authenticated;   -- always starts as a pending request from the caller
grant update (status) on public.connections to authenticated;

create function public.set_responded_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.responded_at = clock_timestamp();
  return new;
end $$;
revoke execute on function public.set_responded_at() from public, anon, authenticated;
create trigger connections_set_responded_at before update on public.connections
for each row execute function public.set_responded_at();

create trigger connections_rate before insert on public.connections
for each row execute function public.limit_rate('requester_id', '20');

-- ========== 5. Messages ==========
create table public.messages (
  id           bigint generated always as identity primary key,
  sender_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  body         text not null default '' check (char_length(body) <= 2000),
  -- A trip sent along with the message. If that trip is later deleted the message stays, without it.
  trip_id      uuid references public.trips (id) on delete set null,
  created_at   timestamptz not null default now(),
  read_at      timestamptz,
  check (sender_id <> recipient_id)
);
create index messages_pair_idx on public.messages (least(sender_id, recipient_id), greatest(sender_id, recipient_id), created_at desc);
create index messages_unread_idx on public.messages (recipient_id) where read_at is null;
create index messages_trip_idx on public.messages (trip_id) where trip_id is not null;
create index messages_sender_idx on public.messages (sender_id, created_at);
alter table public.messages enable row level security;

create policy "read own messages" on public.messages for select to authenticated
  using ((select auth.uid()) in (sender_id, recipient_id));
-- You can only write to someone you are connected with, and only send a trip that is yours or public.
create policy "message your connections" on public.messages for insert to authenticated
  with check (
    sender_id = (select auth.uid())
    and (btrim(body) <> '' or trip_id is not null)
    and exists (select 1 from public.connections c
                where c.status = 'accepted'
                  and ((c.requester_id = sender_id and c.addressee_id = recipient_id)
                    or (c.requester_id = recipient_id and c.addressee_id = sender_id)))
    and (trip_id is null
         or exists (select 1 from public.trips t where t.id = trip_id and (t.is_public or t.user_id = (select auth.uid()))))
  );
create policy "unsend own messages" on public.messages for delete to authenticated
  using (sender_id = (select auth.uid()));

revoke all on public.messages from anon, authenticated;
grant select, delete on public.messages to authenticated;
grant insert (recipient_id, body, trip_id) on public.messages to authenticated;

create trigger messages_rate before insert on public.messages
for each row execute function public.limit_rate('sender_id', '30');

-- Sending someone one of your own private trips lets that person open it, for as long as the
-- message exists. Unsending the message takes the access away again.
-- The check lives in a security definer function because a policy on trips that read messages
-- directly would loop (the messages policy above reads trips). It only answers yes or no, for the caller.
create function public.trip_sent_to_me(p_trip_id uuid, p_owner_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.messages m
                 where m.trip_id = p_trip_id and m.recipient_id = auth.uid() and m.sender_id = p_owner_id)
$$;
revoke execute on function public.trip_sent_to_me(uuid, uuid) from public, anon;
grant execute on function public.trip_sent_to_me(uuid, uuid) to authenticated;

create policy "read trips sent to me" on public.trips for select to authenticated
  using (public.trip_sent_to_me(id, user_id));

-- Marks everything one person sent me as read. Security definer because messages cannot be edited
-- directly; it only ever touches messages addressed to the caller.
create function public.mark_conversation_read(p_other uuid) returns void
language sql security definer set search_path = '' as $$
  update public.messages set read_at = now()
   where recipient_id = auth.uid() and sender_id = p_other and read_at is null
$$;

-- My conversations, most recent first: who with, the last message, and how many I have not read.
create function public.list_conversations() returns table (
  other_id uuid, username text, display_name text, avatar_updated_at timestamptz,
  last_body text, last_has_trip boolean, last_from_me boolean, last_at timestamptz, unread_count bigint
)
language sql stable security invoker set search_path = '' as $$
  with mine as (
    select m.*, case when m.sender_id = auth.uid() then m.recipient_id else m.sender_id end as other
    from public.messages m
    where auth.uid() in (m.sender_id, m.recipient_id)
  ), ranked as (
    select mine.*,
           row_number() over (partition by other order by created_at desc, id desc) as rn,
           count(*) filter (where recipient_id = auth.uid() and read_at is null) over (partition by other) as unread
    from mine
  )
  select r.other, p.username, p.display_name, p.avatar_updated_at,
         r.body, r.trip_id is not null, r.sender_id = auth.uid(), r.created_at, r.unread
  from ranked r
  join public.profiles p on p.id = r.other
  where r.rn = 1
  order by r.created_at desc, r.id desc
$$;

-- My connections and requests, with the other person's public details.
create function public.list_connections() returns table (
  id bigint, other_id uuid, username text, display_name text, avatar_updated_at timestamptz,
  status text, incoming boolean, created_at timestamptz
)
language sql stable security invoker set search_path = '' as $$
  select c.id, p.id, p.username, p.display_name, p.avatar_updated_at,
         c.status, c.addressee_id = auth.uid(), c.created_at
  from public.connections c
  join public.profiles p on p.id = case when c.requester_id = auth.uid() then c.addressee_id else c.requester_id end
  where auth.uid() in (c.requester_id, c.addressee_id)
  order by c.status desc, c.created_at desc
$$;

-- ========== 6. The Explore feed ==========
-- Same search as before, now with what a feed needs: when it was posted, a preview of the notes,
-- like and comment counts, whether I liked it, a "most liked" order and "only my connections".
drop function public.search_public_trips(text, text, date, date, text, integer, integer);

create function public.search_public_trips(
  p_query text default '', p_sort text default 'newest',
  p_from date default null, p_to date default null,
  p_username text default null, p_limit integer default 10, p_offset integer default 0,
  p_connections boolean default false
) returns table (
  id uuid, name text, start_date date, end_date date, location_name text,
  user_id uuid, username text, display_name text, avatar_updated_at timestamptz,
  posted_at timestamptz, notes_preview text, stop_count bigint,
  like_count bigint, comment_count bigint, liked_by_me boolean, total_count bigint
)
language sql stable security invoker set search_path = '' as $$
  with q as (
    -- % and _ are wildcards in ILIKE; escape them so they are searched for literally.
    select '%' || replace(replace(replace(trim(coalesce(p_query, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern,
           trim(coalesce(p_query, '')) = '' as is_empty
  ), found as (
    select t.id, t.name, t.start_date, t.end_date, l.name as location_name,
           t.user_id, p.username, p.display_name, p.avatar_updated_at,
           t.posted_at, left(t.notes, 280) as notes_preview,
           (select count(*) from public.stop_points s where s.trip_id = t.id) as stop_count,
           (select count(*) from public.trip_likes k where k.trip_id = t.id) as like_count,
           (select count(*) from public.trip_comments c where c.trip_id = t.id) as comment_count,
           exists (select 1 from public.trip_likes k where k.trip_id = t.id and k.user_id = auth.uid()) as liked_by_me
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
      and (not coalesce(p_connections, false)
           or exists (select 1 from public.connections c
                      where c.status = 'accepted'
                        and ((c.requester_id = auth.uid() and c.addressee_id = t.user_id)
                          or (c.addressee_id = auth.uid() and c.requester_id = t.user_id))))
  )
  select f.*, count(*) over ()
  from found f
  order by
    case when p_sort = 'soonest' then f.start_date end asc,
    case when p_sort = 'latest' then f.start_date end desc,
    case when p_sort = 'popular' then f.like_count end desc,
    f.posted_at desc, f.id
  limit least(greatest(coalesce(p_limit, 10), 1), 50)
  offset greatest(coalesce(p_offset, 0), 0)
$$;

-- ========== 7. Who may call what ==========
revoke execute on function public.search_public_trips(text, text, date, date, text, integer, integer, boolean) from public;
grant execute on function public.search_public_trips(text, text, date, date, text, integer, integer, boolean) to anon, authenticated;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
revoke execute on function public.list_conversations() from public, anon;
revoke execute on function public.list_connections() from public, anon;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.list_conversations() to authenticated;
grant execute on function public.list_connections() to authenticated;
