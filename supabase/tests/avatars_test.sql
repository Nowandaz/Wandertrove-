-- Checks the avatar rules. Run after 0001-0003 on a Supabase database (needs Supabase's storage schema).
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

select pg_temp.expect('avatars bucket is public with a size limit',
  (select public and file_size_limit = 1048576 from storage.buckets where id = 'avatars'));

select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');

-- avatar_url must be https
do $$ begin
  update public.profiles set avatar_url = 'javascript:alert(1)' where id = '00000000-0000-0000-0000-00000000000a';
  raise notice 'FAIL : non-https avatar_url accepted';
exception when check_violation then raise notice 'PASS : non-https avatar_url rejected'; end $$;
update public.profiles set avatar_url = 'https://example.com/a.webp' where id = '00000000-0000-0000-0000-00000000000a';
select pg_temp.expect('https avatar_url accepted', (select avatar_url from public.profiles where username = 'amy') = 'https://example.com/a.webp');

-- storage: own folder yes, someone else's folder no
insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000a/avatar.webp');
select pg_temp.expect('can upload into own folder', (select count(*) from storage.objects) = 1);
do $$ begin
  insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-0000-0000-00000000000b/avatar.webp');
  raise notice 'FAIL : uploaded into another user''s folder';
exception when insufficient_privilege then raise notice 'PASS : cannot upload into another user''s folder'; end $$;
do $$ begin
  insert into storage.objects (bucket_id, name) values ('avatars', 'loose-file.webp');
  raise notice 'FAIL : uploaded outside any user folder';
exception when insufficient_privilege then raise notice 'PASS : cannot upload outside own folder'; end $$;

-- Bob cannot see, replace or delete Amy's file
reset role; select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
select pg_temp.expect('other user cannot list it', (select count(*) from storage.objects) = 0);
with u as (update storage.objects set name = '00000000-0000-0000-0000-00000000000b/stolen.webp' returning 1) select pg_temp.expect('other user cannot move it', (select count(*) from u) = 0);
-- Supabase refuses any direct SQL delete on storage tables (files are removed through the Storage API),
-- so either outcome here means the file survived: zero rows deleted, or the delete being refused outright.
do $$ declare n integer; begin
  with d as (delete from storage.objects returning 1) select count(*) into n from d;
  raise notice '% : other user cannot delete it', case when n = 0 then 'PASS' else 'FAIL' end;
exception when others then raise notice 'PASS : other user cannot delete it (direct deletes are refused)'; end $$;

-- anonymous visitors cannot write
reset role; set local role anon; select set_config('request.jwt.claims', '{}', true);
do $$ begin
  insert into storage.objects (bucket_id, name) values ('avatars', 'x/avatar.webp');
  raise notice 'FAIL : anon uploaded';
exception when insufficient_privilege then raise notice 'PASS : anon cannot upload'; end $$;

rollback;
