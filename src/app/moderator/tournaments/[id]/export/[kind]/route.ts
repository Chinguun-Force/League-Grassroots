// CSV export of a tournament's results: /moderator/tournaments/<id>/export/{standings|games|players}
import { NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase/server';
import { currentProfile } from '@/lib/auth';
import { loadResults, toCsv } from '@/lib/league/results';
import { fmtDateTime } from '@/lib/format';

const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'Явагдаж байна', final: 'Дууссан' };
const mins = (s: number) => (s / 60).toFixed(1);

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const me = await currentProfile();
  if (!me || !me.active || (me.role !== 'moderator' && me.role !== 'super_admin')) {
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
    csv = toCsv(['Ангилал', 'Баг', '№', 'Тамирчин', 'Тоглолт', 'Минут', 'Оноо', '2 оноо', '3 оноо', 'Чөлөөт', 'Самбар', 'Дамжуулалт', 'Таслалт', 'Хаалт', 'Алдагдал', 'Алдаа'],
      r.players.map((p) => [p.ageGroup, p.school, p.jersey, p.name, p.games, mins(p.seconds), p.pts, p.fg2, p.fg3, p.ft, p.reb, p.ast, p.stl, p.blk, p.tov, p.pf]));
  } else {
    return NextResponse.json({ error: 'standings, games, players' }, { status: 404 });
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
