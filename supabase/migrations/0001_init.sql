-- league.grassroots.mn — statistician app schema
-- Until the Grassroots API exists, this database is the source of truth.
-- Every row that will later come from Grassroots carries `external_id` so it can be matched on sync.

create extension if not exists pgcrypto;

-- ───────────────────────── people ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null,
  phone       text,
  role        text not null default 'statistician' check (role in ('statistician', 'admin')),
  created_at  timestamptz not null default now()
);

-- Helper used by RLS policies.
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ───────────────────────── structure ─────────────────────────
create table public.tournaments (
  id           uuid primary key default gen_random_uuid(),
  external_id  text unique,
  name         text not null,
  district     text,
  venue        text,
  starts_on    date,
  ends_on      date,
  created_at   timestamptz not null default now()
);

-- A team is always one Grassroots class.
create table public.teams (
  id           uuid primary key default gen_random_uuid(),
  external_id  text unique,            -- Grassroots class id
  school       text not null,          -- "10-р сургууль"
  district     text,                   -- "Майнерс"
  -- age group × gender: U13B = U13 boys, U13G = U13 girls
  age_group    text not null check (age_group in ('U7B','U7G','U9B','U9G','U11B','U11G','U13B','U13G','U15B','U15G','U18B','U18G')),
  coach_name   text,
  created_at   timestamptz not null default now()
);

create table public.players (
  id           uuid primary key default gen_random_uuid(),
  external_id  text unique,            -- Grassroots child id
  team_id      uuid not null references public.teams (id) on delete cascade,
  full_name    text not null,
  jersey       int,
  exam_passed  boolean not null default true,   -- medical exam (from Grassroots)
  paid         boolean not null default true,   -- unpaid kids may still play
  created_at   timestamptz not null default now()
);
create index on public.players (team_id);

create table public.games (
  id               uuid primary key default gen_random_uuid(),
  external_id      text unique,
  tournament_id    uuid not null references public.tournaments (id) on delete cascade,
  home_team_id     uuid not null references public.teams (id),
  away_team_id     uuid not null references public.teams (id),
  starts_at        timestamptz not null,
  court            text,
  age_group        text not null check (age_group in ('U7B','U7G','U9B','U9G','U11B','U11G','U13B','U13G','U15B','U15G','U18B','U18G')),
  -- 'full' = full box score (U11+), 'basic' = team score + who played (U7/U9)
  stat_mode        text not null default 'full' check (stat_mode in ('full', 'basic')),
  periods          int  not null default 4,
  period_seconds   int  not null default 360,
  statistician_id  uuid references public.profiles (id),
  status           text not null default 'scheduled' check (status in ('scheduled', 'live', 'final')),
  -- one device at a time records a game
  locked_device    text,
  locked_at        timestamptz,
  finished_at      timestamptz,
  created_at       timestamptz not null default now(),
  check (home_team_id <> away_team_id)
);
create index on public.games (statistician_id, starts_at);

-- Who plays and who starts. Normally sent by the coach (later via Grassroots);
-- the statistician fills starters only when the coach has not.
create table public.game_rosters (
  game_id      uuid not null references public.games (id) on delete cascade,
  team_id      uuid not null references public.teams (id),
  player_id    uuid not null references public.players (id),
  jersey       int,
  is_starter   boolean not null default false,
  source       text not null default 'coach' check (source in ('coach', 'statistician')),
  submitted_at timestamptz not null default now(),
  primary key (game_id, player_id)
);

-- ───────────────────────── the game log (append only) ─────────────────────────
-- Every tap is one event with a client-generated id, so retries after a lost
-- connection are harmless (insert … on conflict do nothing).
create table public.game_events (
  id            uuid primary key,
  game_id       uuid not null references public.games (id) on delete cascade,
  client_seq    bigint not null,                 -- device order (ms timestamp * 1000 + counter)
  period        int  not null,
  clock         int  not null,                   -- seconds left in the period
  team_id       uuid references public.teams (id),
  player_id     uuid references public.players (id),   -- null = team event (team rebound, timeout)
  type          text not null check (type in (
                  'p2','m2','p3','m3','p1','m1',      -- made / missed 2, 3, free throw
                  'or','dr','as','st','bl','to','pf', -- rebounds, assist, steal, block, turnover, foul
                  'sub','timeout','period_start','period_end',
                  'void',                             -- undo of ref_id
                  'adj'                               -- correction after the fact
                )),
  player_in_id  uuid references public.players (id),   -- for 'sub'
  ref_id        uuid,                                  -- for 'void'
  stat_key      text,                                  -- for 'adj'
  delta         int,                                   -- for 'adj'
  reason        text,                                  -- required for 'adj'
  request_id    uuid,                                  -- 'adj' made from a coach request
  created_by    uuid not null default auth.uid() references public.profiles (id),
  created_at    timestamptz not null default now(),
  check (type <> 'adj' or (reason is not null and length(trim(reason)) >= 3 and stat_key is not null and delta is not null))
);
create index on public.game_events (game_id, client_seq);

