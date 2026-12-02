-- Demo data matching the design prototype: "Өвлийн аварга 2026", 12–14 Dec.
-- Run AFTER you have created at least one statistician user (Authentication → Users → Add user).
-- All games are assigned to the oldest statistician profile.

do $$
declare
  stat uuid := (select id from public.profiles where role = 'statistician' order by created_at limit 1);
  t uuid; dm uuid; ds uuid; sc10 uuid; sc45 uuid; sc18 uuid; sc3 uuid;
  h10 uuid; a45 uuid; s18 uuid; s3 uuid; u15a uuid; u15b uuid;
  g1 uuid; g2 uuid; g3 uuid;
begin
  if stat is null then raise exception 'Create a statistician user first'; end if;

  insert into public.districts (name) values ('Майнерс') returning id into dm;
  insert into public.districts (name) values ('Стэпп') returning id into ds;
  insert into public.schools (name, district_id, district) values ('10-р сургууль', dm, 'Майнерс') returning id into sc10;
  insert into public.schools (name, district_id, district) values ('18-р сургууль', dm, 'Майнерс') returning id into sc18;
  insert into public.schools (name, district_id, district) values ('45-р сургууль', ds, 'Стэпп') returning id into sc45;
  insert into public.schools (name, district_id, district) values ('3-р сургууль', ds, 'Стэпп') returning id into sc3;

  insert into public.tournaments (name, district, venue, starts_on, ends_on)
  values ('Өвлийн аварга 2026', 'Майнерс, Стэпп', 'Эрдэнэт спорт ордон', '2026-12-12', '2026-12-14') returning id into t;
  insert into public.tournament_districts (tournament_id, district_id) values (t, dm), (t, ds);

  insert into public.teams (school_id, school, district, age_group, coach_name) values (sc10, '10-р сургууль', 'Майнерс', 'U13B', 'Б. Батэрдэнэ') returning id into h10;
  insert into public.teams (school_id, school, district, age_group, coach_name) values (sc45, '45-р сургууль', 'Стэпп', 'U13B', 'Ганзориг') returning id into a45;
  insert into public.teams (school_id, school, district, age_group, coach_name) values (sc18, '18-р сургууль', 'Майнерс', 'U13B', 'Д. Отгонбаяр') returning id into s18;
  insert into public.teams (school_id, school, district, age_group, coach_name) values (sc3, '3-р сургууль', 'Стэпп', 'U13B', 'Энхжин') returning id into s3;
  insert into public.teams (school_id, school, district, age_group, coach_name) values (sc10, '10-р сургууль', 'Майнерс', 'U15B', 'Б. Батэрдэнэ') returning id into u15a;
  insert into public.teams (school_id, school, district, age_group, coach_name) values (sc18, '18-р сургууль', 'Майнерс', 'U15B', 'Д. Отгонбаяр') returning id into u15b;

  insert into public.players (team_id, full_name, jersey, paid) values
    (h10, 'Бат-Очир', 4, true), (h10, 'Тэмүүлэн', 5, true), (h10, 'Анар', 7, true), (h10, 'Билгүүн', 8, false),
    (h10, 'Есүй', 10, true), (h10, 'Золбоо', 11, true), (h10, 'Мөнх', 12, true), (h10, 'Тэнгис', 14, true),
    (a45, 'Ганбаатар', 3, true), (a45, 'Дөлгөөн', 6, true), (a45, 'Хулан', 9, true), (a45, 'Наран', 13, true),
    (a45, 'Сүх', 15, true), (a45, 'Төгөлдөр', 21, true), (a45, 'Ариун', 23, true), (a45, 'Эрхэм', 30, true),
    (u15a, 'Ганбат', 4, true), (u15a, 'Энхтөр', 6, true), (u15a, 'Билэгт', 7, true), (u15a, 'Хүслэн', 9, true),
    (u15a, 'Мандах', 11, true), (u15a, 'Нандин', 13, true), (u15a, 'Төмөр', 15, true),
    (u15b, 'Батзаяа', 3, true), (u15b, 'Сондор', 5, true), (u15b, 'Эрдэм', 8, true), (u15b, 'Гэгээ', 10, true),
    (u15b, 'Мишээл', 12, true), (u15b, 'Тэмүүжин', 14, true), (u15b, 'Цогт', 17, true);

  -- U13 14:00 — rosters from both coaches, first five are starters
  insert into public.games (tournament_id, home_team_id, away_team_id, starts_at, court, age_group, statistician_id)
  values (t, h10, a45, '2026-12-12 14:00+08', 'Талбай 1', 'U13B', stat) returning id into g1;
  insert into public.game_rosters (game_id, team_id, player_id, jersey, is_starter, source)
  select g1, p.team_id, p.id, p.jersey, row_number() over (partition by p.team_id order by p.jersey) <= 5, 'coach'
    from public.players p where p.team_id in (h10, a45);

  -- U9 15:30 — basic mode
  insert into public.games (tournament_id, home_team_id, away_team_id, starts_at, court, age_group, stat_mode, statistician_id)
  values (t, s3, s18, '2026-12-12 15:30+08', 'Талбай 2', 'U9G', 'basic', stat) returning id into g2;

  -- U15 17:00 — 18-р coach has not sent a roster yet
  insert into public.games (tournament_id, home_team_id, away_team_id, starts_at, court, age_group, statistician_id)
  values (t, u15a, u15b, '2026-12-12 17:00+08', 'Талбай 1', 'U15B', stat) returning id into g3;
  insert into public.game_rosters (game_id, team_id, player_id, jersey, is_starter, source)
  select g3, p.team_id, p.id, p.jersey, row_number() over (order by p.jersey) <= 5, 'coach'
    from public.players p where p.team_id = u15a;

  insert into public.correction_requests (game_id, player_id, kind, message, coach_name)
  select g1, p.id, 'Самбар', '3-р үед хамгаалалтын 2 самбар авсан, 1 гэж бүртгэгдсэн байх шиг байна.', 'Б. Батэрдэнэ'
    from public.players p where p.team_id = h10 and p.jersey = 4;
end $$;
