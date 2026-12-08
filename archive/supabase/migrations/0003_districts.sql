-- Districts (тойрог) from Grassroots. A district holds its schools;
-- a tournament picks one or more districts and their schools take part.

create table if not exists public.districts (
  id           uuid primary key default gen_random_uuid(),
  external_id  text unique,
  name         text not null,
  synced_at    timestamptz,
  created_at   timestamptz not null default now()
);
create unique index if not exists districts_name_manual on public.districts (name) where external_id is null;
alter table public.districts enable row level security;
create policy "read" on public.districts for select to authenticated using (true);
create policy "admin" on public.districts for all using (public.is_admin()) with check (public.is_admin());

alter table public.schools add column if not exists district_id uuid references public.districts (id);
create index if not exists schools_district_idx on public.schools (district_id);
create unique index if not exists schools_name_manual on public.schools (district_id, name) where external_id is null;
create index if not exists teams_school_idx on public.teams (school_id);

create table if not exists public.tournament_districts (
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  district_id   uuid not null references public.districts (id),
  primary key (tournament_id, district_id)
);
alter table public.tournament_districts enable row level security;
create policy "read" on public.tournament_districts for select to authenticated using (true);
create policy "admin" on public.tournament_districts for all using (public.is_admin()) with check (public.is_admin());

alter table public.sync_runs add column if not exists districts int;
