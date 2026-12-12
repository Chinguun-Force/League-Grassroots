-- The league has four age categories: U11, U13, U15, U18 (× B boys / G girls).
-- Teams registered at an in-between age (U-12, U-14, U-16, U-17) were moved down to the category below.
alter table public.teams drop constraint if exists teams_age_group_check;
alter table public.teams add constraint teams_age_group_check check (age_group ~ '^U(11|13|15|18)[BG]$');
alter table public.games drop constraint if exists games_age_group_check;
alter table public.games add constraint games_age_group_check check (age_group ~ '^U(11|13|15|18)[BG]$');
