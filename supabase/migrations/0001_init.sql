-- Daily FPS: profiles, runs, ghosts. Run this once in the Supabase SQL editor (see supabase/README.md).
-- Clients read the public leaderboard view and ghosts, and edit only their own profile handle.
-- Runs and ghosts are written ONLY by the edge functions (service role, provided to the function by Supabase, never in the repo).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text not null unique check (handle ~ '^[A-Za-z0-9 _-]{3,16}$' and handle = btrim(handle)),
  created_at timestamptz not null default now()
);

create table public.runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  day int not null check (day between 19000101 and 29991231),
  score int not null check (score >= 0),
  t real not null check (t >= 0),
  kills int not null default 0,
  total int not null default 0,
  hp int not null default 0,
  headshots int not null default 0,
  universe int,
  twist text,
  weapon text,
  look text,
  started_at bigint not null,
  created_at timestamptz not null default now(),
  unique (user_id, day)
);
create index runs_day_score_idx on public.runs (day, score desc, t asc);

create table public.ghosts (
  run_id uuid primary key references public.runs (id) on delete cascade,
  data jsonb not null
);

alter table public.profiles enable row level security;
alter table public.runs enable row level security;
alter table public.ghosts enable row level security;

-- a new account gets a default handle (RUNNER-0000..9999, retried on a clash)
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public as $$
declare h text; n int := 0;
begin
  loop
    h := 'RUNNER-' || lpad((floor(random() * 10000))::int::text, 4, '0');
    begin
      insert into public.profiles (id, handle) values (new.id, h);
      return new;
    exception when unique_violation then
      n := n + 1; if n > 20 then raise; end if;
    end;
  end loop;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- the public leaderboard: no user ids, only what the screens show
create view public.leaderboard_v as
  select r.id as run_id, r.day, p.handle, r.score, r.t, r.kills, r.headshots, r.universe
  from public.runs r join public.profiles p on p.id = r.user_id;

revoke all on public.profiles, public.runs, public.ghosts from anon, authenticated;
revoke all on public.leaderboard_v from anon, authenticated;
revoke all on public.runs, public.ghosts from anon, authenticated;
grant select on public.leaderboard_v to anon, authenticated;
grant select on public.ghosts to anon, authenticated;
grant select, update (handle) on public.profiles to authenticated;

create policy "ghosts are public" on public.ghosts for select to anon, authenticated using (true);
create policy "own profile is readable" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own handle is editable" on public.profiles for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
