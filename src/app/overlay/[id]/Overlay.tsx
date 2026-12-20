'use client';

// OBS "Browser source" scoreboard: transparent page, scores and clock update by themselves.
import { useLiveFeed } from '@/lib/live/useLiveFeed';
import { liveClock, type LiveFeed } from '@/lib/live/types';

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

export function Overlay({ id, initial, pos }: { id: string; initial: LiveFeed; pos: 'top' | 'bottom' }) {
  const { feed, offset } = useLiveFeed(id, initial, 1000);
  if (!feed) return null;
  const c = liveClock(feed, offset);
  const period = c ? (c.period <= feed.periods ? `${c.period}-р үе` : `Нэмэлт ${c.period - feed.periods}`) : '';
  return (
    <div className={`ov ov-${pos}`}>
      <div className="ov-bug">
        <div className="ov-t home"><i /><span className="ov-n">{feed.home.school}</span><b>{feed.home.pts}</b></div>
        <div className="ov-t away"><i /><span className="ov-n">{feed.away.school}</span><b>{feed.away.pts}</b></div>
        <div className="ov-c">
          {feed.status === 'final' ? <span>Төгсгөл</span> : feed.status === 'scheduled' ? <span>Удахгүй</span> : (
            <><span>{period}</span><b>{c ? mmss(c.seconds) : ''}</b></>
          )}
        </div>
        <div className="ov-f">
          <span>Алдаа {feed.home.fouls}{feed.home.bonus ? ' ●' : ''}</span>
          <span>Алдаа {feed.away.fouls}{feed.away.bonus ? ' ●' : ''}</span>
        </div>
      </div>
      <div className="ov-brand">GRASSROOTS LEAGUE · {feed.ageGroup}</div>
    </div>
  );
}
