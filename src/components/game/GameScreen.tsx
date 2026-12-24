'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useGame } from '@/lib/game/useGame';
import { data } from '@/lib/data';
import { Lineup } from './Lineup';
import { LiveScorer } from './LiveScorer';
import { FinalView } from './FinalView';
import { FixView } from './FixView';
import { Back } from '../icons';
import { GameScreenSkeleton } from '../Skeleton';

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

  // someone else scoring this game on another device right now: warn (scoring twice doubles the stats)
  const [holder, setHolder] = useState<string | null>(null);
  const [holderSeen, setHolderSeen] = useState(false);
  const loaded = !!g.bundle;
  useEffect(() => {
    if (!loaded || g.bundle?.game.status === 'final') return;
    let stop = false;
    const check = () => data().lockHolder(gameId, g.deviceId()).then((h) => { if (!stop) setHolder(h); }).catch(() => {});
    void check();
    const iv = setInterval(check, 30000);
    return () => { stop = true; clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, gameId]);

  if (g.error) {
    return (
      <main className="screen body wrap" style={{ justifyContent: 'center' }}>
        <div className="note warn">{g.error}</div>
        <Link href="/" className="btn ghost press">Тоглолтууд руу буцах</Link>
      </main>
    );
  }
  if (!g.bundle || !g.state || !view) {
    return <GameScreenSkeleton />;
  }

  const props = { g, setView, flash };
  return (
    <>
      {view === 'lineup' && <Lineup {...props} />}
      {view === 'live' && <LiveScorer {...props} />}
      {view === 'final' && <FinalView {...props} />}
      {view === 'fix' && <FixView {...props} />}
      {holder && !holderSeen && (
        <div className="lockwarn" role="alert">
          <span><b>{holder}</b> энэ тоглолтыг яг одоо өөр төхөөрөмжөөс бүртгэж байна. Зэрэг бүртгэвэл үзүүлэлт давхардана. Засвар хийх бол түүнтэй тохиролцоорой.</span>
          <button className="btn small press" onClick={() => setHolderSeen(true)}>Ойлголоо</button>
        </div>
      )}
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
