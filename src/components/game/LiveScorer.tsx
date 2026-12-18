'use client';

import { useMemo, useState } from 'react';
import { data } from '@/lib/data';
import { LABELS, MADE, FOUL_OUT, TEAM_FOUL_BONUS, lastUndoable, mmss } from '@/lib/stats/box';
import type { PlayType, Player, Team } from '@/lib/types';
import { Back, Pause, Play, Swap, Undo, Warn } from '../icons';
import type { ScreenProps } from './GameScreen';
import type { ShotTag } from '@/lib/types';
import { CourtFloor, POS, slotStyle } from './LiveCourt';

const ORDER: PlayType[] = ['p2', 'p3', 'p1', 'm2', 'm3', 'm1', 'or', 'dr', 'as', 'st', 'bl', 'to', 'pf'];
const TEAM_COLORS = ['#10294A', '#B4501A'];

type Sel = { teamId: string; playerId: string } | null;

export function LiveScorer({ g, setView, flash }: ScreenProps) {
  const { game, players } = g.bundle!;
  const state = g.state!;
  const teams: Team[] = [game.home, game.away];
  const [sel, setSel] = useState<Sel>(null);
  const [subMode, setSubMode] = useState(false);
  const [subOut, setSubOut] = useState<Sel>(null);
  const [confirm, setConfirm] = useState<'end' | null>(null);
  const [finishing, setFinishing] = useState(false);
  // clock set by hand: seconds being edited, or null when the sheet is closed
  const [clockEdit, setClockEdit] = useState<number | null>(null);
  // a made 2/3 that may have been fouled (and-one): offered until the next action
  // the last made 2/3, offered until the next action: and-one, and tags for the official report (paint, fast break)
  const [andOne, setAndOne] = useState<{ teamId: string; playerId: string; pts: number; id: string; tags: ShotTag[] } | null>(null);
  const [andOneOpen, setAndOneOpen] = useState(false);
  const [fouler, setFouler] = useState<string | null>(null);
  // follow-up after a shot: a made 2/3 asks who passed (assist), a missed 2/3 asks who rebounded.
  // The players to pick light up on the court; either can be skipped.
  const [follow, setFollow] = useState<{ kind: 'assist' | 'rebound'; teamId: string; playerId: string } | null>(null);
  const basic = game.statMode === 'basic';
  const byId = useMemo(() => Object.fromEntries(players.map((p) => [p.id, p])), [players]);
  const name = (pid?: string | null) => {
    const p: Player | undefined = pid ? byId[pid] : undefined;
    return p ? `#${p.jersey ?? '–'} ${p.fullName}` : 'Баг';
  };

  const clock = g.clock;
  const lastPeriod = clock.period >= game.periods;
  const periodOver = !state.periodOpen;

  // players who must leave the court (5th foul)
  const mustSub = teams.flatMap((t) => state.teams[t.id].onCourt.filter((pid) => state.players[pid]?.fouledOut).map((pid) => ({ t, pid })));

  async function tap(type: PlayType, target: Sel) {
    if (!target) return;
    if (!state.periodOpen) { flash('Үе эхлээгүй байна', '#3C4E69'); return; }
    const fieldGoal = type === 'p2' || type === 'm2' || type === 'p3' || type === 'm3';
    // putback: a shot by the attacking team while its rebound is still open gives that player the offensive rebound
    if (fieldGoal && follow?.kind === 'rebound' && target.playerId && target.teamId === follow.teamId) {
      await g.record({ type: 'or', teamId: target.teamId, playerId: target.playerId });
    }
    const shot = await g.record({ type, teamId: target.teamId, playerId: target.playerId || null });
    setSel(null);
    const pts = MADE[type];
    setAndOne((type === 'p2' || type === 'p3') && target.playerId ? { teamId: target.teamId, playerId: target.playerId, pts: pts!, id: shot.id, tags: [] } : null);
    setFollow(fieldGoal && target.playerId
      ? { kind: pts ? 'assist' : 'rebound', teamId: target.teamId, playerId: target.playerId }
      : null);
    flash(`${pts ? `+${pts}` : type.startsWith('m') ? 'Алдсан' : LABELS[type]} · ${name(target.playerId)}`, pts ? '#1E7A46' : type.startsWith('m') ? '#912018' : '#10294A');
    if (type === 'pf' && target.playerId) {
      const fouls = (state.players[target.playerId]?.pf ?? 0) + 1;
      if (fouls >= FOUL_OUT) flash(`${name(target.playerId)} ${FOUL_OUT} алдаа — солих шаардлагатай`, '#B42318');
    }
  }

  /** A tap on a lit-up player while a follow-up is open: record the assist or the rebound. */
  async function pickFollow(teamId: string, pid: string) {
    if (!follow) return;
    setFollow(null);
    if (follow.kind === 'assist') {
      await g.record({ type: 'as', teamId, playerId: pid });
      flash(`Ассист · ${name(pid)}`, '#10294A');
      return;
    }
    const offensive = teamId === follow.teamId;
    await g.record({ type: offensive ? 'or' : 'dr', teamId, playerId: pid });
    flash(`${offensive ? 'Довтолгооны' : 'Хамгаалалтын'} самбар · ${name(pid)}`, '#10294A');
    // offensive rebound: the player is ready for the putback, just tap the shot
    if (offensive) setSel({ teamId, playerId: pid });
  }

  /** Team rebound (ball out of bounds, no one caught it) from the rebound follow-up. */
  async function teamRebound(teamId: string) {
    if (!follow) return;
    setFollow(null);
    await g.record({ type: teamId === follow.teamId ? 'or' : 'dr', teamId, playerId: null });
    flash(`Багийн самбар · ${teamId === game.home.id ? game.home.school : game.away.school}`, '#10294A');
  }

  const canPick = (teamId: string, pid: string) =>
    !!follow && (follow.kind === 'rebound' || (teamId === follow.teamId && pid !== follow.playerId));

  async function swap(teamId: string, outId: string, inId: string) {
    await g.record({ type: 'sub', teamId, playerId: outId, playerInId: inId });
    setSubOut(null);
    flash(`↓ ${name(outId)}  ↑ ${name(inId)}`, '#1E7A46');
  }

  /** Clock set by hand: stop it, store the corrected time, and log it so minutes on court stay right. */
  async function saveClock(seconds: number) {
    const s = Math.max(0, Math.min(game.periodSeconds, Math.round(seconds)));
    g.setPeriod(clock.period, s);
    if (state.periodOpen) await g.record({ type: 'clock', clock: s });
    setClockEdit(null);
    flash(`Цаг засав · ${clock.period}-р үе ${mmss(s)}`, '#10294A');
  }

  /** And-one: the basket counted and the shooter was fouled → personal foul + one free throw. */
  async function finishAndOne(made: boolean) {
    if (!andOne) return;
    const opp = andOne.teamId === game.home.id ? game.away.id : game.home.id;
    if (fouler) await g.record({ type: 'pf', teamId: opp, playerId: fouler });
    await g.record({ type: made ? 'p1' : 'm1', teamId: andOne.teamId, playerId: andOne.playerId });
    flash(`Алдаатай оноо · чөлөөт шидэлт ${made ? 'орсон +1' : 'алдсан'} · ${name(andOne.playerId)}`, made ? '#1E7A46' : '#912018');
    if (fouler && (state.players[fouler]?.pf ?? 0) + 1 >= FOUL_OUT) flash(`${name(fouler)} ${FOUL_OUT} алдаа — солих шаардлагатай`, '#B42318');
    setAndOne(null); setAndOneOpen(false); setFouler(null);
  }

  /** Paint / fast-break tag on the last made shot: its own event, the latest one counts. */
  async function toggleTag(tag: ShotTag) {
    if (!andOne) return;
    const tags = andOne.tags.includes(tag) ? andOne.tags.filter((t) => t !== tag) : [...andOne.tags, tag];
    setAndOne({ ...andOne, tags });
    await g.record({ type: 'tag', refId: andOne.id, tags });
  }

  async function undo() {
    setAndOne(null);
    setFollow(null);
    const last = lastUndoable(state);
    if (!last) return;
    await g.record({ type: 'void', refId: last.id, period: last.period, clock: last.clock });
    flash('Буцаалаа', '#3C4E69');
  }

  async function endPeriod() {
    g.toggleClock(false);
    await g.record({ type: 'period_end', clock: clock.seconds });
    flash(`${clock.period}-р үе дууслаа`, '#10294A');
  }

  async function nextPeriod() {
    const p = clock.period + 1;
    g.setPeriod(p, game.periodSeconds);
    await g.record({ type: 'period_start', period: p, clock: game.periodSeconds });
    flash(`${p}-р үе · цагаа эхлүүлнэ үү`, '#10294A');
  }

  async function finish() {
    setFinishing(true);
    if (state.periodOpen) await g.record({ type: 'period_end', clock: clock.seconds });
    try {
      await data().setGameStatus(game.id, 'final', g.deviceId());
      g.setBundle({ ...g.bundle!, game: { ...game, status: 'final' } });
      flash('Хадгалж, эцэг эхчүүдэд мэдэгдлээ', '#1E7A46');
    } catch {
      flash('Сүлжээ ирэхэд дуусгалт илгээгдэнэ', '#3C4E69');
    }
    setFinishing(false);
    setConfirm(null);
    setView('final');
  }

  const toggleSub = () => {
    if (subMode) { setSubMode(false); setSubOut(null); return; }
    if (clock.running) { g.toggleClock(false); flash('Цаг зогслоо · солилт', '#3C4E69'); }
    setSubMode(true); setSel(null); setFollow(null);
  };

  const onCourtTap = (t: Team, pid: string) => {
    const pl = state.players[pid];
    if (!subMode && follow) {
      if (canPick(t.id, pid)) { void pickFollow(t.id, pid); return; }
      setFollow(null); // tapping anyone else skips the follow-up and selects as usual
    }
    if (subMode) setSubOut(subOut?.playerId === pid ? null : { teamId: t.id, playerId: pid });
    else if (pl?.fouledOut) flash('5 алдаатай — эхлээд солино уу', '#B42318');
    else setSel(sel?.playerId === pid ? null : { teamId: t.id, playerId: pid });
  };

  /** team name, fouls/timeouts and its three buttons */
  const teamBar = (t: Team, ti: number) => {
    const tl = state.teams[t.id];
    return (
      <div key={`bar-${t.id}`} className={`fteam ${ti ? 'away' : 'home'}`}>
        <div className="col" style={{ gap: 1, minWidth: 0 }}>
          <span className="pname row" style={{ fontWeight: 800, color: TEAM_COLORS[ti], gap: 8 }}>
            <span className="dot" style={{ width: 10, height: 10, borderRadius: 3, background: TEAM_COLORS[ti], flex: 'none' }} />{t.school}
          </span>
          <span className="muted tstat" style={{ fontSize: 12, fontWeight: 700 }}>
            Баг алдаа {tl.foulsThisPeriod}{tl.foulsThisPeriod >= TEAM_FOUL_BONUS ? ' · бонус' : ''} · Завсарлага {tl.timeouts}
          </span>
        </div>
        <div className="tbtns row">
          <button className="btn ghost small press" disabled={!state.periodOpen} onClick={() => tap('dr', { teamId: t.id, playerId: '' })}>Багийн самбар</button>
          <button className="btn ghost small press" onClick={async () => { g.toggleClock(false); await g.record({ type: 'timeout', teamId: t.id }); flash(`Завсарлага · ${t.school}`, '#10294A'); }}>Завсарлага</button>
          <button className={`btn small press ${subMode ? 'dark' : 'ghost'}`} onClick={toggleSub}><Swap size={16} />{subMode ? 'Дуусгах' : 'Солих'}</button>
        </div>
      </div>
    );
  };

  const benchFor = (t: Team, ti: number) => {
    const bench = Object.values(state.players).filter((p) => p.teamId === t.id && !p.onCourt)
      .sort((a, b) => (byId[a.playerId]?.jersey ?? 0) - (byId[b.playerId]?.jersey ?? 0));
    return (
      <div key={`bench-${t.id}`} className={`fbench ${ti ? 'away' : 'home'}`} aria-label={`${t.school} · сэлгээ`}>
        <span className="label">СЭЛГЭЭ · {bench.length}</span>
        <div className="chips">
          {bench.map((pl) => {
            const ready = subMode && subOut?.teamId === t.id && !pl.fouledOut;
            return (
              <button key={pl.playerId} className={`pb press ${ready ? 'ready' : subMode ? 'subbing' : ''}`}
                aria-label={`${name(pl.playerId)}, сэлгээнд`} disabled={pl.fouledOut}
                onClick={() => {
                  if (ready && subOut) void swap(t.id, subOut.playerId, pl.playerId);
                  else if (!subMode) flash('Оруулах бол “Солих” дар', '#3C4E69');
                  else flash('Эхлээд талбайгаас гарах тоглогчийг дар', '#3C4E69');
                }}>
                <span className="no">#{byId[pl.playerId]?.jersey ?? '–'}</span>
                <span className="nm">{byId[pl.playerId]?.fullName}</span>
              </button>
            );
          })}
          {!bench.length && <span className="muted" style={{ fontSize: 12 }}>Сэлгээ алга</span>}
        </div>
      </div>
    );
  };

  const tokens = teams.flatMap((t, ti) => state.teams[t.id].onCourt.map((pid, i) => {
    const pl = state.players[pid];
    const p = byId[pid];
    const isSel = sel?.playerId === pid;
    const isOut = subMode && subOut?.playerId === pid;
    const fouls = pl?.pf ?? 0;
    const cls = isOut ? 'out' : isSel ? 'sel' : follow && !subMode ? (canPick(t.id, pid) ? 'pick' : 'dim')
      : pl?.fouledOut ? 'fouled' : subMode ? 'subbing' : '';
    return (
      <button key={pid} className={`tok press ${ti ? 'away' : 'home'} ${cls}`} style={slotStyle(ti as 0 | 1, i)} aria-pressed={isSel}
        aria-label={`${t.school}, ${name(pid)}, ${pl?.pts ?? 0} оноо, ${fouls} алдаа`}
        onClick={() => onCourtTap(t, pid)}>
        <span className="disc"><b>{p?.jersey ?? '–'}</b>{fouls > 0 && <i className={fouls >= 4 ? 'hot' : ''}>{fouls}</i>}</span>
        <span className="nm">{p?.fullName}</span>
        <span className="mt">{pl?.pts ?? 0} оноо · {mmss(pl?.seconds ?? 0)}</span>
        <span className="pos" aria-hidden>{POS[i]}</span>
      </button>
    );
  }));

  return (
    <main className="screen live">
      <header className="score">
        <div className="row srow" style={{ gap: 10 }}>
          <button onClick={() => setView('lineup')} aria-label="Бүрэлдэхүүн" className="iconbtn dark press"><Back /></button>
          <span className="meta" style={{ flex: 1, fontSize: 13, fontWeight: 700, color: '#c9d4e5' }}>{game.ageGroup} · {game.court ?? ''}</span>
          <span className={`sync ${g.online ? 'ok' : 'off'}`}>{g.online ? (g.waiting ? `Илгээж байна · ${g.waiting}` : 'Хадгалсан') : `Офлайн · ${g.waiting} хүлээгдэж байна`}</span>
          <span className="clockgrp row" style={{ gap: 6 }}>
            <button className={`clockbtn press ${clock.running ? 'running' : ''}`} disabled={periodOver}
              aria-label={clock.running ? 'Цаг зогсоох' : 'Цаг эхлүүлэх'}
              onClick={() => { if (subMode && !clock.running) { setSubMode(false); setSubOut(null); } g.toggleClock(); }}>
              {clock.running ? <Pause /> : <Play />}<span>{`${clock.period}-р үе · ${mmss(clock.seconds)}`}</span>
            </button>
            <button className="iconbtn dark press clockedit" aria-label="Цагийг гараар засах" title="Цаг засах"
              onClick={() => { g.toggleClock(false); setClockEdit(clock.seconds); }}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
            </button>
          </span>
        </div>
        <div className="sboard" style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: 8 }}>
          <strong className="home" style={{ fontSize: 15 }}>{game.home.school}</strong>
          <div className="big">{state.teams[game.home.id].pts}<span>:</span>{state.teams[game.away.id].pts}</div>
          <strong className="away" style={{ fontSize: 15, textAlign: 'right' }}>{game.away.school}</strong>
        </div>
      </header>

      {basic ? (
        <div className="body wrap">
          <div className="note amber">{game.ageGroup}: зөвхөн багийн оноог бүртгэнэ.</div>
          {teams.map((t) => (
            <section key={t.id} className="card col">
              <strong>{t.school} · {state.teams[t.id].pts}</strong>
              <div className="grid3">
                {(['p1', 'p2', 'p3'] as PlayType[]).map((k) => (
                  <button key={k} className="ab made press" disabled={!state.periodOpen} onClick={() => tap(k, { teamId: t.id, playerId: '' })}>+{MADE[k]}</button>
                ))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="lbody">
          <div className="lcol">
            {subMode && <div className="note amber">{subOut ? '2) Сэлгээнээс ОРОХ тоглогчийг дар (ногоон).' : 'Цаг зогссон. 1) Талбайгаас ГАРАХ тоглогчийг дар.'}</div>}
            {mustSub.length > 0 && !subMode && (
              <div className="note warn row"><Warn /><span>{mustSub.map((m) => name(m.pid)).join(', ')} 5 алдаатай — “Солих” дарж сэлгэнэ үү.</span></div>
            )}
            <section className="floor" aria-label="Талбай"><div className="fgrid">
              {teamBar(game.home, 0)}
              {benchFor(game.home, 0)}
              <CourtFloor label="Талбай дээрх 10 тоглогч">{tokens}</CourtFloor>
              {benchFor(game.away, 1)}
              {teamBar(game.away, 1)}
            </div></section>
          </div>
          <div className="rcol">
            {follow && !subMode && (
              <div className={`note followup ${follow.kind}`} role="status">
                <strong>
                  {follow.kind === 'assist'
                    ? `+${andOne?.pts ?? ''} · ${name(follow.playerId)} — ассист хэн өгсөн бэ?`
                    : `Алдсан · ${name(follow.playerId)} — самбар хэн авсан бэ?`}
                </strong>
                <span className="muted" style={{ fontSize: 13 }}>
                  {follow.kind === 'assist' ? 'Ногоон хүрээтэй багийн тоглогчийг талбай дээр дар.' : 'Ногоон хүрээтэй тоглогчийг дар. Нэмж довтолбол шууд шидэлтээ дарна.'}
                </span>
                <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {follow.kind === 'assist' ? (
                    <>
                      <button className="btn dark small press" onClick={() => setFollow(null)}>Ассистгүй</button>
                    </>
                  ) : (
                    <>
                      {teams.map((t, ti) => (
                        <button key={t.id} className="btn ghost small press tr" onClick={() => void teamRebound(t.id)}>
                          <span className="dot" style={{ width: 9, height: 9, borderRadius: 3, background: TEAM_COLORS[ti], flex: 'none' }} />Багийн самбар · {t.school}
                        </button>
                      ))}
                      <button className="btn dark small press" onClick={() => setFollow(null)}>Алгасах</button>
                    </>
                  )}
                </span>
              </div>
            )}
            {andOne && !subMode && (
              <div className="note info shotbar" role="group" aria-label="Сүүлийн оруулсан шидэлт">
                <span className="sb-title">+{andOne.pts} · {name(andOne.playerId)}</span>
                <span className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                  {andOne.pts === 2 && (
                    <button className={`btn small press tagbtn ${andOne.tags.includes('paint') ? 'on' : 'ghost'}`} aria-pressed={andOne.tags.includes('paint')} onClick={() => void toggleTag('paint')}>Будаг дотор</button>
                  )}
                  <button className={`btn small press tagbtn ${andOne.tags.includes('fastbreak') ? 'on' : 'ghost'}`} aria-pressed={andOne.tags.includes('fastbreak')} onClick={() => void toggleTag('fastbreak')}>Хурдан довтолгоо</button>
                  <button className="btn ghost small press" onClick={() => { setFollow(null); setFouler(null); setAndOneOpen(true); }}>Алдаатай оноо +1</button>
                  <button className="btn ghost small press" aria-label="Хаах" onClick={() => setAndOne(null)}>✕</button>
                </span>
              </div>
            )}
            <span className="prompt" style={{ fontSize: 15, fontWeight: 800, color: sel && !subMode ? 'var(--orange-ink)' : 'var(--muted)' }}>
              {subMode ? 'Солилт хийж байна' : sel ? `${name(sel.playerId)} — юу болсон бэ?` : '1. Талбай дээрх тоглогч → 2. Үйлдэл'}
            </span>
            <div className="acts" style={{ opacity: sel && !subMode ? 1 : 0.45 }}>
              {ORDER.map((k) => (
                <button key={k} disabled={!sel || subMode} onClick={() => tap(k, sel)}
                  className={`ab press ${MADE[k] ? 'made' : k.startsWith('m') ? 'miss' : ''} ${k === 'pf' ? 'wide' : ''}`}>
                  {MADE[k] ? '✓ ' : k.startsWith('m') ? '✗ ' : ''}{LABELS[k]}
                </button>
              ))}
            </div>
            <div className="log" aria-live="polite">
              <span className="label">СҮҮЛИЙН ҮЙЛДЛҮҮД</span>
              {state.effective.filter((e) => e.type !== 'tag').slice(-4).reverse().map((e) => (
                <div key={e.id} className="row" style={{ gap: 8 }}>
                  <span className="dot" style={{ background: e.teamId === game.away.id ? TEAM_COLORS[1] : TEAM_COLORS[0] }} />
                  <span style={{ flex: 1, fontWeight: 600 }}>
                    {e.type === 'sub' ? `Солилт · ↓ ${name(e.playerId)} ↑ ${name(e.playerInId)}`
                      : e.type === 'period_start' ? `${e.period}-р үе эхэллээ`
                      : e.type === 'period_end' ? `${e.period}-р үе дууслаа`
                      : e.type === 'timeout' ? 'Завсарлага'
                      : e.type === 'clock' ? `Цаг засав → ${mmss(e.clock)}`
                      : e.type === 'adj' ? `Засвар · ${name(e.playerId)}`
                      : `${name(e.playerId)} · ${MADE[e.type as PlayType] ? '✓ ' : e.type.startsWith('m') ? '✗ ' : ''}${LABELS[e.type as PlayType]}`}
                  </span>
                  <span className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap' }}>{e.period}-р үе {mmss(e.clock)}</span>
                </div>
              ))}
            </div>
            {g.bundle!.requests.some((r) => r.status === 'pending') && (
              <button className="note amber press row between" style={{ textAlign: 'left' }} onClick={() => setView('fix')}>
                <span>Дасгалжуулагчийн хүсэлт · {g.bundle!.requests.filter((r) => r.status === 'pending').length}</span><span>Харах ›</span>
              </button>
            )}
          </div>
        </div>
      )}

      <div className="bottombar">
        <div className="bar row" style={{ gap: 8 }}>
          <button className="btn ghost press" onClick={undo} disabled={!lastUndoable(state)}><Undo size={18} />Буцаах</button>
          {!periodOver && <button className="btn dark press" style={{ flex: 1 }} onClick={endPeriod}>{clock.period}-р үе дуусгах</button>}
          {periodOver && !lastPeriod && <button className="btn dark press" style={{ flex: 1 }} onClick={nextPeriod}>{clock.period + 1}-р үе эхлүүлэх</button>}
          {periodOver && lastPeriod && <button className="btn primary press" style={{ flex: 1 }} onClick={() => setConfirm('end')}>Тоглолт дуусгах</button>}
        </div>
      </div>

      {clockEdit !== null && (
        <div className="overlay" onClick={() => setClockEdit(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Цаг засах" onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: 21 }}>Цаг засах · {clock.period}-р үе</strong>
            <span className="muted" style={{ fontSize: 14 }}>Цаг санамсаргүй зогссон, эсвэл завсарлагын үед явчихсан бол шүүгчийн самбартай тааруулна.</span>
            <div className="row" style={{ justifyContent: 'center', gap: 6 }}>
              <input className="input clockin" inputMode="numeric" aria-label="Минут" value={Math.floor(clockEdit / 60)}
                onChange={(e) => { const m = Number(e.target.value.replace(/\D/g, '') || 0); setClockEdit(Math.min(game.periodSeconds, m * 60 + (clockEdit % 60))); }} />
              <strong style={{ fontSize: 40 }}>:</strong>
              <input className="input clockin" inputMode="numeric" aria-label="Секунд" value={String(clockEdit % 60).padStart(2, '0')}
                onChange={(e) => { const sec = Math.min(59, Number(e.target.value.replace(/\D/g, '').slice(-2) || 0)); setClockEdit(Math.min(game.periodSeconds, Math.floor(clockEdit / 60) * 60 + sec)); }} />
            </div>
            <div className="grid3" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>
              {[-60, -10, -1, 1, 10, 60].map((d) => (
                <button key={d} className="btn ghost small press" onClick={() => setClockEdit((v) => Math.max(0, Math.min(game.periodSeconds, (v ?? 0) + d)))}>
                  {d > 0 ? '+' : '−'}{Math.abs(d) === 60 ? '1 мин' : `${Math.abs(d)} с`}
                </button>
              ))}
            </div>
            <button className="btn primary press" onClick={() => void saveClock(clockEdit)}>Хадгалах · {mmss(clockEdit)}</button>
            <button className="btn press" style={{ background: 'transparent' }} onClick={() => setClockEdit(null)}>Болих</button>
          </div>
        </div>
      )}

      {andOneOpen && andOne && (
        <div className="overlay" onClick={() => setAndOneOpen(false)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Алдаатай оноо" onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: 21 }}>Алдаатай оноо · {name(andOne.playerId)}</strong>
            <span className="muted" style={{ fontSize: 14 }}>+{andOne.pts} оноо тооцогдсон. Алдаа хийсэн тоглогчийг сонгоод, нэг чөлөөт шидэлтийн дүнг дарна.</span>
            <span className="label">АЛДАА ХИЙСЭН ТОГЛОГЧ</span>
            <div className="court">
              {state.teams[andOne.teamId === game.home.id ? game.away.id : game.home.id].onCourt.map((pid) => (
                <button key={pid} className={`pc press ${fouler === pid ? 'sel' : ''}`} style={{ height: 64 }} aria-pressed={fouler === pid}
                  onClick={() => setFouler(fouler === pid ? null : pid)}>
                  <span className="no">#{byId[pid]?.jersey ?? '–'}</span>
                  <span className="nm">{byId[pid]?.fullName}</span>
                  <span className="mt">{state.players[pid]?.pf ?? 0} алдаа</span>
                </button>
              ))}
            </div>
            {!fouler && <span className="muted" style={{ fontSize: 13 }}>Тоглогч сонгохгүй бол зөвхөн чөлөөт шидэлт бүртгэгдэнэ.</span>}
            <div className="grid2">
              <button className="ab made press" style={{ height: 60 }} onClick={() => void finishAndOne(true)}>✓ Чөлөөт · орсон</button>
              <button className="ab miss press" style={{ height: 60 }} onClick={() => void finishAndOne(false)}>✗ Чөлөөт · алдсан</button>
            </div>
            <button className="btn press" style={{ background: 'transparent' }} onClick={() => setAndOneOpen(false)}>Болих</button>
          </div>
        </div>
      )}

      {confirm === 'end' && (
        <div className="overlay" onClick={() => setConfirm(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Тоглолтыг дуусгах" onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: 21 }}>Тоглолтыг дуусгах уу?</strong>
            <div className="card" style={{ background: 'var(--bg)', display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
              <strong>{game.home.school}</strong>
              <strong style={{ fontSize: 28 }}>{state.teams[game.home.id].pts} : {state.teams[game.away.id].pts}</strong>
              <strong style={{ textAlign: 'right' }}>{game.away.school}</strong>
            </div>
            <span className="muted" style={{ lineHeight: 1.5 }}>Дуусгасны дараа тоглосон хүүхэд бүрийн эцэг эхэд мэдэгдэл очно. Дараа засвар хийвэл шалтгаан бичиж, түүхэнд хадгалагдана.</span>
            <button className="btn primary press" onClick={finish} disabled={finishing} aria-busy={finishing || undefined}>{finishing && <span className="spin-sm" aria-hidden />}{finishing ? 'Хадгалж байна…' : 'Тийм, дуусгах'}</button>
            <button className="btn press" style={{ background: 'transparent' }} onClick={() => setConfirm(null)}>Үргэлжлүүлэх</button>
          </div>
        </div>
      )}
    </main>
  );
}
