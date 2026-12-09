-- Minimal stand-in for the parts of Supabase the migrations and tests rely on, so they can run on
-- a plain Postgres with no Docker:
--   createdb wt_test
--   psql wt_test -f supabase/local_stub.sql
--   for f in supabase/migrations/*.sql; do psql wt_test -v ON_ERROR_STOP=1 -f "$f"; done
--   for f in supabase/tests/*.sql; do psql wt_test -f "$f"; done     (all pass except avatars_test.sql)
-- avatars_test.sql checks Supabase Storage itself and needs a real (local) Supabase.
-- NEVER run this file against a Supabase database.

create role anon nologin;
create role authenticated nologin;

create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb
);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub', '')::uuid
$$;
grant usage on schema auth to anon, authenticated;

create schema storage;
create table storage.buckets (
  id text primary key, name text not null, public boolean default false,
  file_size_limit bigint, allowed_mime_types text[]
);
create table storage.objects (
  id uuid primary key default gen_random_uuid(),
  bucket_id text references storage.buckets (id), name text
);
alter table storage.objects enable row level security;
create function storage.foldername(name text) returns text[] language sql immutable as $$
  select (string_to_array(name, '/'))[1 : array_length(string_to_array(name, '/'), 1) - 1]
$$;
