-- teams keep a copy of their school's name and district (shown on games, scoreboards, exports).
-- When a school is renamed or moved — from the app or straight in Supabase — refresh those copies.
create or replace function public.sync_team_school_names() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.teams set school = new.name, district = new.district
   where school_id = new.id and (school is distinct from new.name or district is distinct from new.district);
  return new;
end $$;
drop trigger if exists schools_sync_team_names on public.schools;
create trigger schools_sync_team_names after update of name, district on public.schools
  for each row execute function public.sync_team_school_names();
