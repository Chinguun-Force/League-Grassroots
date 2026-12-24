'use client';

import { useMemo, useState } from 'react';
import { data } from '@/lib/data';
import { MAX_TEAM_SIZE } from '@/lib/league/categories';
import type { RosterEntry, Team } from '@/lib/types';
import { Star } from '../icons';
import { TopBar, type ScreenProps } from './GameScreen';
import { CourtBoard } from './CourtBoard';
import { PlayerEditSheet } from './PlayerEditSheet';
import type { Player } from '@/lib/types';

export function Lineup({ g, setView, flash }: ScreenProps) {
  const { game, players, roster } = g.bundle!;
  const [picks, setPicks] = useState<Record<string, string[]>>({}); // teamId → starter ids chosen by statistician
  const [reminded, setReminded] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false); // tap a player to fix name / number
  const [editP, setEditP] = useState<Player | null>(null);
  const basic = game.statMode === 'basic';

  const teams = [game.home, game.away];
  const info = useMemo(() => teams.map((t) => {
    const fromCoach = roster.filter((r) => r.teamId === t.id && r.source === 'coach');
    const mine = roster.filter((r) => r.teamId === t.id && r.source === 'statistician');
    const entries = fromCoach.length ? fromCoach : mine;
    const starters = picks[t.id] ?? entries.filter((r) => r.isStarter).map((r) => r.playerId);
    const pool = fromCoach.length
      ? fromCoach.map((r) => r.playerId)
      : players.filter((p) => p.teamId === t.id && p.examPassed).map((p) => p.id);
    return { team: t, coachSent: fromCoach.length > 0, starters, pool };
  }), [roster, players, picks]);

  const ready = basic || info.every((i) => i.starters.length === 5);

  const toggle = (t: Team, pid: string, current: string[]) => {
    const has = current.includes(pid);
    if (!has && current.length >= 5) { flash('Гарааны 5 л сонгоно', '#3C4E69'); return; }
    setPicks((p) => ({ ...p, [t.id]: has ? current.filter((x) => x !== pid) : [...current, pid] }));
  };

  async function start() {
    setBusy(true);
    try {
      // save starters the statistician chose
      let newRoster: RosterEntry[] = roster;
      for (const i of info) {
        if (i.coachSent || basic) continue;
        const entries: RosterEntry[] = i.pool.map((pid) => ({
          playerId: pid, teamId: i.team.id, jersey: players.find((p) => p.id === pid)?.jersey ?? null,
          isStarter: i.starters.includes(pid), source: 'statistician',
        }));
        await data().saveStarters(game.id, i.team.id, entries);
        newRoster = [...newRoster.filter((r) => !(r.teamId === i.team.id && r.source === 'statistician')), ...entries];
      }
      g.setBundle({ ...g.bundle!, roster: newRoster, game: { ...game, status: 'live' } });
      await data().setGameStatus(game.id, 'live', g.deviceId());
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('locked')) { flash('Өөр төхөөрөмж энэ тоглолтыг бүртгэж байна', '#B42318'); setBusy(false); return; }
      flash('Сүлжээ тасарсан — бүртгэл төхөөрөмж дээр үргэлжилнэ', '#3C4E69');
    }
    if (!g.state!.started) {
      g.setPeriod(1, game.periodSeconds);
      await g.record({ type: 'period_start', period: 1, clock: game.periodSeconds });
    }
    setBusy(false);
    setView('live');
  }

  return (
    <main className="screen">
      <TopBar kicker={`${game.ageGroup} · ${game.court ?? ''}`} title="Бүрэлдэхүүн ба гарааны 5" />
      <div className="body wrap" style={{ maxWidth: 980 }}>
        {basic && <div className="note amber">{game.ageGroup}: зөвхөн багийн оноо болон хэн тоглосныг бүртгэнэ. Гарааны 5 шаардлагагүй.</div>}
        {!basic && (
          <CourtBoard
            players={players}
            teams={[0, 1].map((k) => ({ name: info[k].team.school, color: k === 0 ? '#10294A' : '#B4501A', starters: info[k].starters, locked: info[k].coachSent })) as never}
            onRemove={(side, pid) => toggle(info[side].team, pid, info[side].starters)}
          />
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12, alignItems: 'start' }}>
          {info.map((i) => (
            <section key={i.team.id} className="card col" aria-label={i.team.school}>
              <div className="row between">
                <strong>{i.team.school} · {i.team.ageGroup}</strong>
                <button className={`btn small press ${editing ? 'primary' : 'ghost'}`} style={{ marginLeft: 'auto', marginRight: 8 }}
                  aria-pressed={editing} onClick={() => setEditing((v) => !v)}>{editing ? 'Болсон' : 'Нэр, дугаар засах'}</button>
                <span className={`tag ${i.coachSent ? 'done' : i.starters.length === 5 ? 'soon' : 'warn'}`}>
                  {i.coachSent ? 'Дасгалжуулагч илгээсэн' : i.starters.length === 5 ? 'Та сонгосон' : 'Илгээгээгүй'}
                </span>
              </div>
              {!i.coachSent && !basic && (
                <div className="note warn col" style={{ gap: 8 }}>
                  <span>Дасгалжуулагч {i.team.coachName ?? ''} бүрэлдэхүүнээ илгээгээгүй. Сануулах эсвэл гарааны 5-ыг өөрөө одоор сонгоно уу.</span>
                  <button className="btn danger small press" disabled={reminded[i.team.id]} onClick={async () => {
                    try { await data().remindCoach(game.id, i.team.id); setReminded((r) => ({ ...r, [i.team.id]: true })); flash('Сануулга илгээлээ', '#1E7A46'); }
                    catch { flash('Илгээж чадсангүй', '#B42318'); }
                  }}>{reminded[i.team.id] ? 'Сануулга илгээсэн ✓' : 'Дасгалжуулагчид сануулах'}</button>
                </div>
              )}
              {i.pool.length > MAX_TEAM_SIZE && (
                <div className="note amber">Энэ багт {i.pool.length} хүүхэд байна — нэг баг хамгийн ихдээ {MAX_TEAM_SIZE}. Модератор эсвэл Grassroots дээр шалгуулна уу.</div>
              )}
              <div className="lineup-list">
              {i.pool.map((pid) => {
                const p = players.find((x) => x.id === pid);
                if (!p) return null;
                const st = i.starters.includes(pid);
                return (
                  <button key={pid} className="press row" disabled={!editing && (i.coachSent || basic)}
                    onClick={() => (editing ? setEditP(p) : toggle(i.team, pid, i.starters))}
                    aria-pressed={editing ? undefined : st} aria-label={editing ? `${p.fullName} засах` : `${p.fullName}${st ? ', гарааны 5' : ''}`}
                    style={{ borderRadius: 12, padding: '8px 10px', textAlign: 'left', border: `2px solid ${st ? 'var(--orange)' : 'var(--bg)'}`, background: st ? '#FFF1E6' : 'var(--bg)' }}>
                    <span style={{ width: 40, fontWeight: 800 }}>#{p.jersey ?? '–'}</span>
                    <span style={{ flex: 1, fontWeight: 700 }}>{p.fullName}{!p.paid && <small style={{ color: 'var(--amber-ink)' }}> · төлбөр дутуу</small>}</span>
                    {editing ? <span className="muted" style={{ fontSize: 13, fontWeight: 700 }}>Засах ›</span> : <Star on={st} />}
                  </button>
                );
              })}
              </div>
            </section>
          ))}
        </div>
      </div>
      {editP && (
        <PlayerEditSheet player={editP} onClose={() => setEditP(null)} onSaved={(np) => {
          g.setBundle((b) => b && ({
            ...b,
            players: b.players.map((x) => (x.id === np.id ? np : x)),
            roster: b.roster.map((r) => (r.playerId === np.id ? { ...r, jersey: np.jersey } : r)),
          }));
          setEditP(null);
          flash('Хадгаллаа', '#1E7A46');
        }} />
      )}
      <div className="bottombar">
        <div className="wrap col" style={{ gap: 6 }}>
          <button className="btn primary press" disabled={!ready || busy} onClick={start} aria-busy={busy || undefined}>{busy && <span className="spin-sm" aria-hidden />}{busy ? 'Эхлүүлж байна…' : g.state!.started ? 'Бүртгэл рүү буцах' : 'Тоглолт эхлүүлэх'}</button>
          <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>
            {ready ? 'Эхлүүлэхэд гарааны 5 талбай дээр автоматаар бөглөгдөнө.' : 'Хоёр багт гарааны 5 хэрэгтэй.'}
          </span>
        </div>
      </div>
    </main>
  );
}
