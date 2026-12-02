export default function ApiInfo() {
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
    </div>
  );
}
