'use client';

import { useState } from 'react';
import Link from 'next/link';
import { mmss } from '@/lib/stats/box';
import { Check } from '../icons';
import type { ScreenProps } from './GameScreen';

/** Box score column headers and what each one means (shown as a tooltip on hover, tap or keyboard focus). */
const STAT_COLS: [string, string][] = [
  ['МИН', 'Талбай дээр тоглосон хугацаа (минут:секунд)'],
  ['ОН', 'Нийт оноо'],
  ['2О', '2 онооны шидэлт: орсон–оролдсон'],
  ['3О', '3 онооны шидэлт: орсон–оролдсон'],
  ['ЧШ', 'Чөлөөт шидэлт: орсон–оролдсон'],
  ['САМ', 'Самбар: довтолгоо + хамгаалалт'],
  ['ДАМ', 'Амжилттай дамжуулалт'],
  ['ТАС', 'Бөмбөг таслалт'],
  ['ХАА', 'Хаалт'],
  ['АЛГ', 'Бөмбөг алдалт'],
  ['АЛД', 'Хувийн алдаа (5 алдаа = тоглолтоос гарна)'],
];

export function FinalView({ g, setView }: ScreenProps) {
  const { game, players, requests } = g.bundle!;
  const state = g.state!;
  const [tab, setTab] = useState(0);
  const teams = [game.home, game.away];
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const lines = Object.values(state.players);
  const played = lines.filter((l) => l.seconds > 0 || l.pts > 0).length;
  const top = [...lines].sort((a, b) => b.pts - a.pts).slice(0, 3);
  const pendingReq = requests.filter((r) => r.status === 'pending').length;
  const final = game.status === 'final';

  return (
    <main className="screen">
      <div className="body wrap up" style={{ maxWidth: 820, alignItems: 'stretch', paddingTop: 40 }}>
        <div className="col" style={{ alignItems: 'center', textAlign: 'center' }}>
          <div style={{ width: 96, height: 96, borderRadius: '50%', background: 'var(--green)', display: 'flex', alignItems: 'center', justifyContent: 'center', animation: 'pop .6s both', color: '#fff' }}><Check size={50} /></div>
          <h1 className="title" style={{ fontSize: 28 }}>{final ? 'Тоглолт дууслаа' : 'Дуусгалт илгээгдэхийг хүлээж байна'}</h1>
        </div>
        <div className="card" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
          <strong>{game.home.school}</strong>
          <strong style={{ fontSize: 32 }}>{state.teams[game.home.id].pts} : {state.teams[game.away.id].pts}</strong>
          <strong style={{ textAlign: 'right' }}>{game.away.school}</strong>
        </div>
        <Link href={`/games/${game.id}/report`} className="btn dark press" style={{ alignSelf: 'center' }}>Албан ёсны статистик · PDF</Link>
        {final && <div className="note" style={{ background: 'var(--green-soft)', color: 'var(--green-ink)' }}>{played} тоглогчийн эцэг эхэд мэдэгдэл илгээхээр Grassroots руу дамжууллаа.</div>}
        {pendingReq > 0 && (
          <button className="note amber press row between" style={{ textAlign: 'left' }} onClick={() => setView('fix')}>
            <span>Дасгалжуулагчийн хүсэлт · {pendingReq}</span><span>Харах ›</span>
          </button>
        )}
        {game.statMode === 'full' && (
          <>
            <div className="card col" style={{ gap: 6 }}>
              <span className="label">ШИЛДЭГ ТОГЛОГЧИД</span>
              {top.map((l) => (
                <div key={l.playerId} className="row between">
                  <strong>#{byId[l.playerId]?.jersey} {byId[l.playerId]?.fullName}</strong>
                  <span className="muted">{l.pts} оноо · {l.reb} сам. · {Math.round(l.seconds / 60)} мин</span>
                </div>
              ))}
            </div>
            <div className="seg">
              {teams.map((t, i) => <button key={t.id} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>{t.school}</button>)}
            </div>
            <div className="tablebox">
              <table className="box">
                <thead><tr><th>Тоглогч</th>{STAT_COLS.map(([k, tip]) => <th key={k}><abbr className="tip" data-tip={tip} tabIndex={0}>{k}<span className="sr-only"> — {tip}</span></abbr></th>)}</tr></thead>
                <tbody>
                  {lines.filter((l) => l.teamId === teams[tab].id)
                    .sort((a, b) => (byId[a.playerId]?.jersey ?? 0) - (byId[b.playerId]?.jersey ?? 0))
                    .map((l) => (
                      <tr key={l.playerId}>
                        <td>#{byId[l.playerId]?.jersey} {byId[l.playerId]?.fullName}</td>
                        <td>{mmss(l.seconds)}</td><td style={{ fontWeight: 800 }}>{l.pts}</td><td>{l.fgm2}</td><td>{l.fgm3}</td><td>{l.ftm}</td>
                        <td>{l.reb}</td><td>{l.as}</td><td>{l.st}</td><td>{l.bl}</td><td>{l.to}</td><td>{l.pf}</td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <div className="bottombar">
        <div className="wrap grid2">
          <button className="btn ghost press" onClick={() => setView('fix')}>Засвар хийх</button>
          <Link href="/" className="btn dark press">Тоглолтууд</Link>
        </div>
      </div>
    </main>
  );
}
