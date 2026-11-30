-- Stands in for the parts of Supabase the migration relies on, so access rules
-- can be tested on a plain PostgreSQL server. Not used in deployment.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as
  $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
-- Supabase grants broadly by default; the migration must take that back.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
