-- Four League roles:
--   super_admin  creates every login, may use every console
--   moderator    announces tournaments, creates games, assigns statisticians
--   registrar    registers districts, schools, teams and children (by hand until the Grassroots link)
--   statistician records the games assigned to them

alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check
  check (role in ('super_admin', 'moderator', 'registrar', 'statistician'));

-- the League owner becomes the first super admin
update public.profiles set role = 'super_admin' where email = 'chinguunbats9@gmail.com';

-- role helpers (security definer: policies on profiles may call them without recursion)
create or replace function public.has_role(variadic wanted text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.profiles
     where id = auth.uid() and active and (role = any (wanted) or role = 'super_admin')
  );
$$;
create or replace function public.is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$ select public.has_role('super_admin'); $$;
create or replace function public.is_registrar() returns boolean
language sql stable security definer set search_path = public as $$ select public.has_role('registrar'); $$;
-- every existing tournament/game policy calls is_moderator(); it now also lets the super admin in
create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$ select public.has_role('moderator'); $$;

revoke execute on function public.has_role(text[]), public.is_super_admin(), public.is_registrar() from public, anon;
grant execute on function public.has_role(text[]), public.is_super_admin(), public.is_registrar() to authenticated;

-- new logins get their role from app_metadata.league_role (set by the super admin), else statistician
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare wanted text := new.raw_app_meta_data->>'league_role';
begin
  insert into public.profiles (id, full_name, phone, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    new.email,
    case when wanted in ('super_admin', 'moderator', 'registrar', 'statistician') then wanted else 'statistician' end
  )
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- registration data now belongs to the registrar (everyone signed in may still read it)
do $$
declare t text;
begin
  foreach t in array array['districts', 'schools', 'teams', 'players', 'sync_runs'] loop
    execute format('drop policy if exists "moderator" on public.%I', t);
    execute format('drop policy if exists "registrar" on public.%I', t);
    execute format('create policy "registrar" on public.%I for all to authenticated using (public.is_registrar()) with check (public.is_registrar())', t);
  end loop;
end $$;

-- profiles: the super admin manages everyone; a moderator sees the statisticians to assign them
drop policy if exists "moderator all profiles" on public.profiles;
drop policy if exists "super admin all profiles" on public.profiles;
create policy "super admin all profiles" on public.profiles for all to authenticated
  using (public.is_super_admin()) with check (public.is_super_admin());
drop policy if exists "me" on public.profiles;
create policy "me" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_super_admin() or (role = 'statistician' and public.is_moderator()));

-- foreign keys used in joins and deletes
create index if not exists games_tournament_idx on public.games (tournament_id);
create index if not exists games_home_team_idx on public.games (home_team_id);
create index if not exists games_away_team_idx on public.games (away_team_id);
create index if not exists game_rosters_player_idx on public.game_rosters (player_id);
create index if not exists game_rosters_team_idx on public.game_rosters (team_id);
