-- Activity log for the super admin: who signs in, what is changed, what goes wrong.
-- Data changes are written by triggers, so every path (page, app, import) is covered.
-- A failure to log must never stop the work itself: every trigger swallows its own errors.
-- Children's names are not copied here, only team and count.

create table if not exists public.activity_log (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  actor uuid references public.profiles(id) on delete set null, -- null = the system (import, server job)
  kind text not null check (kind in ('login', 'visit', 'change', 'warning', 'error')),
  summary text not null check (length(summary) <= 500),
  path text,
  device text
);
create index if not exists activity_log_at_idx on public.activity_log (at desc);
create index if not exists activity_log_actor_idx on public.activity_log (actor, at desc);
create index if not exists activity_log_kind_idx on public.activity_log (kind, id desc);

alter table public.activity_log enable row level security;
revoke all on public.activity_log from anon, authenticated;
grant select on public.activity_log to authenticated;
grant select, insert, delete on public.activity_log to service_role;
create policy "super admin reads" on public.activity_log for select to authenticated using (public.is_super_admin());

-- ───────────── from the app: sign-in, visit, problem on the screen ─────────────
create or replace function public.log_activity(p_kind text, p_summary text default '', p_path text default null, p_device text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  me uuid := auth.uid();
  msg text := left(coalesce(p_summary, ''), 500);
  quiet interval := case p_kind when 'visit' then interval '30 minutes' when 'login' then interval '10 seconds' else interval '5 minutes' end;
begin
  if me is null or not exists (select 1 from public.profiles where id = me and active) then return; end if;
  if p_kind not in ('login', 'visit', 'warning', 'error') then raise exception 'bad kind'; end if;
  -- the same thing again within a short time is one line
  if exists (select 1 from public.activity_log where actor = me and at > now() - quiet
             and (kind = p_kind and (p_kind = 'visit' or summary = msg) or p_kind = 'visit' and kind = 'login')) then return; end if;
  -- a broken screen must not flood the log
  if (select count(*) from public.activity_log where actor = me and at > now() - interval '1 hour' and kind <> 'change') >= 60 then return; end if;
  insert into public.activity_log (actor, kind, summary, path, device)
  values (me, p_kind, msg, left(p_path, 200), left(p_device, 60));
  if p_kind = 'login' then delete from public.activity_log where at < now() - interval '180 days'; end if;
end $$;
revoke execute on function public.log_activity(text, text, text, text) from public, anon;
grant execute on function public.log_activity(text, text, text, text) to authenticated;

-- ───────────── per user: last sign-in, last seen, how much they do ─────────────
create or replace function public.activity_users()
returns table (id uuid, full_name text, role text, active boolean, last_sign_in_at timestamptz, last_seen_at timestamptz,
               days_30 bigint, changes_30 bigint, scored_30 bigint, problems_7 bigint)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.role, p.active, u.last_sign_in_at,
         greatest(u.last_sign_in_at, a.last_at, e.last_at),
         coalesce(d.days, 0), coalesce(a.changes, 0), coalesce(e.n, 0), coalesce(a.problems, 0)
    from public.profiles p
    join auth.users u on u.id = p.id
    left join lateral (
      select max(l.at) last_at,
             count(*) filter (where l.kind = 'change' and l.at > now() - interval '30 days') changes,
             count(*) filter (where l.kind in ('warning', 'error') and l.at > now() - interval '7 days') problems
        from public.activity_log l where l.actor = p.id) a on true
    left join lateral (
      select max(g.created_at) last_at, count(*) filter (where g.created_at > now() - interval '30 days') n
        from public.game_events g where g.created_by = p.id) e on true
    left join lateral (
      select count(distinct x.day) days from (
        select (l.at at time zone 'Asia/Ulaanbaatar')::date as day from public.activity_log l
         where l.actor = p.id and l.at > now() - interval '30 days'
        union all
        select (g.created_at at time zone 'Asia/Ulaanbaatar')::date from public.game_events g
         where g.created_by = p.id and g.created_at > now() - interval '30 days') x) d on true
   where public.is_super_admin()
   order by 6 desc nulls last;
$$;
revoke execute on function public.activity_users() from public, anon;
grant execute on function public.activity_users() to authenticated;
create index if not exists game_events_author_idx on public.game_events (created_by, created_at desc);

-- ───────────── data changes ─────────────
create or replace function public.log_change(p_summary text) returns void
language sql security definer set search_path = public as $$
  insert into public.activity_log (actor, kind, summary)
  values ((select id from public.profiles where id = auth.uid()), 'change', left(p_summary, 500));
$$;
create or replace function public.team_label(t uuid) returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select school || ' ' || age_group from public.teams where id = t), 'баг');
$$;
revoke execute on function public.log_change(text), public.team_label(uuid) from public, anon, authenticated;

