'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { data } from '@/lib/data';
import { supabaseBrowser } from '@/lib/supabase/client';
import { homeFor } from '@/lib/roles';
import type { Game } from '@/lib/types';
import { Chevron, Info } from '@/components/icons';

import { fmtDay, fmtTime } from '@/lib/format';
import { GameCardsSkeleton, Skel } from '@/components/Skeleton';

function StatusTag({ g }: { g: Game }) {
  if (g.status === 'live') return <span className="tag live"><span className="live-dot" />Явагдаж байна</span>;
  if (g.status === 'final') return <span className="tag done">Дууссан</span>;
  return <span className="tag soon">Удахгүй</span>;
}

function GameCard({ g, tournament, other }: { g: Game; tournament: string | null; other?: boolean }) {
  return (
    <Link href={`/games/${g.id}`} className={`card press up col ${g.status === 'live' ? 'hot' : ''}`} style={{ gap: 10 }}>
      <div className="row between">
        <span className="label">{[fmtDay(g.startsAt), fmtTime(g.startsAt), g.court, g.ageGroup].filter(Boolean).join(' · ')}</span>
        <StatusTag g={g} />
      </div>
      <div className="row between">
        <div className="col" style={{ gap: 2 }}>
          <strong style={{ fontSize: 16 }}>{g.home.school} – {g.away.school}</strong>
          <span className="muted" style={{ fontSize: 13 }}>
            {!tournament && g.tournamentName ? `${g.tournamentName} · ` : ''}{g.statMode === 'basic' ? `${g.ageGroup}: зөвхөн багийн оноо` : 'Бүх үзүүлэлт бүртгэнэ'}{other ? (g.statisticianId ? ' · өөр статистикчид оноогдсон' : ' · статистикч оноогоогүй') : ''}
          </span>
        </div>
        <Chevron />
      </div>
    </Link>
  );
}

export default function GamesPage() {
  const router = useRouter();
  const [games, setGames] = useState<Game[] | null>(null);
  const [name, setName] = useState('');
  const [me, setMe] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    data().listMyGames().then(setGames).catch((e) => setError(String(e.message ?? e)));
    supabaseBrowser().auth.getUser().then(async ({ data: { user } }) => {
      if (!user) return;
      setMe(user.id);
      const { data: p } = await supabaseBrowser().from('profiles').select('full_name, role').eq('id', user.id).single();
      if (p?.role && p.role !== 'statistician') { router.replace(homeFor(p.role)); return; }
      setName(p?.full_name ?? user.email ?? '');
    });
  }, [router]);

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace('/login');
  }

  // assigned to me first; then everyone else's, unfinished games before finished ones
  const mine = (games ?? []).filter((g) => !me || g.statisticianId === me);
  const others = (games ?? []).filter((g) => me && g.statisticianId !== me)
    .sort((a, b) => Number(a.status === 'final') - Number(b.status === 'final') || a.startsAt.localeCompare(b.startsAt));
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
          <Link href="/moderator/tournaments" className="btn small press" style={{ alignSelf: 'flex-start', marginTop: 6, background: '#fff', color: '#10294A' }}>Тоглолтын хуваарь · нэмэх, засах</Link>
        </div>
      </header>

      <section className="body wrap">
        <h2 style={{ margin: '4px 0 0', fontSize: 17 }}>Танд оноогдсон тоглолтууд</h2>
        {error && <div className="note warn">{error}</div>}
        {!games && !error && <GameCardsSkeleton />}
        {games && mine.length === 0 && <div className="card muted">Одоогоор оноогдсон тоглолт алга.</div>}
        {mine.map((g) => <GameCard key={g.id} g={g} tournament={tournament} />)}
        {others.length > 0 && (
          <>
            <h2 style={{ margin: '10px 0 0', fontSize: 17 }}>Бусад тоглолтууд</h2>
            <span className="muted" style={{ fontSize: 13, marginTop: -4 }}>
              Өөр статистикчид оноогдсон. Тухайн хүн завгүй үед та нээж бүртгэх, засварлах боломжтой.
            </span>
            {others.map((g) => <GameCard key={g.id} g={g} tournament={tournament} other />)}
          </>
        )}
        <div className="note info row" style={{ alignItems: 'flex-start' }}>
          <Info />
          <span>Оноог зөвхөн статистикч бүртгэнэ. Дасгалжуулагч Grassroots-оос харж, алдаа анзаарвал танд хүсэлт илгээнэ.</span>
        </div>
      </section>
    </main>
  );
}
