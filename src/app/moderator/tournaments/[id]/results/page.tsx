import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { requireModerator } from '@/lib/auth';
import { loadResults, WIN_POINTS, LOSS_POINTS } from '@/lib/league/results';
import { categoryLabel } from '@/lib/league/categories';
import { fmtDayTime } from '@/lib/format';

type P = Promise<{ id: string }>;
const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'Явагдаж байна', final: 'Дууссан' };
const mins = (s: number) => Math.round(s / 60);

export default async function ResultsPage({ params }: { params: P }) {
  await requireModerator();
  const { id } = await params;
  const db = await supabaseServer();
  const { data: t } = await db.from('tournaments').select('id, name, venue').eq('id', id).maybeSingle();
  if (!t) notFound();
  const r = await loadResults(db, id);
  const ex = (kind: string) => `/moderator/tournaments/${id}/export/${kind}`;
  const cats = [...new Set(r.games.map((g) => g.ageGroup))];

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="col" style={{ gap: 4 }}>
        <Link href={`/moderator/tournaments/${id}`} className="muted" style={{ fontWeight: 700 }}>← {t.name}</Link>
        <h1 className="title" style={{ fontSize: 28 }}>Дүн, байр эзлэлт</h1>
        <span className="muted">Хожил {WIN_POINTS} оноо, хожигдол {LOSS_POINTS} оноо (FIBA). Зөвхөн дууссан тоглолт тооцогдоно. Тэнцвэл оноо → зөрүү → авсан оноо.</span>
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <a className="btn dark small press" href={ex('standings')} download>⬇ Байр эзлэлт (Excel/CSV)</a>
        <a className="btn ghost small press" href={ex('games')} download>⬇ Тоглолтын дүн</a>
        <a className="btn ghost small press" href={ex('players')} download>⬇ Тамирчдын статистик</a>
      </div>

      {!r.games.length && <div className="note">Энэ тэмцээнд тоглолт алга.</div>}

      {cats.map((ag) => {
        const st = r.standings.find((s) => s.ageGroup === ag)?.rows ?? [];
        const games = r.games.filter((g) => g.ageGroup === ag);
        const top = r.players.filter((p) => p.ageGroup === ag).slice(0, 5);
        return (
          <section key={ag} className="card col" style={{ gap: 12 }}>
            <strong style={{ fontSize: 19 }}>{ag} · {categoryLabel(ag)}</strong>
            <div className="tablebox">
              <table className="box">
                <thead><tr><th>#</th><th>Баг</th><th>Т</th><th>Х</th><th>Хж</th><th>Авсан</th><th>Алдсан</th><th>±</th><th>Оноо</th></tr></thead>
                <tbody>
                  {st.map((x, i) => (
                    <tr key={x.teamId}>
                      <td>{i + 1}</td><td style={{ fontWeight: 800 }}>{x.school}</td><td>{x.played}</td><td>{x.won}</td><td>{x.lost}</td>
                      <td>{x.pointsFor}</td><td>{x.pointsAgainst}</td><td>{x.diff > 0 ? `+${x.diff}` : x.diff}</td><td style={{ fontWeight: 800 }}>{x.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <span className="label">ТОГЛОЛТУУД</span>
            <div className="col" style={{ gap: 6 }}>
              {games.map((g) => (
                <div key={g.id} className="row between" style={{ gap: 10, flexWrap: 'wrap' }}>
                  <span className="muted" style={{ minWidth: 90 }}>{fmtDayTime(g.startsAt)}</span>
                  <span style={{ flex: 1, fontWeight: 700 }}>
                    {g.home.school} <strong style={{ fontSize: 17 }}>{g.home.pts} : {g.away.pts}</strong> {g.away.school}
                  </span>
                  <span className={`tag ${g.status === 'live' ? 'live' : g.status === 'final' ? 'done' : 'soon'}`}>{STATUS[g.status]}</span>
                </div>
              ))}
            </div>
            {!!top.length && (
              <>
                <span className="label">ШИЛДЭГ ОНОО ЦУГЛУУЛАГЧИД</span>
                <div className="tablebox">
                  <table className="box">
                    <thead><tr><th>Тамирчин</th><th>Баг</th><th>Т</th><th>Мин</th><th>Оноо</th><th>Самбар</th><th>Дамж.</th><th>Тасл.</th></tr></thead>
                    <tbody>
                      {top.map((p) => (
                        <tr key={p.playerId}>
                          <td style={{ fontWeight: 800 }}>{p.jersey != null ? `#${p.jersey} ` : ''}{p.name}</td><td>{p.school}</td>
                          <td>{p.games}</td><td>{mins(p.seconds)}</td><td style={{ fontWeight: 800 }}>{p.pts}</td><td>{p.reb}</td><td>{p.ast}</td><td>{p.stl}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
