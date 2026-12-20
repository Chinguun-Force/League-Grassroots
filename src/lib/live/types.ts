// What the public live page and the OBS overlay receive (no personal data beyond the name shown on the roster).
import type { Embed } from './embed';

export interface LiveTeam { id: string; school: string; pts: number; fouls: number; timeouts: number; bonus: boolean }
export interface LivePlayer {
  id: string; teamId: string; name: string; jersey: number | null; onCourt: boolean;
  seconds: number; pts: number; reb: number; ast: number; stl: number; blk: number; to: number; pf: number;
  fg: string; tp: string; ft: string;
}
export interface LivePlay { id: string; text: string; teamId: string | null; period: number; clock: number; pts: number }
export interface LiveFeed {
  id: string;
  tournament: string;
  ageGroup: string;
  category: string;
  court: string | null;
  startsAt: string;
  status: 'scheduled' | 'live' | 'final';
  periods: number;
  periodSeconds: number;
  home: LiveTeam;
  away: LiveTeam;
  periodPts: { home: number[]; away: number[] };
  /** clock at `at` (server ms); when running, viewers count down from there */
  clock: { period: number; seconds: number; running: boolean; at: number } | null;
  serverNow: number;
  embed: Embed | null;
  players: LivePlayer[];
  plays: LivePlay[];
}

/** Clock on screen now, from a feed and the difference between server and device time. */
export function liveClock(f: LiveFeed, offset: number): { period: number; seconds: number; running: boolean } | null {
  if (!f.clock) return null;
  if (!f.clock.running) return f.clock;
  const now = Date.now() + offset;
  return { ...f.clock, seconds: Math.max(0, f.clock.seconds - Math.floor((now - f.clock.at) / 1000)) };
}
