import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { loadResults, WIN_POINTS, LOSS_POINTS, LEADER_STATS, leaders, perGame, pctOf } from '@/lib/league/results';
import { categoryLabel } from '@/lib/league/categories';
import { fmtDayTime } from '@/lib/format';

type P = Promise<{ id: string }>;
const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'Явагдаж байна', final: 'Дууссан' };

export default async function ResultsPage({ params }: { params: P }) {
  await requireRole('moderator', 'statistician');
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
        <a className="btn ghost small press" href={ex('players')} download>⬇ Тамирчдын статистик, дундаж</a>
        <a className="btn ghost small press" href={ex('leaders')} download>⬇ Шилдэгүүд</a>
      </div>

      {!r.games.length && <div className="note">Энэ тэмцээнд тоглолт алга.</div>}

      {cats.map((ag) => {
        const st = r.standings.find((s) => s.ageGroup === ag)?.rows ?? [];
        const games = r.games.filter((g) => g.ageGroup === ag);
        const ps = r.players.filter((p) => p.ageGroup === ag);
        const byAvg = [...ps].sort((a, b) => perGame(b.pts, b.games) - perGame(a.pts, a.games) || b.pts - a.pts);
        return (
          <section key={ag} className="card col" style={{ gap: 12 }}>
            <strong style={{ fontSize: 19 }}>{categoryLabel(ag)}</strong>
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
                  {g.status !== 'scheduled' && <Link href={`/games/${g.id}/report`} className="btn ghost small press">Статистик · PDF</Link>}
                </div>
              ))}
            </div>
            {!!ps.length && (
              <>
                <span className="label">ШИЛДЭГҮҮД · ТОГЛОЛТЫН ДУНДАЖ</span>
                <div className="leaders">
                  {LEADER_STATS.map((st) => (
                    <div key={st.key} className="lboard">
                      <strong>{st.label}</strong>
                      <ol>
                        {leaders(ps, st.key).map((p) => (
                          <li key={p.playerId}>
                            <span className="nm">{p.jersey != null ? `#${p.jersey} ` : ''}{p.name}<small>{p.school}</small></span>
                            <b>{perGame(p[st.key], p.games).toFixed(1)}</b>
                          </li>
                        ))}
                        {!leaders(ps, st.key).length && <li className="muted">—</li>}
                      </ol>
                    </div>
                  ))}
                </div>
                <details className="avgs">
                  <summary>Бүх тамирчдын дундаж үзүүлэлт · {ps.length}</summary>
                  <div className="tablebox">
                    <table className="box">
                      <thead><tr><th>Тамирчин</th><th>Баг</th><th>Т</th><th>Мин</th><th>Оноо</th><th>Самбар</th><th>Ассист</th><th>Тасл.</th><th>Хаалт</th><th>Алг.</th><th>Алд.</th><th>ТШ%</th><th>3О%</th><th>ЧШ%</th></tr></thead>
                      <tbody>
                        {byAvg.map((p) => (
                          <tr key={p.playerId}>
                            <td style={{ fontWeight: 800 }}>{p.jersey != null ? `#${p.jersey} ` : ''}{p.name}</td><td>{p.school}</td><td>{p.games}</td>
                            <td>{perGame(p.seconds / 60, p.games).toFixed(1)}</td><td style={{ fontWeight: 800 }}>{perGame(p.pts, p.games).toFixed(1)}</td>
                            <td>{perGame(p.reb, p.games).toFixed(1)}</td><td>{perGame(p.ast, p.games).toFixed(1)}</td><td>{perGame(p.stl, p.games).toFixed(1)}</td>
                            <td>{perGame(p.blk, p.games).toFixed(1)}</td><td>{perGame(p.tov, p.games).toFixed(1)}</td><td>{perGame(p.pf, p.games).toFixed(1)}</td>
                            <td>{pctOf(p.fgm, p.fga) ?? '–'}</td><td>{pctOf(p.tpm, p.tpa) ?? '–'}</td><td>{pctOf(p.ftm, p.fta) ?? '–'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
