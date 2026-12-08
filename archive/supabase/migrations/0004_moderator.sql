-- The League "admin" role becomes "moderator" (tournament organiser).
-- Policies point at the function by OID, so renaming it keeps every RLS rule working.

alter table public.profiles drop constraint if exists profiles_role_check;
update public.profiles set role = 'moderator' where role = 'admin';
alter table public.profiles add constraint profiles_role_check check (role in ('statistician', 'moderator'));

alter function public.is_admin() rename to is_moderator;
create or replace function public.is_moderator() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'moderator');
$$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, phone, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'phone',
    new.email,
    case when new.raw_app_meta_data->>'league_role' = 'moderator' then 'moderator' else 'statistician' end
  )
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- policy names follow the role
do $$
declare p record;
begin
  for p in select schemaname, tablename, policyname from pg_policies
           where schemaname = 'public' and policyname like 'admin%' loop
    execute format('alter policy %I on %I.%I rename to %I', p.policyname, p.schemaname, p.tablename,
                   replace(p.policyname, 'admin', 'moderator'));
  end loop;
end $$;
