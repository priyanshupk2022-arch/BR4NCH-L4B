-- Built-in Supabase roles and objects that the migration must defend against, recreated in the
-- ephemeral test cluster: the API roles PostgREST switches into and the Realtime publication.
-- The hosted project already has these; the migration never creates them.
create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit password 'authenticator-test-only';
grant anon, authenticated, service_role to authenticator;
create publication supabase_realtime;
-- Supabase grants broad defaults on `public`; mirror them so a mistaken object there would be visible to anon.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
