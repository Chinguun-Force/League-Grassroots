-- Registration forms use every age from U11 to U18 (U-12, U-14, U-16, U-17/18), not only odd ages.
-- Category = age + gender (B boys, G girls).
alter table public.teams drop constraint if exists teams_age_group_check;
alter table public.teams add constraint teams_age_group_check check (age_group ~ '^U(7|9|11|12|13|14|15|16|17|18)[BG]$');
alter table public.games drop constraint if exists games_age_group_check;
alter table public.games add constraint games_age_group_check check (age_group ~ '^U(7|9|11|12|13|14|15|16|17|18)[BG]$');
