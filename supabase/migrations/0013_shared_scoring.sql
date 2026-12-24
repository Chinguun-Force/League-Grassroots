-- Shared scoring: every active statistician can open, score and fix any game (not only the one assigned),
-- so a game can be corrected while its assigned statistician is busy at another court.
-- The one-device lock stays: it now also records WHO holds it, so others are warned before scoring twice.
-- Statisticians may also fix a player's name and jersey number (through one checked function).

alter table public.games add column if not exists locked_by uuid references public.profiles(id) on delete set null;

create or replace function public.is_statistician() returns boolean
language sql stable security definer set search_path = public as $$ select public.has_role('statistician'); $$;
revoke execute on function public.is_statistician() from public, anon;
grant execute on function public.is_statistician() to authenticated;

-- "my game" now means: assigned to me, or I am a statistician (super_admin passes has_role too)
create or replace function public.is_my_game(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.games where id = g and (statistician_id = auth.uid() or public.is_statistician()));
$$;

drop policy if exists "my games" on public.games;
create policy "my games" on public.games for select
  using (statistician_id = auth.uid() or public.is_statistician() or public.is_moderator());

create or replace function public.heartbeat(g uuid, device text) returns void
language sql security definer set search_path = public as $$
  update public.games set locked_device = device, locked_by = auth.uid(), locked_at = now()
   where id = g and public.is_my_game(g)
     and (locked_device is null or locked_device = device or locked_at < now() - interval '2 minutes');
$$;

create or replace function public.set_game_state(g uuid, new_status text, device text)
returns public.games language plpgsql security definer set search_path = public as $$
declare r public.games;
begin
  select * into r from public.games where id = g for update;
  if r.id is null or not public.is_my_game(g) then raise exception 'not your game'; end if;
  if r.locked_device is not null and r.locked_device <> device
     and r.locked_at > now() - interval '2 minutes' then
    raise exception 'locked by another device';
  end if;
  if new_status not in ('scheduled', 'live', 'final') then raise exception 'bad status'; end if;
  update public.games
     set status = new_status,
         locked_device = case when new_status = 'final' then null else device end,
         locked_by = case when new_status = 'final' then null else auth.uid() end,
         locked_at = now(),
         finished_at = case when new_status = 'final' then now() else finished_at end,
         stats_updated_at = now()
   where id = g returning * into r;
  if new_status = 'final' then
    insert into public.outbox (kind, game_id, payload) values ('game_final', g, '{}');
  end if;
  return r;
end $$;

-- Who is scoring this game on another device right now (null when nobody else is)
create or replace function public.game_lock_holder(g uuid, device text) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(nullif(trim(p.full_name), ''), p.email, 'Өөр статистикч')
    from public.games gm left join public.profiles p on p.id = gm.locked_by
   where gm.id = g and public.is_my_game(g)
     and gm.locked_device is not null and gm.locked_device <> device
     and gm.locked_at > now() - interval '2 minutes';
$$;
revoke execute on function public.game_lock_holder(uuid, text) from public, anon;
grant execute on function public.game_lock_holder(uuid, text) to authenticated;

-- Fix a player's name / jersey; the number also changes on rosters of games not yet finished
create or replace function public.stat_update_player(p_player uuid, p_name text, p_jersey int)
returns public.players language plpgsql security definer set search_path = public as $$
declare r public.players;
begin
  if not (public.is_statistician() or public.is_registrar()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) < 2 or length(trim(p_name)) > 80 then raise exception 'name'; end if;
  if p_jersey is not null and (p_jersey < 0 or p_jersey > 99) then raise exception 'jersey'; end if;
  update public.players set full_name = trim(p_name), jersey = p_jersey where id = p_player returning * into r;
  if r.id is null then raise exception 'no player'; end if;
  update public.game_rosters gr set jersey = p_jersey
    from public.games gm
   where gr.player_id = p_player and gm.id = gr.game_id and gm.status <> 'final';
  return r;
end $$;
revoke execute on function public.stat_update_player(uuid, text, int) from public, anon;
grant execute on function public.stat_update_player(uuid, text, int) to authenticated;

-- Statisticians schedule games themselves: add, edit, delete (not yet started) games in tournaments the moderator made.
create policy "statistician schedules" on public.games for insert to authenticated with check (public.is_statistician());
create policy "statistician edits" on public.games for update to authenticated
  using (public.is_statistician()) with check (public.is_statistician());
create policy "statistician deletes scheduled" on public.games for delete to authenticated
  using (public.is_statistician() and status = 'scheduled');

-- Names of active statisticians, for the "who scores this game" picker (profiles stay private otherwise)
create or replace function public.list_statisticians() returns table (id uuid, full_name text)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name from public.profiles p
   where p.role = 'statistician' and p.active and (public.is_statistician() or public.is_moderator())
   order by p.full_name;
$$;
revoke execute on function public.list_statisticians() from public, anon;
grant execute on function public.list_statisticians() to authenticated;
