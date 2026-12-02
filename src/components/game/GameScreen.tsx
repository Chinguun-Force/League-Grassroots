'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useGame } from '@/lib/game/useGame';
import { Lineup } from './Lineup';
import { LiveScorer } from './LiveScorer';
import { FinalView } from './FinalView';
import { FixView } from './FixView';
import { Back } from '../icons';

export type View = 'lineup' | 'live' | 'final' | 'fix';

export function GameScreen({ gameId }: { gameId: string }) {
  const g = useGame(gameId);
  const [view, setView] = useState<View | null>(null);
  const [toast, setToast] = useState<{ text: string; bg: string; key: number } | null>(null);

  // choose the first screen from the game status
  useEffect(() => {
    if (!g.bundle || view) return;
    const s = g.bundle.game.status;
    setView(s === 'final' ? 'final' : s === 'live' ? 'live' : 'lineup');
  }, [g.bundle, view]);

  const flash = (text: string, bg = '#10294A') => setToast({ text, bg, key: Date.now() });

  if (g.error) {
    return (
      <main className="screen body wrap" style={{ justifyContent: 'center' }}>
        <div className="note warn">{g.error}</div>
        <Link href="/" className="btn ghost press">Тоглолтууд руу буцах</Link>
      </main>
    );
  }
  if (!g.bundle || !g.state || !view) {
    return <main className="screen" style={{ alignItems: 'center', justifyContent: 'center' }}><span className="spinner" aria-label="Ачаалж байна" /></main>;
  }

  const props = { g, setView, flash };
  return (
    <>
      {view === 'lineup' && <Lineup {...props} />}
      {view === 'live' && <LiveScorer {...props} />}
      {view === 'final' && <FinalView {...props} />}
      {view === 'fix' && <FixView {...props} />}
      {toast && <div key={toast.key} className="toast" style={{ background: toast.bg }} role="status">{toast.text}</div>}
    </>
  );
}

export function TopBar({ title, kicker, onBack }: { title: string; kicker: string; onBack?: () => void }) {
  return (
    <header className="topbar">
      {onBack ? (
        <button onClick={onBack} aria-label="Буцах" className="iconbtn press"><Back /></button>
      ) : (
        <Link href="/" aria-label="Тоглолтууд" className="iconbtn press"><Back /></Link>
      )}
      <div className="col" style={{ gap: 0, flex: 1 }}>
        <span className="label" style={{ color: 'var(--orange-ink)' }}>{kicker}</span>
        <strong style={{ fontSize: 19 }}>{title}</strong>
      </div>
    </header>
  );
}

export type ScreenProps = { g: ReturnType<typeof useGame>; setView: (v: View) => void; flash: (text: string, bg?: string) => void };
