-- Live broadcast: a stream link per game, an opt-in public live page, and the game clock on the server
-- so viewers and the OBS overlay can show it (it used to live only on the statistician's device).
alter table public.games
  add column if not exists stream_url text,
  add column if not exists public_live boolean not null default false,
  add column if not exists clock_period int,
  add column if not exists clock_seconds int,
  add column if not exists clock_running boolean not null default false,
  add column if not exists clock_at timestamptz;

-- The statistician's device reports clock changes (start, stop, set by hand); the server stamps the time.
create or replace function public.set_game_clock(p_game uuid, p_period int, p_seconds int, p_running boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_my_game(p_game) or public.is_moderator()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update public.games
     set clock_period = p_period, clock_seconds = greatest(0, p_seconds), clock_running = p_running, clock_at = now()
   where id = p_game;
end $$;
revoke all on function public.set_game_clock(uuid, int, int, boolean) from public, anon;
grant execute on function public.set_game_clock(uuid, int, int, boolean) to authenticated;
