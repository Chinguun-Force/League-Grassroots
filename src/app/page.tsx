'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { data } from '@/lib/data';
import { dbBrowser } from '@/lib/db/client';
import type { Game } from '@/lib/types';
import { Chevron, Info } from '@/components/icons';

import { fmtDay, fmtTime } from '@/lib/format';
import { GameCardsSkeleton, Skel } from '@/components/Skeleton';

function StatusTag({ g }: { g: Game }) {
  if (g.status === 'live') return <span className="tag live"><span className="live-dot" />Явагдаж байна</span>;
  if (g.status === 'final') return <span className="tag done">Дууссан</span>;
  return <span className="tag soon">Удахгүй</span>;
}

export default function GamesPage() {
  const router = useRouter();
  const [games, setGames] = useState<Game[] | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    data().listMyGames().then(setGames).catch((e) => setError(String(e.message ?? e)));
    (async () => {
      const { data: { user } } = await dbBrowser().auth.getUser();
      if (!user) return;
      const { data: p } = await dbBrowser().from('profiles').select('full_name, role').eq('id', user.id).single();
      if (p?.role === 'moderator') { router.replace('/moderator'); return; }
      setName(p?.full_name ?? user.email ?? '');
    })().catch(() => { /* no database yet: the games list shows the error */ });
  }, [router]);

  async function signOut() {
    try { await dbBrowser().auth.signOut(); } catch { /* no database yet */ }
    router.replace('/login');
  }

  const tournaments = [...new Set((games ?? []).map((g) => g.tournamentName).filter(Boolean))];
  const tournament = tournaments.length === 1 ? tournaments[0] : null;

  return (
    <main className="screen">
      <header className="hero">
        <div className="wrap col" style={{ gap: 6 }}>
          <div className="row between">
            <small style={{ fontSize: 13 }}>Статистикч · league.grassroots.mn</small>
            <button onClick={signOut} className="press" style={{ background: 'none', border: 0, color: '#c9d4e5', fontWeight: 700, fontSize: 14, padding: 8 }}>Гарах</button>
          </div>
          <h1 className="title" style={{ fontSize: 22 }}>Сайн байна уу{name ? `, ${name}` : ''}</h1>
          {!games && !error && <Skel dark w={160} h={14} />}
          {tournament && <small style={{ fontSize: 14 }}>{tournament}</small>}
        </div>
      </header>

      <section className="body wrap">
        <h2 style={{ margin: '4px 0 0', fontSize: 17 }}>Танд оноогдсон тоглолтууд</h2>
        {error && <div className="note warn">{error}</div>}
        {!games && !error && <GameCardsSkeleton />}
        {games?.length === 0 && <div className="card muted">Одоогоор оноогдсон тоглолт алга.</div>}
        {games?.map((g) => (
          <Link key={g.id} href={`/games/${g.id}`} className={`card press up col ${g.status === 'live' ? 'hot' : ''}`} style={{ gap: 10 }}>
            <div className="row between">
              <span className="label">{[fmtDay(g.startsAt), fmtTime(g.startsAt), g.court, g.ageGroup].filter(Boolean).join(' · ')}</span>
              <StatusTag g={g} />
            </div>
            <div className="row between">
              <div className="col" style={{ gap: 2 }}>
                <strong style={{ fontSize: 16 }}>{g.home.school} – {g.away.school}</strong>
                <span className="muted" style={{ fontSize: 13 }}>
                  {!tournament && g.tournamentName ? `${g.tournamentName} · ` : ''}{g.statMode === 'basic' ? `${g.ageGroup}: зөвхөн багийн оноо` : 'Бүх үзүүлэлт бүртгэнэ'}
                </span>
              </div>
              <Chevron />
            </div>
          </Link>
        ))}
        <div className="note info row" style={{ alignItems: 'flex-start' }}>
          <Info />
          <span>Оноог зөвхөн статистикч бүртгэнэ. Дасгалжуулагч Grassroots-оос харж, алдаа анзаарвал танд хүсэлт илгээнэ.</span>
        </div>
      </section>
    </main>
  );
}
