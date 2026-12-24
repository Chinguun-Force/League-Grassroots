'use client';

import { useState } from 'react';
import { data } from '@/lib/data';
import type { Player } from '@/lib/types';

/** Fix a player's name / jersey number. Saved to the player, and to the rosters of unfinished games. */
export function PlayerEditSheet({ player, onClose, onSaved }: {
  player: Player;
  onClose: () => void;
  onSaved: (p: Player) => void;
}) {
  const [name, setName] = useState(player.fullName);
  const [jersey, setJersey] = useState(player.jersey == null ? '' : String(player.jersey));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const trimmed = name.trim().replace(/\s+/g, ' ');
  const num = jersey === '' ? null : Number(jersey);
  const valid = trimmed.length >= 2 && trimmed.length <= 80 && (num === null || (Number.isInteger(num) && num >= 0 && num <= 99));
  const changed = trimmed !== player.fullName || num !== player.jersey;

  async function save() {
    setBusy(true); setErr(null);
    try {
      const p = await data().updatePlayer(player.id, trimmed, num);
      onSaved({ ...player, fullName: p.fullName, jersey: p.jersey });
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      setErr(m.includes('not allowed') ? 'Танд энэ эрх алга.' : 'Хадгалж чадсангүй. Сүлжээгээ шалгаад дахин оролдоно уу.');
      setBusy(false);
    }
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Тоглогч засах" onClick={(e) => e.stopPropagation()}>
        <strong style={{ fontSize: 21 }}>Тоглогч засах</strong>
        <span className="muted" style={{ fontSize: 14 }}>Нэр, дугаарыг засна. Дуусаагүй бүх тоглолтод шинэ дугаар нь харагдана.</span>
        <label className="col" style={{ gap: 6 }}>
          <span className="label">Дугаар</span>
          <input className="input" inputMode="numeric" maxLength={2} value={jersey} aria-label="Дугаар"
            onChange={(e) => setJersey(e.target.value.replace(/\D/g, '').slice(0, 2))} style={{ width: 110, fontSize: 22, fontWeight: 800 }} />
        </label>
        <label className="col" style={{ gap: 6 }}>
          <span className="label">Овог нэр</span>
          <input className="input" value={name} maxLength={80} aria-label="Овог нэр" onChange={(e) => setName(e.target.value)} />
        </label>
        {err && <div className="note warn">{err}</div>}
        <button className="btn primary press" disabled={!valid || !changed || busy} onClick={() => void save()} aria-busy={busy || undefined}>
          {busy && <span className="spin-sm" aria-hidden />}{busy ? 'Хадгалж байна…' : 'Хадгалах'}
        </button>
        <button className="btn press" style={{ background: 'transparent' }} onClick={onClose}>Болих</button>
      </div>
    </div>
  );
}
