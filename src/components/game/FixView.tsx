'use client';

import { useState } from 'react';
import { data } from '@/lib/data';
import { LABELS } from '@/lib/stats/box';
import type { CorrectionRequest, PlayType } from '@/lib/types';
import { TopBar, type ScreenProps } from './GameScreen';

const KEYS: PlayType[] = ['p2', 'p3', 'p1', 'm2', 'm3', 'm1', 'or', 'dr', 'as', 'st', 'bl', 'to', 'pf'];
const keyLabel = (k: PlayType) => `${LABELS[k]}${k.startsWith('p') ? ' орсон' : k.startsWith('m') ? ' алдсан' : ''}`;
// coach request kind → most likely stat
const KIND_TO_KEY: Record<string, PlayType> = { 'Оноо': 'p2', 'Самбар': 'dr', 'Дамжуулалт': 'as', 'Алдаа': 'pf' };

export function FixView({ g, setView, flash }: ScreenProps) {
  const { game, players, requests } = g.bundle!;
  const state = g.state!;
  const byId = Object.fromEntries(players.map((p) => [p.id, p]));
  const [pid, setPid] = useState<string | null>(null);
  const [key, setKey] = useState<PlayType>('p2');
  const [delta, setDelta] = useState(0);
  const [reason, setReason] = useState('');
  const [fromReq, setFromReq] = useState<CorrectionRequest | null>(null);
  const [rejecting, setRejecting] = useState<CorrectionRequest | null>(null);
  const [rejectWhy, setRejectWhy] = useState('');
  const [busy, setBusy] = useState(false);
  const [rejectBusy, setRejectBusy] = useState(false);

  const cur = pid ? state.players[pid]?.[key] ?? 0 : 0;
  const bad = !pid || delta === 0 || reason.trim().length < 3 || busy;
  const corrections = state.effective.filter((e) => e.type === 'adj').reverse();
  const backTo = game.status === 'final' ? 'final' : 'live';

  const setReq = (list: CorrectionRequest[]) => g.setBundle({ ...g.bundle!, requests: list });

  async function save() {
    if (bad || !pid) return;
    setBusy(true);
    await g.record({ type: 'adj', teamId: byId[pid].teamId, playerId: pid, statKey: key, delta, reason: reason.trim(), requestId: fromReq?.id ?? null });
    if (fromReq) {
      try {
        const r = await data().answerRequest(fromReq.id, 'applied', `Зассан: ${keyLabel(key)} ${cur} → ${Math.max(0, cur + delta)}. ${reason.trim()}`);
        setReq(requests.map((x) => (x.id === r.id ? r : x)));
      } catch { flash('Хариу сүлжээ ирэхэд илгээгдэнэ', '#3C4E69'); }
    }
    flash(fromReq ? 'Засаж, дасгалжуулагчид хариу илгээлээ' : 'Засвар хадгалагдлаа', '#1E7A46');
    setDelta(0); setReason(''); setFromReq(null); setBusy(false);
  }

  async function reject() {
    if (!rejecting || rejectWhy.trim().length < 3) return;
    setRejectBusy(true);
    try {
      const r = await data().answerRequest(rejecting.id, 'rejected', rejectWhy.trim());
      setReq(requests.map((x) => (x.id === r.id ? r : x)));
      flash('Татгалзаж, хариу илгээлээ', '#3C4E69');
    } catch { flash('Илгээж чадсангүй', '#B42318'); }
    setRejecting(null); setRejectWhy(''); setRejectBusy(false);
  }

  return (
    <main className="screen">
      <TopBar kicker={`${game.status === 'final' ? 'Дууссан тоглолт' : 'Засвар'} · ${state.teams[game.home.id].pts}:${state.teams[game.away.id].pts}`} title="Засвар хийх" onBack={() => setView(backTo)} />
      <div className="body wrap">
        {requests.filter((r) => r.status === 'pending').map((r) => (
          <div key={r.id} className="note amber col" style={{ gap: 8 }}>
            <span className="label" style={{ color: 'var(--amber-ink)' }}>ДАСГАЛЖУУЛАГЧИЙН ХҮСЭЛТ · {r.coachName ?? ''}</span>
            <strong style={{ color: 'var(--navy)' }}>{r.playerId ? `#${byId[r.playerId]?.jersey} ${byId[r.playerId]?.fullName}` : 'Баг'} · {r.kind}</strong>
            <span style={{ color: 'var(--ink-2)', fontWeight: 600 }}>“{r.message}”</span>
            <div className="grid2">
              <button className="btn ghost small press" onClick={() => setRejecting(r)}>Татгалзах</button>
              <button className="btn dark small press" onClick={() => {
                setFromReq(r); setPid(r.playerId); setKey(KIND_TO_KEY[r.kind] ?? 'p2'); setDelta(1);
                setReason(`Дасгалжуулагчийн хүсэлт: ${r.message}`.slice(0, 120));
              }}>Хүсэлтээр бөглөх</button>
            </div>
          </div>
        ))}

        <span style={{ fontWeight: 800 }}>1. Хэн?</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {[game.home, game.away].flatMap((t) => players.filter((p) => p.teamId === t.id && state.players[p.id]).map((p) => (
            <button key={p.id} className={`chip press ${pid === p.id ? 'on' : ''}`} onClick={() => { setPid(p.id); setDelta(0); }}>#{p.jersey} {p.fullName}</button>
          )))}
        </div>
        <span style={{ fontWeight: 800 }}>2. Аль үзүүлэлт?</span>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {KEYS.map((k) => <button key={k} className={`chip press ${key === k ? 'on' : ''}`} onClick={() => { setKey(k); setDelta(0); }}>{keyLabel(k)}</button>)}
        </div>
        <div className="card row">
          <div className="col" style={{ gap: 0, flex: 1 }}>
            <span className="muted" style={{ fontSize: 13 }}>{pid ? `#${byId[pid]?.jersey} ${byId[pid]?.fullName} · ${keyLabel(key)}` : 'Эхлээд тоглогч сонгоно уу'}</span>
            <strong style={{ fontSize: 20 }}>{cur} → <span style={{ color: delta ? 'var(--orange-ink)' : undefined }}>{Math.max(0, cur + delta)}</span></strong>
          </div>
          <button className="iconbtn press" aria-label="Нэгээр хасах" onClick={() => setDelta((d) => Math.max(-cur, d - 1))} style={{ fontSize: 22, fontWeight: 800 }}>−</button>
          <button className="iconbtn press" aria-label="Нэгээр нэмэх" onClick={() => setDelta((d) => d + 1)} style={{ fontSize: 22, fontWeight: 800, background: 'var(--navy)', color: '#fff' }}>+</button>
        </div>
        <label className="col" style={{ gap: 6, fontWeight: 800 }}>3. Шалтгаан (заавал)
          <input className="input" value={reason} maxLength={160} onChange={(e) => setReason(e.target.value)} placeholder="Жишээ: Видеогоор шалгахад орсон байсан" />
        </label>

        <span style={{ fontWeight: 800, marginTop: 6 }}>Засварын түүх</span>
        {corrections.length === 0 && requests.every((r) => r.status === 'pending') && <span className="muted">Одоогоор засвар хийгээгүй.</span>}
        {corrections.map((e) => (
          <div key={e.id} className="card col" style={{ gap: 2, padding: 12 }}>
            <strong>{e.playerId ? `#${byId[e.playerId]?.jersey} ${byId[e.playerId]?.fullName}` : ''} · {e.statKey ? keyLabel(e.statKey) : ''} {e.delta && e.delta > 0 ? `+${e.delta}` : e.delta}</strong>
            <span className="muted" style={{ fontSize: 12 }}>“{e.reason}”</span>
          </div>
        ))}
        {requests.filter((r) => r.status === 'rejected').map((r) => (
          <div key={r.id} className="card col" style={{ gap: 2, padding: 12 }}>
            <strong>Хүсэлт татгалзсан · {r.kind}</strong>
            <span className="muted" style={{ fontSize: 12 }}>“{r.answer}”</span>
          </div>
        ))}
      </div>
      <div className="bottombar">
        <div className="wrap col" style={{ gap: 6 }}>
          <button className="btn primary press" disabled={bad} onClick={save} aria-busy={busy || undefined}>{busy && <span className="spin-sm" aria-hidden />}{busy ? 'Хадгалж байна…' : 'Засвар хадгалах'}</button>
          <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>{bad ? 'Тоглогч, үзүүлэлт, өөрчлөлт, шалтгаан — бүгд хэрэгтэй' : 'Эцэг эхчүүд шинэчлэгдсэн тоог харна'}</span>
        </div>
      </div>

      {rejecting && (
        <div className="overlay" onClick={() => setRejecting(null)}>
          <div className="sheet" role="dialog" aria-modal="true" aria-label="Хүсэлт татгалзах" onClick={(e) => e.stopPropagation()}>
            <strong style={{ fontSize: 20 }}>Яагаад татгалзах вэ?</strong>
            <input className="input" autoFocus value={rejectWhy} onChange={(e) => setRejectWhy(e.target.value)} placeholder="Жишээ: Протоколтой тулгахад зөв бүртгэгдсэн" />
            <button className="btn dark press" disabled={rejectWhy.trim().length < 3 || rejectBusy} onClick={reject} aria-busy={rejectBusy || undefined}>{rejectBusy && <span className="spin-sm" aria-hidden />}{rejectBusy ? 'Илгээж байна…' : 'Татгалзаж, хариу илгээх'}</button>
            <button className="btn press" style={{ background: 'transparent' }} onClick={() => setRejecting(null)}>Болих</button>
          </div>
        </div>
      )}
    </main>
  );
}
