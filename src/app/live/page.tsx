// Public list of games with a live page today (and yesterday/tomorrow, for time zones and late games).
import Link from 'next/link';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { fmtDayTime } from '@/lib/format';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Шууд тоглолтууд · Grassroots League' };
const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'ШУУД', final: 'Дууссан' };

export default async function LiveList() {
  const db = supabaseAdmin();
  const day = 24 * 3600 * 1000;
  const { data: games } = await db.from('games')
    .select('id, starts_at, court, age_group, status, stream_url, home:teams!games_home_team_id_fkey(school), away:teams!games_away_team_id_fkey(school)')
    .eq('public_live', true)
    .gte('starts_at', new Date(Date.now() - day).toISOString())
    .lte('starts_at', new Date(Date.now() + 2 * day).toISOString())
    .order('starts_at');
  /* eslint-disable @typescript-eslint/no-explicit-any */
  return (
    <main className="livepage">
      <header className="lv-top"><strong>Grassroots League · Шууд тоглолтууд</strong></header>
      <ul className="lv-list">
        {(games ?? []).map((g: any) => (
          <li key={g.id}>
            <Link href={`/live/${g.id}`}>
              <span className={`lv-status ${g.status}`}>{STATUS[g.status]}</span>
              <span className="lv-l-teams">{g.home?.school} – {g.away?.school}</span>
              <span className="muted">{g.age_group} · {fmtDayTime(g.starts_at)}{g.court ? ` · ${g.court}` : ''}{g.stream_url ? ' · 🎥 видео' : ''}</span>
            </Link>
          </li>
        ))}
        {!games?.length && <li className="muted" style={{ padding: 16 }}>Одоогоор шууд дамжуулж буй тоглолт алга.</li>}
      </ul>
    </main>
  );
}
