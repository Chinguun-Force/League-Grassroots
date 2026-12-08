// Placeholder shapes shown while data loads, so the app never looks frozen.
type S = { w?: number | string; h?: number; r?: number; dark?: boolean; style?: React.CSSProperties };
export const Skel = ({ w = '100%', h = 14, r, dark, style }: S) => (
  <span className={`skel${dark ? ' dark' : ''}`} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden />
);

/** Statistician home: game cards. */
export function GameCardsSkeleton({ n = 3 }: { n?: number }) {
  return (
    <div className="col" style={{ gap: 12 }} role="status" aria-label="Тоглолтуудыг ачаалж байна">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="card col" style={{ gap: 12 }}>
          <div className="row between"><Skel w="45%" h={12} /><Skel w={84} h={22} r={999} /></div>
          <Skel w="75%" h={18} />
          <Skel w="40%" h={12} />
        </div>
      ))}
    </div>
  );
}

/** Live game screen: scoreboard + two team panels + action pad. */
export function GameScreenSkeleton() {
  return (
    <main className="screen" role="status" aria-label="Тоглолтыг ачаалж байна">
      <header style={{ background: 'var(--navy)', padding: '14px 12px 18px' }} className="col">
        <div className="row between"><Skel dark w={120} h={14} /><Skel dark w={130} h={34} r={12} /></div>
        <div className="row between" style={{ marginTop: 14, alignItems: 'center' }}>
          <Skel dark w="26%" h={16} /><Skel dark w={110} h={40} r={12} /><Skel dark w="26%" h={16} />
        </div>
      </header>
      <section className="row" style={{ gap: 12, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div className="col" style={{ gap: 12, flex: '1 1 340px' }}>
          {[0, 1].map((t) => (
            <div key={t} className="card col" style={{ gap: 10 }}>
              <Skel w="55%" h={16} />
              <div className="row" style={{ gap: 8 }}>{Array.from({ length: 5 }, (_, i) => <Skel key={i} h={78} r={14} style={{ flex: 1 }} />)}</div>
              <div className="row" style={{ gap: 8 }}>{Array.from({ length: 4 }, (_, i) => <Skel key={i} w={70} h={56} r={14} />)}</div>
            </div>
          ))}
        </div>
        <div className="col" style={{ gap: 10, flex: '1 1 300px' }}>
          {Array.from({ length: 5 }, (_, r) => (
            <div key={r} className="row" style={{ gap: 10 }}>{Array.from({ length: r === 4 ? 1 : 3 }, (_, i) => <Skel key={i} h={46} r={14} style={{ flex: 1 }} />)}</div>
          ))}
        </div>
      </section>
    </main>
  );
}

/** Moderator pages: title, a few stat tiles and a table. */
export function ModeratorPageSkeleton() {
  return (
    <div className="col" style={{ gap: 18 }} role="status" aria-label="Ачаалж байна">
      <div className="col" style={{ gap: 8 }}><Skel w={220} h={28} /><Skel w="55%" h={13} /></div>
      <div className="card col" style={{ gap: 10 }}>
        <Skel w={180} h={15} />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>{Array.from({ length: 4 }, (_, i) => <Skel key={i} w={150} h={26} r={999} />)}</div>
      </div>
      <div className="tablebox" style={{ padding: 12 }}>
        <div className="col" style={{ gap: 14 }}>
          <Skel w="100%" h={12} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="row" style={{ gap: 14, alignItems: 'center' }}>
              <Skel w={80} h={12} /><Skel w={50} h={12} /><Skel h={14} style={{ flex: 1 }} /><Skel w={90} h={22} r={999} /><Skel w={140} h={34} r={12} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
