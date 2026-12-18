// Official game statistics (FIBA-style box score), one A4 page per game, printable to PDF.
// Statisticians see their own games, moderators every game (row-level security decides).
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { currentProfile } from '@/lib/auth';
import { eventFromRow } from '@/lib/data/rows';
import { gameReport, made, pct, shooting } from '@/lib/stats/report';
import { mmss, type PlayerLine } from '@/lib/stats/box';
import { categoryLabel } from '@/lib/league/categories';
import { fmtDateTime } from '@/lib/format';
import { PrintButton } from '@/components/PrintButton';
import type { RosterEntry } from '@/lib/types';

export const metadata = { title: 'Албан ёсны статистик · Grassroots League' };

type P = Promise<{ id: string }>;
const LEGEND: [string, string][] = [
  ['*', 'Гарааны тоглогч'], ['Мин', 'Тоглосон хугацаа'], ['ТШ', 'Талбайн шидэлт (2+3 оноо)'], ['2О / 3О', '2 / 3 онооны шидэлт'],
  ['ЧШ', 'Чөлөөт шидэлт'], ['О/Ш', 'Орсон / шидсэн'], ['Дов / Хам', 'Довтолгооны / хамгаалалтын самбар'], ['Нийт', 'Нийт самбар'],
  ['Дам', 'Ассист (дамжуулалт)'], ['Алг', 'Бөмбөг алдалт'], ['Тас', 'Бөмбөг таслалт'], ['Хаа', 'Хаалт'], ['Алд', 'Хувийн алдаа'],
  ['+/-', 'Талбай дээр байх үеийн онооны зөрүү'], ['Он', 'Оноо'], ['Тоглоогүй', 'Бүрэлдэхүүнд байсан ч тоглоогүй'],
];

