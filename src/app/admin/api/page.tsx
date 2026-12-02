import { supabaseAdmin } from '@/lib/supabase/admin';
import { GAME_COLUMNS, loadBoxScores } from '@/lib/league/boxscore';

export const dynamic = 'force-dynamic';
const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'Явагдаж байна', final: 'Дууссан' };

export default async function ApiInfo() {
  // Same payload Grassroots gets from GET /games?include=boxscore (admin-only preview, no key needed).
  const db = supabaseAdmin();
  const { data: gameRows } = await db.from('games').select(GAME_COLUMNS).in('status', ['live', 'final']).order('starts_at', { ascending: false }).limit(10);
  const boxes = await loadBoxScores(db, gameRows ?? []);
  const hasKey = !!process.env.LEAGUE_API_KEY;
  const base = 'https://league.grassroots.mn/api/v1';
  const rows: [string, string][] = [
    ['GET /games', 'Тоглолтууд, оноо (?status=live, ?include=boxscore)'],
    ['GET /games/{id}', 'Нэг тоглолтын бүтэн box score'],
    ['GET /players/{childExternalId}', 'Нэг хүүхдийн тоглолт бүрийн үзүүлэлт + нийлбэр'],
    ['GET /changes?since=ISO', 'Өөрчлөгдсөн тоглолтууд (polling)'],
    ['GET /stream', 'Real-time Server-Sent Events'],
  ];
  return (
    <div className="col" style={{ gap: 18, maxWidth: 860 }}>
      <div className="col" style={{ gap: 4 }}>
        <h1 className="title" style={{ fontSize: 28 }}>API · Grassroots-д</h1>
        <span className="muted">Grassroots хүүхэд бүрийн статистикийг эндээс GET хийж авна. League Grassroots-ийн өгөгдлийн сан руу юу ч бичихгүй.</span>
      </div>
      <div className={`note ${hasKey ? 'info' : 'warn'}`}>
        {hasKey ? 'LEAGUE_API_KEY тохируулсан. Түлхүүрийг Grassroots-ийн хөгжүүлэгчдэд аюулгүй сувгаар өгнө.' : 'LEAGUE_API_KEY тохируулаагүй — API бүх хүсэлтийг 401-ээр буцаана.'}
      </div>
      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Endpoint</th><th style={{ textAlign: 'left' }}>Юу буцаах</th></tr></thead>
          <tbody>{rows.map(([a, b]) => <tr key={a}><td style={{ fontFamily: 'monospace' }}>{a}</td><td style={{ textAlign: 'left' }}>{b}</td></tr>)}</tbody>
        </table>
      </div>
      <pre className="card" style={{ overflowX: 'auto', fontSize: 13, margin: 0 }}>{`curl -H "Authorization: Bearer $LEAGUE_API_KEY" ${base}/games?status=live&include=boxscore`}</pre>
      <span className="muted" style={{ fontSize: 13 }}>Бүтэн тайлбар: repo доторх docs/API.md</span>

      <h2 style={{ margin: '8px 0 0', fontSize: 18 }}>Урьдчилан харах · Grassroots юу авах вэ</h2>
      {!boxes.length && <div className="card muted">Явагдаж буй эсвэл дууссан тоглолт алга.</div>}
      {boxes.map((b) => (
        <details key={b.game_id} className="card col" style={{ gap: 10 }}>
          <summary className="row between" style={{ cursor: 'pointer', gap: 12 }}>
            <strong>{b.home.school} {b.home.pts} : {b.away.pts} {b.away.school}</strong>
            <span className="muted" style={{ fontSize: 13 }}>{b.age_group} · {STATUS[b.status]}{b.status === 'live' ? ` · ${b.period}-р үе ${Math.floor(b.clock / 60)}:${String(b.clock % 60).padStart(2, '0')}` : ''} · {b.players.length} тоглогч</span>
          </summary>
          <pre style={{ overflow: 'auto', maxHeight: 420, fontSize: 12, margin: 0 }}>{JSON.stringify(b, null, 2)}</pre>
        </details>
      ))}
    </div>
  );
}