-- ───────────────────────── coach requests ─────────────────────────
create table public.correction_requests (
  id            uuid primary key default gen_random_uuid(),
  external_id   text unique,
  game_id       uuid not null references public.games (id) on delete cascade,
  player_id     uuid references public.players (id),
  kind          text not null,           -- Оноо / Самбар / …
  message       text not null,
  coach_name    text,
  status        text not null default 'pending' check (status in ('pending', 'applied', 'rejected')),
  answer        text,
  answered_by   uuid references public.profiles (id),
  answered_at   timestamptz,
  created_at    timestamptz not null default now()
);

-- Outbox for things Grassroots must deliver (parent notifications, coach reminders, answers).
create table public.outbox (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('game_final', 'roster_reminder', 'request_answer', 'correction')),
  game_id     uuid references public.games (id) on delete cascade,
  payload     jsonb not null default '{}',
  delivered   boolean not null default false,
  created_at  timestamptz not null default now()
);

-- ───────────────────────── row level security ─────────────────────────
alter table public.profiles            enable row level security;
alter table public.tournaments         enable row level security;
alter table public.teams               enable row level security;
alter table public.players             enable row level security;
alter table public.games               enable row level security;
alter table public.game_rosters        enable row level security;
alter table public.game_events         enable row level security;
alter table public.correction_requests enable row level security;
alter table public.outbox              enable row level security;

create or replace function public.is_my_game(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.games where id = g and statistician_id = auth.uid());
$$;

create policy "me" on public.profiles for select using (id = auth.uid() or public.is_admin());
create policy "admin all profiles" on public.profiles for all using (public.is_admin()) with check (public.is_admin());

create policy "read" on public.tournaments for select to authenticated using (true);
create policy "read" on public.teams       for select to authenticated using (true);
create policy "read" on public.players     for select to authenticated using (true);
create policy "admin" on public.tournaments for all using (public.is_admin()) with check (public.is_admin());
create policy "admin" on public.teams       for all using (public.is_admin()) with check (public.is_admin());
create policy "admin" on public.players     for all using (public.is_admin()) with check (public.is_admin());

create policy "my games" on public.games for select using (statistician_id = auth.uid() or public.is_admin());
create policy "admin" on public.games for all using (public.is_admin()) with check (public.is_admin());

create policy "my rosters" on public.game_rosters for select using (public.is_my_game(game_id) or public.is_admin());
-- statistician may fill starters only when the coach did not send them
create policy "fill missing roster" on public.game_rosters for insert
  with check (public.is_my_game(game_id) and source = 'statistician');
create policy "update own fill" on public.game_rosters for update
  using (public.is_my_game(game_id) and source = 'statistician');

create policy "read events" on public.game_events for select using (public.is_my_game(game_id) or public.is_admin());
create policy "write events" on public.game_events for insert with check (
  public.is_my_game(game_id) and created_by = auth.uid()
  and (
    type = 'adj'                                                         -- corrections any time (reason enforced by check)
    or exists (select 1 from public.games g where g.id = game_id and g.status <> 'final')
  )
);

create policy "read requests" on public.correction_requests for select using (public.is_my_game(game_id) or public.is_admin());
create policy "answer requests" on public.correction_requests for update using (public.is_my_game(game_id));

create policy "write outbox" on public.outbox for insert with check (public.is_my_game(game_id));
create policy "admin outbox" on public.outbox for all using (public.is_admin()) with check (public.is_admin());

-- Statistician changes only live-state columns of an assigned game.
create or replace function public.set_game_state(g uuid, new_status text, device text)
returns public.games language plpgsql security definer set search_path = public as $$
declare r public.games;
begin
  select * into r from public.games where id = g for update;
  if r.id is null or r.statistician_id <> auth.uid() then raise exception 'not your game'; end if;
  if r.locked_device is not null and r.locked_device <> device
     and r.locked_at > now() - interval '2 minutes' then
    raise exception 'locked by another device';
  end if;
  if new_status not in ('scheduled', 'live', 'final') then raise exception 'bad status'; end if;
  update public.games
     set status = new_status,
         locked_device = case when new_status = 'final' then null else device end,
         locked_at = now(),
         finished_at = case when new_status = 'final' then now() else finished_at end
   where id = g returning * into r;
  if new_status = 'final' then
    insert into public.outbox (kind, game_id, payload) values ('game_final', g, '{}');
  end if;
  return r;
end $$;

-- Keeps the device lock alive while scoring (called every ~30 s).
create or replace function public.heartbeat(g uuid, device text) returns void
language sql security definer set search_path = public as $$
  update public.games set locked_device = device, locked_at = now()
   where id = g and statistician_id = auth.uid()
     and (locked_device is null or locked_device = device or locked_at < now() - interval '2 minutes');
$$;

-- Realtime for admins' live monitor (later also Grassroots).
alter publication supabase_realtime add table public.game_events;
alter publication supabase_realtime add table public.games;

-- New auth user → profile (role statistician by default; promote admins by hand).
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.raw_user_meta_data->>'phone')
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Only signed-in users may call the RPCs.
revoke execute on function public.set_game_state(uuid, text, text) from public, anon;
revoke execute on function public.heartbeat(uuid, text) from public, anon;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
grant execute on function public.set_game_state(uuid, text, text) to authenticated;
grant execute on function public.heartbeat(uuid, text) to authenticated;
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.is_my_game(uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_my_game(uuid) to authenticated;