export default async function GameReportPage({ params }: { params: P }) {
  const me = await currentProfile();
  if (!me || !me.active) redirect('/login');
  const { id } = await params;
  const db = await supabaseServer();
  const { data: g } = await db.from('games')
    .select('id, starts_at, court, age_group, periods, period_seconds, status, home_team_id, away_team_id, tournament:tournaments(name, venue), home:teams!games_home_team_id_fkey(id, school, coach_name), away:teams!games_away_team_id_fkey(id, school, coach_name)')
    .eq('id', id).maybeSingle();
  if (!g) notFound();
  const [{ data: players }, { data: rosterRows }, { data: eventRows }] = await Promise.all([
    db.from('players').select('id, team_id, full_name, jersey').in('team_id', [g.home_team_id, g.away_team_id]),
    db.from('game_rosters').select('*').eq('game_id', id),
    db.from('game_events').select('*').eq('game_id', id).order('client_seq').order('id').range(0, 9999),
  ]);
  const roster: RosterEntry[] = (rosterRows ?? []).map((r) => ({ playerId: r.player_id, teamId: r.team_id, jersey: r.jersey, isStarter: r.is_starter, source: r.source }));
  const r = gameReport((eventRows ?? []).map(eventFromRow), roster, [g.home_team_id, g.away_team_id], g.period_seconds, g.periods);
  const byId = new Map((players ?? []).map((p) => [p.id, p]));
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const home = g.home as any, away = g.away as any, tour = g.tournament as any;
  const teams = [home, away];
  const jerseyOf = (pid: string) => roster.find((x) => x.playerId === pid)?.jersey ?? byId.get(pid)?.jersey ?? null;
  const back = me.role === 'statistician' ? `/games/${id}` : '/moderator';

  const teamTable = (t: any) => {
    const ids = new Set<string>([...roster.filter((x) => x.teamId === t.id).map((x) => x.playerId), ...Object.values(r.state.players).filter((l) => l.teamId === t.id).map((l) => l.playerId)]);
    const lines = [...ids].map((pid) => r.state.players[pid]).filter(Boolean) as PlayerLine[];
    lines.sort((a, b) => (jerseyOf(a.playerId) ?? 999) - (jerseyOf(b.playerId) ?? 999));
    const sum = (k: keyof PlayerLine) => lines.reduce((s, l) => s + (l[k] as number), 0);
    const tot = { p2: sum('p2'), m2: sum('m2'), p3: sum('p3'), m3: sum('m3'), p1: sum('p1'), m1: sum('m1') };
    const ts = shooting(tot);
    const tr = r.teams[t.id];
    return (
      <section className="rep-team" key={t.id}>
        <h2>{t.school}</h2>
        <table className="rep">
          <thead>
            <tr><th rowSpan={2}>№</th><th rowSpan={2} className="nm">Нэр</th><th rowSpan={2}>Мин</th>
              <th colSpan={2}>ТШ</th><th colSpan={2}>2О</th><th colSpan={2}>3О</th><th colSpan={2}>ЧШ</th>
              <th colSpan={3}>Самбар</th><th rowSpan={2}>Дам</th><th rowSpan={2}>Алг</th><th rowSpan={2}>Тас</th><th rowSpan={2}>Хаа</th><th rowSpan={2}>Алд</th><th rowSpan={2}>+/-</th><th rowSpan={2}>Он</th></tr>
            <tr><th>О/Ш</th><th>%</th><th>О/Ш</th><th>%</th><th>О/Ш</th><th>%</th><th>О/Ш</th><th>%</th><th>Дов</th><th>Хам</th><th>Нийт</th></tr>
          </thead>
          <tbody>
            {lines.map((l) => {
              const s = shooting(l);
              const dnp = l.seconds === 0 && l.pts + l.reb + l.as + l.st + l.bl + l.to + l.pf + s.fga + s.fta === 0;
              const pm = r.plusMinus[l.playerId] ?? 0;
              return (
                <tr key={l.playerId}>
                  <td>{r.starters.has(l.playerId) ? '*' : ''}{jerseyOf(l.playerId) ?? '–'}</td>
                  <td className="nm">{byId.get(l.playerId)?.full_name ?? '—'}</td>
                  {dnp ? <td colSpan={19} className="dnp">Тоглоогүй</td> : (
                    <>
                      <td>{mmss(l.seconds)}</td>
                      <td>{made(s.fgm, s.fga)}</td><td>{pct(s.fgm, s.fga)}</td>
                      <td>{made(l.p2, s.p2a)}</td><td>{pct(l.p2, s.p2a)}</td>
                      <td>{made(l.p3, s.p3a)}</td><td>{pct(l.p3, s.p3a)}</td>
                      <td>{made(l.p1, s.fta)}</td><td>{pct(l.p1, s.fta)}</td>
                      <td>{l.or}</td><td>{l.dr}</td><td>{l.reb}</td><td>{l.as}</td><td>{l.to}</td><td>{l.st}</td><td>{l.bl}</td><td>{l.pf}</td>
                      <td>{pm > 0 ? `+${pm}` : pm}</td><td className="b">{l.pts}</td>
                    </>
                  )}
                </tr>
              );
            })}
            <tr className="teamrow"><td /><td className="nm">Баг / Дасгалжуулагч{t.coach_name ? ` · ${t.coach_name}` : ''}</td><td colSpan={9} /><td colSpan={3}>{tr.teamRebounds ? `Багийн самбар ${tr.teamRebounds}` : ''}</td><td colSpan={7} /></tr>
            <tr className="totals">
              <td /><td className="nm">Нийт</td><td>{mmss(sum('seconds'))}</td>
              <td>{made(ts.fgm, ts.fga)}</td><td>{pct(ts.fgm, ts.fga)}</td>
              <td>{made(tot.p2, ts.p2a)}</td><td>{pct(tot.p2, ts.p2a)}</td>
              <td>{made(tot.p3, ts.p3a)}</td><td>{pct(tot.p3, ts.p3a)}</td>
              <td>{made(tot.p1, ts.fta)}</td><td>{pct(tot.p1, ts.fta)}</td>
              <td>{sum('or')}</td><td>{sum('dr')}</td><td>{sum('reb') + tr.teamRebounds}</td><td>{sum('as')}</td><td>{sum('to')}</td><td>{sum('st')}</td><td>{sum('bl')}</td><td>{sum('pf')}</td>
              <td /><td className="b">{tr.pts}</td>
            </tr>
          </tbody>
        </table>
      </section>
    );
  };

  const periodLabel = (i: number) => (i < g.periods ? `${i + 1}-р үе` : `Нэмэлт ${i - g.periods + 1}`);
  const hm = r.teams[home.id], aw = r.teams[away.id];
  const extras: [string, string | number, string | number][] = [
    ['Алдагдлаас авсан оноо', hm.pointsOffTurnovers, aw.pointsOffTurnovers],
    ['Будаг дотроос авсан оноо', hm.pointsInPaint, aw.pointsInPaint],
    ['Хурдан довтолгооны оноо', hm.fastBreakPts, aw.fastBreakPts],
    ['Сэлгээнээс авсан оноо', hm.benchPts, aw.benchPts],
    ['Хоёр дахь боломжийн оноо (довтолгооны самбарын дараа)', hm.secondChancePts, aw.secondChancePts],
    ['Хамгийн их тэргүүлсэн зөрүү', hm.biggestLead, aw.biggestLead],
    ['Хамгийн урт цуврал оноо', hm.biggestRun, aw.biggestRun],
    ['Тэргүүлсэн хугацаа', mmss(hm.timeLeading), mmss(aw.timeLeading)],
  ];

  return (
    <main className="report-page">
      <div className="noprint rep-bar">
        <Link href={back} className="btn ghost small press">← Буцах</Link>
        <PrintButton />
      </div>
      <article className="report">
        <header className="rep-head">
          <div className="col" style={{ gap: 2 }}>
            <span className="rep-small">{tour?.name ?? 'Grassroots League'}</span>
            <span className="rep-small">{g.age_group} · {categoryLabel(g.age_group)}{g.court ? ` · ${g.court}` : ''}{tour?.venue ? ` · ${tour.venue}` : ''}</span>
            <span className="rep-small">{fmtDateTime(g.starts_at)}</span>
          </div>
          <div className="rep-title">
            <span>АЛБАН ЁСНЫ СТАТИСТИК</span>
            <strong>{home.school} <b>{hm.pts} – {aw.pts}</b> {away.school}</strong>
            {g.status !== 'final' && <em>Тоглолт дуусаагүй · урьдчилсан дүн</em>}
          </div>
        </header>

        <table className="rep periods">
          <thead><tr><th className="nm">Баг</th>{Array.from({ length: r.periods }, (_, i) => <th key={i}>{periodLabel(i)}</th>)}<th>Нийт</th></tr></thead>
          <tbody>
            {teams.map((t) => (
              <tr key={t.id}><td className="nm">{t.school}</td>{r.teams[t.id].periodPts.map((p, i) => <td key={i}>{p}</td>)}<td className="b">{r.teams[t.id].pts}</td></tr>
            ))}
          </tbody>
        </table>

        {teams.map(teamTable)}

        <section className="rep-extra">
          <table className="rep">
            <thead><tr><th className="nm">Үзүүлэлт</th><th>{home.school}</th><th>{away.school}</th></tr></thead>
            <tbody>
              {extras.map(([label, a, b]) => <tr key={label}><td className="nm">{label}</td><td>{a}</td><td>{b}</td></tr>)}
              <tr><td className="nm">Тэргүүлэл солигдсон</td><td colSpan={2}>{r.leadChanges}</td></tr>
              <tr><td className="nm">Тэнцсэн</td><td colSpan={2}>{r.timesTied}</td></tr>
            </tbody>
          </table>
          <dl className="legend">
            {LEGEND.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>
        </section>
        <footer className="rep-small rep-foot">Grassroots League · league.grassroots.mn · Статистикийг тоглолтын үеэр бүртгэсэн үйлдлүүдээс автоматаар тооцоолов.</footer>
      </article>
    </main>
  );
}
