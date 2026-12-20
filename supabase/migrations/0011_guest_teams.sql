-- Guest teams: a team from another district invited into a tournament (e.g. a Хангай school playing
-- in the Майнерс tournament). The team keeps its own district; the tournament just lists it too.
create table if not exists public.tournament_teams (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  team_id uuid not null references public.teams(id) on delete cascade,
  added_at timestamptz not null default now(),
  primary key (tournament_id, team_id)
);
create index if not exists tournament_teams_team_idx on public.tournament_teams(team_id);
alter table public.tournament_teams enable row level security;
drop policy if exists "read" on public.tournament_teams;
create policy "read" on public.tournament_teams for select to authenticated using (true);
drop policy if exists "moderator" on public.tournament_teams;
create policy "moderator" on public.tournament_teams for all to authenticated using (public.is_moderator()) with check (public.is_moderator());
