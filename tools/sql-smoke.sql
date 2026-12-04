-- Smoke test of supabase/migrations/0001_init.sql against a throwaway Postgres with a minimal Supabase-like stub (roles + auth schema).
-- Run via tools/sql-smoke.sh. Any failed expectation raises an exception.
\set ON_ERROR_STOP on
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key default gen_random_uuid());
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to anon, authenticated; grant usage on schema public to anon, authenticated, service_role;
\i supabase/migrations/0001_init.sql
grant all on all tables in schema public to service_role;  -- what Supabase gives the service role

do $$ declare u1 uuid; u2 uuid; rid uuid; h text; n int; begin
  insert into auth.users default values returning id into u1; insert into auth.users default values returning id into u2;
  select handle into h from public.profiles where id = u1; assert h ~ '^RUNNER-[0-9]{4}$', 'default handle created by trigger: ' || coalesce(h, 'null');
  -- service role writes a run and a ghost
  set local role service_role;
  insert into public.runs (user_id, day, score, t, started_at) values (u1, 20261204, 5000, 41.5, 1) returning id into rid;
  insert into public.ghosts (run_id, data) values (rid, '{"s":[0,0,0,0]}');
  begin insert into public.runs (user_id, day, score, t, started_at) values (u1, 20261204, 6000, 40, 2); assert false, 'second run same day must violate unique'; exception when unique_violation then null; end;
  reset role;
  -- anon: reads the leaderboard view and ghosts, nothing else
  set local role anon;
  select count(*) into n from public.leaderboard_v; assert n = 1, 'anon reads leaderboard';
  select count(*) into n from public.ghosts; assert n = 1, 'anon reads ghosts';
  begin perform 1 from public.runs; assert false, 'anon must not read runs'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.profiles; assert false, 'anon must not read profiles'; exception when insufficient_privilege then null; end;
  begin insert into public.runs (user_id, day, score, t, started_at) values (u1, 20261205, 1, 1, 1); assert false, 'anon must not insert runs'; exception when insufficient_privilege then null; end;
  reset role;
  -- authenticated u1: edits own handle only, with validation, never touches runs/ghosts
  perform set_config('request.jwt.claim.sub', u1::text, true); set local role authenticated;
  update public.profiles set handle = 'Ada Lovelace' where id = u1; get diagnostics n = row_count; assert n = 1, 'own handle update';
  begin update public.profiles set handle = '<b>x</b>' where id = u1; assert false, 'bad handle must fail check'; exception when check_violation then null; end;
  update public.profiles set handle = 'Hacker' where id = u2; get diagnostics n = row_count; assert n = 0, 'cannot edit another profile';
  begin insert into public.runs (user_id, day, score, t, started_at) values (u1, 20261206, 999999, 1, 1); assert false, 'user must not insert runs'; exception when insufficient_privilege then null; end;
  begin delete from public.ghosts; assert false, 'user must not delete ghosts'; exception when insufficient_privilege then null; end;
  begin update public.profiles set id = u2 where id = u1; assert false, 'only handle is updatable'; exception when insufficient_privilege then null; end;
  reset role;
  select handle into h from public.leaderboard_v limit 1; assert h = 'Ada Lovelace', 'view shows the new handle';
  raise notice 'SQL SMOKE OK';
end $$;