create or replace function public.log_games() returns trigger
language plpgsql security definer set search_path = public as $$
declare g public.games := case when tg_op = 'DELETE' then old else new end; vs text;
begin
  vs := public.team_label(g.home_team_id) || ' – ' || public.team_label(g.away_team_id);
  if tg_op = 'INSERT' then perform public.log_change('Тоглолт нэмсэн: ' || vs);
  elsif tg_op = 'DELETE' then perform public.log_change('Тоглолт устгасан: ' || vs);
  else
    if new.status is distinct from old.status then
      perform public.log_change(case new.status when 'live' then 'Тоглолт эхэлсэн: ' when 'final' then 'Тоглолт дууссан: ' else 'Тоглолтыг эхлээгүй төлөвт буцаасан: ' end || vs);
    end if;
    if (new.starts_at, new.court) is distinct from (old.starts_at, old.court) then perform public.log_change('Тоглолтын цаг, талбай өөрчилсөн: ' || vs); end if;
    if new.statistician_id is distinct from old.statistician_id then perform public.log_change('Статистикч оноолт өөрчилсөн: ' || vs); end if;
    if (new.stream_url, new.public_live) is distinct from (old.stream_url, old.public_live) then perform public.log_change('Шууд дамжуулалтын тохиргоо өөрчилсөн: ' || vs); end if;
  end if;
  return null;
exception when others then return null;
end $$;
create trigger games_log after insert or delete on public.games for each row execute function public.log_games();
-- the heartbeat and the clock update this table every few seconds: only these columns matter
create trigger games_log_update after update of status, starts_at, court, statistician_id, stream_url, public_live on public.games
  for each row when ((old.status, old.starts_at, old.court, old.statistician_id, old.stream_url, old.public_live)
    is distinct from (new.status, new.starts_at, new.court, new.statistician_id, new.stream_url, new.public_live))
  execute function public.log_games();

create or replace function public.log_tournaments() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.log_change(case tg_op when 'INSERT' then 'Тэмцээн үүсгэсэн: ' when 'DELETE' then 'Тэмцээн устгасан: ' else 'Тэмцээн засварласан: ' end
    || case when tg_op = 'DELETE' then old.name else new.name end);
  return null;
exception when others then return null;
end $$;
create trigger tournaments_log after insert or update or delete on public.tournaments for each row execute function public.log_tournaments();

create or replace function public.log_corrections() returns trigger
language plpgsql security definer set search_path = public as $$
declare vs text;
begin
  select public.team_label(home_team_id) || ' – ' || public.team_label(away_team_id) into vs from public.games where id = new.game_id;
  if tg_table_name = 'game_events' then perform public.log_change('Статистик зассан: ' || vs || coalesce(' (' || new.reason || ')', ''));
  elsif tg_op = 'INSERT' then perform public.log_change('Засварын хүсэлт ирсэн: ' || vs);
  else perform public.log_change(case new.status when 'applied' then 'Засварын хүсэлтийг зөвшөөрсөн: ' else 'Засварын хүсэлтээс татгалзсан: ' end || vs); end if;
  return null;
exception when others then return null;
end $$;
create trigger game_events_log_adj after insert on public.game_events for each row when (new.type = 'adj') execute function public.log_corrections();
create trigger corrections_log_new after insert on public.correction_requests for each row execute function public.log_corrections();
create trigger corrections_log_answer after update of status on public.correction_requests for each row
  when (old.status is distinct from new.status and new.status <> 'pending') execute function public.log_corrections();

-- teams and children arrive many at a time: one line per statement
create or replace function public.log_teams() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; names text;
begin
  if tg_op = 'INSERT' then select count(*), min(school || ' ' || age_group) into n, names from added;
  elsif tg_op = 'DELETE' then select count(*), min(school || ' ' || age_group) into n, names from removed;
  else select count(*), min(a.school || ' ' || a.age_group) into n, names from added a join removed r using (id)
        where (a.coach_name, a.age_group, a.school_id) is distinct from (r.coach_name, r.age_group, r.school_id);
  end if;
  if n > 0 then
    perform public.log_change(case tg_op when 'INSERT' then 'Баг нэмсэн: ' when 'DELETE' then 'Баг устгасан: ' else 'Баг засварласан: ' end
      || case when n = 1 then names else n || ' баг' end);
  end if;
  return null;
exception when others then return null;
end $$;
create trigger teams_log_ins after insert on public.teams referencing new table as added for each statement execute function public.log_teams();
create trigger teams_log_del after delete on public.teams referencing old table as removed for each statement execute function public.log_teams();
create trigger teams_log_upd after update on public.teams referencing new table as added old table as removed for each statement execute function public.log_teams();

create or replace function public.log_players() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int; k int; t uuid;
begin
  if tg_op = 'INSERT' then select count(*), count(distinct team_id), min(team_id::text)::uuid into n, k, t from added;
  elsif tg_op = 'DELETE' then select count(*), count(distinct team_id), min(team_id::text)::uuid into n, k, t from removed;
  else select count(*), count(distinct a.team_id), min(a.team_id::text)::uuid into n, k, t from added a join removed r using (id)
        where (a.full_name, a.jersey, a.exam_passed, a.paid, a.team_id) is distinct from (r.full_name, r.jersey, r.exam_passed, r.paid, r.team_id);
  end if;
  if n > 0 then
    perform public.log_change(n || case tg_op when 'INSERT' then ' тамирчин нэмсэн: ' when 'DELETE' then ' тамирчин хассан: ' else ' тамирчны мэдээлэл зассан: ' end
      || case when k = 1 then public.team_label(t) else k || ' баг' end);
  end if;
  return null;
exception when others then return null;
end $$;
create trigger players_log_ins after insert on public.players referencing new table as added for each statement execute function public.log_players();
create trigger players_log_del after delete on public.players referencing old table as removed for each statement execute function public.log_players();
create trigger players_log_upd after update on public.players referencing new table as added old table as removed for each statement execute function public.log_players();

revoke execute on function public.log_games(), public.log_tournaments(), public.log_corrections(), public.log_teams(), public.log_players() from public, anon, authenticated;
