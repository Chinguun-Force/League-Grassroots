-- League admin role + Grassroots import ids + stats change feed.

-- profiles: keep the login email next to the name so admins can list statisticians
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists active boolean not null default true;
update public.profiles p set email = u.email from auth.users u where u.id = p.id and p.email is null;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    new.email,
    case when new.raw_app_meta_data->>'league_role' = 'admin' then 'admin' else 'statistician' end
  )
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- schools come from Grassroots
create table if not exists public.schools (
  id           uuid primary key default gen_random_uuid(),
  external_id  text unique,
  name         text not null,
  district     text,
  synced_at    timestamptz,
  created_at   timestamptz not null default now()
);
alter table public.schools enable row level security;
create policy "read" on public.schools for select to authenticated using (true);
create policy "admin" on public.schools for all using (public.is_admin()) with check (public.is_admin());

alter table public.teams   add column if not exists school_id uuid references public.schools (id);
alter table public.teams   add column if not exists synced_at timestamptz;
alter table public.players add column if not exists synced_at timestamptz;

-- one row per Grassroots import run
create table if not exists public.sync_runs (
  id          uuid primary key default gen_random_uuid(),
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  ok          boolean,
  schools     int, teams int, players int,
  message     text
);
alter table public.sync_runs enable row level security;
create policy "admin" on public.sync_runs for all using (public.is_admin()) with check (public.is_admin());

-- admins manage rosters and requests too
create policy "admin" on public.game_rosters for all using (public.is_admin()) with check (public.is_admin());
create policy "admin" on public.correction_requests for all using (public.is_admin()) with check (public.is_admin());

-- change feed: Grassroots asks "what changed since T?"
create index if not exists game_events_created_idx on public.game_events (created_at);
alter table public.games add column if not exists stats_updated_at timestamptz;

create or replace function public.touch_game_stats() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.games set stats_updated_at = now() where id = new.game_id;
  return new;
end $$;
revoke execute on function public.touch_game_stats() from public, anon, authenticated;

drop trigger if exists game_events_touch on public.game_events;
create trigger game_events_touch after insert on public.game_events
  for each row execute function public.touch_game_stats();
create index if not exists games_stats_updated_idx on public.games (stats_updated_at);

-- status changes (live / final) also count as a stats change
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
         finished_at = case when new_status = 'final' then now() else finished_at end,
         stats_updated_at = now()
   where id = g returning * into r;
  if new_status = 'final' then
    insert into public.outbox (kind, game_id, payload) values ('game_final', g, '{}');
  end if;
  return r;
end $$;
revoke execute on function public.set_game_state(uuid, text, text) from public, anon;
grant execute on function public.set_game_state(uuid, text, text) to authenticated;
