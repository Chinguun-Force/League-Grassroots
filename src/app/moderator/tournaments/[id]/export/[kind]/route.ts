// CSV export of a tournament's results: /moderator/tournaments/<id>/export/{standings|games|players}
import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { currentProfile } from '@/lib/auth';
import { loadResults, toCsv, perGame, pctOf, leaders, LEADER_STATS } from '@/lib/league/results';
import { fmtDateTime } from '@/lib/format';

const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'Явагдаж байна', final: 'Дууссан' };
const mins = (s: number) => (s / 60).toFixed(1);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const me = await currentProfile();
  if (!me || !me.active || (me.role !== 'moderator' && me.role !== 'super_admin' && me.role !== 'statistician')) {
    return NextResponse.json({ error: 'Эрх хүрэхгүй' }, { status: 403 });
  }
  const db = await supabaseServer();
  const { data: t } = await db.from('tournaments').select('name').eq('id', id).maybeSingle();
  if (!t) return NextResponse.json({ error: 'Тэмцээн олдсонгүй' }, { status: 404 });
  const r = await loadResults(db, id);

  let csv: string;
  if (kind === 'standings') {
    csv = toCsv(['Ангилал', 'Байр', 'Баг', 'Тоглосон', 'Хожсон', 'Хожигдсон', 'Тэнцсэн', 'Авсан оноо', 'Алдсан оноо', 'Зөрүү', 'Байрын оноо'],
      r.standings.flatMap((s) => s.rows.map((x, i) => [s.ageGroup, i + 1, x.school, x.played, x.won, x.lost, x.drawn, x.pointsFor, x.pointsAgainst, x.diff, x.points])));
  } else if (kind === 'games') {
    csv = toCsv(['Огноо', 'Ангилал', 'Талбай', 'Баг 1', 'Оноо 1', 'Оноо 2', 'Баг 2', 'Төлөв'],
      r.games.map((g) => [fmtDateTime(g.startsAt), g.ageGroup, g.court, g.home.school, g.home.pts, g.away.pts, g.away.school, STATUS[g.status] ?? g.status]));
  } else if (kind === 'players') {
    csv = toCsv(['Ангилал', 'Баг', '№', 'Тамирчин', 'Тоглолт', 'Минут', 'Оноо', '2 оноо', '3 оноо', 'Чөлөөт', 'Самбар дов.', 'Самбар хам.', 'Самбар', 'Ассист', 'Таслалт', 'Хаалт', 'Алдагдал', 'Алдаа',
      'Дундаж минут', 'Дундаж оноо', 'Дундаж самбар', 'Дундаж ассист', 'Дундаж таслалт', 'Дундаж хаалт', 'Дундаж алдагдал', 'Талбайн шидэлт %', '3 оноо %', 'Чөлөөт %'],
      r.players.map((p) => [p.ageGroup, p.school, p.jersey, p.name, p.games, mins(p.seconds), p.pts, p.fg2, p.fg3, p.ft, p.or, p.dr, p.reb, p.ast, p.stl, p.blk, p.tov, p.pf,
        perGame(p.seconds / 60, p.games), perGame(p.pts, p.games), perGame(p.reb, p.games), perGame(p.ast, p.games), perGame(p.stl, p.games), perGame(p.blk, p.games), perGame(p.tov, p.games),
        pctOf(p.fgm, p.fga), pctOf(p.tpm, p.tpa), pctOf(p.ftm, p.fta)]));
  } else if (kind === 'leaders') {
    csv = toCsv(['Ангилал', 'Үзүүлэлт', 'Байр', 'Тамирчин', '№', 'Баг', 'Тоглолт', 'Дундаж', 'Нийт'],
      [...new Set(r.players.map((p) => p.ageGroup))].flatMap((ag) => LEADER_STATS.flatMap((st) =>
        leaders(r.players.filter((p) => p.ageGroup === ag), st.key).map((p, i) => [ag, st.label, i + 1, p.name, p.jersey, p.school, p.games, perGame(p[st.key], p.games), p[st.key]]))));
  } else {
    return NextResponse.json({ error: 'standings, games, players, leaders' }, { status: 404 });
  }
  const file = `${t.name}-${kind}.csv`;
  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${kind}.csv"; filename*=UTF-8''${encodeURIComponent(file)}`,
      'Cache-Control': 'no-store',
    },
  });
}
