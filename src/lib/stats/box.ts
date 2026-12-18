// Pure game-state computation from the append-only event log.
// No React, no I/O — the same function runs on the device, on the server and in tests.

import type { GameEvent, PlayType, RosterEntry } from '../types';

export const LABELS: Record<PlayType, string> = {
  p2: '2 оноо', m2: '2 оноо', p3: '3 оноо', m3: '3 оноо', p1: 'Чөлөөт', m1: 'Чөлөөт',
  or: 'Самбар дов.', dr: 'Самбар хам.', as: 'Дамжуулалт', st: 'Таслалт', bl: 'Хаалт', to: 'Алдагдал', pf: 'Алдаа',
};
export const MADE: Partial<Record<PlayType, number>> = { p2: 2, p3: 3, p1: 1 };
export const MISSED: PlayType[] = ['m2', 'm3', 'm1'];
export const FOUL_OUT = 5;
export const TEAM_FOUL_BONUS = 5; // team fouls per period before free throws

export type Counts = Record<PlayType, number>;
const zero = (): Counts => ({ p2: 0, m2: 0, p3: 0, m3: 0, p1: 0, m1: 0, or: 0, dr: 0, as: 0, st: 0, bl: 0, to: 0, pf: 0 });

export interface PlayerLine extends Counts {
  playerId: string;
  teamId: string;
  pts: number;
  reb: number;
  fgm2: string; // "4-8"
  fgm3: string;
  ftm: string;
  seconds: number; // time on court
  onCourt: boolean;
  fouledOut: boolean;
}

export interface TeamLine {
  teamId: string;
  pts: number;
  teamRebounds: number;
  timeouts: number;
  foulsThisPeriod: number;
  onCourt: string[]; // player ids, in the order they came on
}

export interface GameState {
  period: number;
  clock: number;
  started: boolean;
  periodOpen: boolean;
  players: Record<string, PlayerLine>;
  teams: Record<string, TeamLine>;
  /** events that still count (void-ed ones and voids removed), in order */
  effective: GameEvent[];
}

export function sortEvents(events: GameEvent[]): GameEvent[] {
  return [...events].sort((a, b) => a.clientSeq - b.clientSeq);
}

/**
 * @param nowClock  seconds left right now (for a running clock); defaults to the last event's clock.
 *                  Used so minutes tick for players on court before the next event arrives.
 */
export function computeState(
  rawEvents: GameEvent[],
  roster: RosterEntry[],
  teamIds: [string, string],
  periodSeconds: number,
  nowClock?: number,
): GameState {
  const events = sortEvents(rawEvents);
  const voided = new Set(events.filter((e) => e.type === 'void' && e.refId).map((e) => e.refId as string));
  const effective = events.filter((e) => e.type !== 'void' && !voided.has(e.id));

  const players: Record<string, PlayerLine> = {};
  const line = (playerId: string, teamId: string): PlayerLine => {
    if (!players[playerId]) {
      players[playerId] = {
        ...zero(), playerId, teamId, pts: 0, reb: 0, fgm2: '0-0', fgm3: '0-0', ftm: '0-0', seconds: 0, onCourt: false, fouledOut: false,
      };
    }
    return players[playerId];
  };
  for (const r of roster) line(r.playerId, r.teamId);

  const teams: Record<string, TeamLine> = {};
  for (const t of teamIds) {
    teams[t] = {
      teamId: t, pts: 0, teamRebounds: 0, timeouts: 0, foulsThisPeriod: 0,
      onCourt: roster.filter((r) => r.teamId === t && r.isStarter).map((r) => r.playerId),
    };
  }

  // time-on-court bookkeeping: when did each on-court player's current stint start (clock value)
  const stintStart: Record<string, number> = {};
  let period = 1;
  let clock = periodSeconds;
  let started = false;
  let periodOpen = false;

  const closeStint = (pid: string, at: number) => {
    if (stintStart[pid] !== undefined) {
      line(pid, players[pid]?.teamId ?? '').seconds += Math.max(0, stintStart[pid] - at);
      delete stintStart[pid];
    }
  };

  for (const e of effective) {
    // The clock was set back up by hand (e.g. it kept running during a stoppage): count each
    // on-court stint up to the last moment the clock was right, then restart it from the corrected time.
    if (periodOpen && e.period === period && e.clock > clock) {
      for (const pid of Object.keys(stintStart)) {
        closeStint(pid, clock);
        stintStart[pid] = e.clock;
      }
    }
    period = e.period;
    clock = e.clock;
    switch (e.type) {
      case 'period_start':
        started = true;
        periodOpen = true;
        for (const t of teamIds) {
          teams[t].foulsThisPeriod = 0;
          for (const pid of teams[t].onCourt) stintStart[pid] = e.clock;
        }
        break;
      case 'period_end':
        periodOpen = false;
        for (const t of teamIds) for (const pid of teams[t].onCourt) closeStint(pid, e.clock);
        break;
      case 'sub': {
        if (!e.teamId || !e.playerId || !e.playerInId) break;
        const list = teams[e.teamId].onCourt;
        const i = list.indexOf(e.playerId);
        if (i < 0) break;
        line(e.playerInId, e.teamId);
        list[i] = e.playerInId;
        if (periodOpen) {
          closeStint(e.playerId, e.clock);
          stintStart[e.playerInId] = e.clock;
        }
        break;
      }
      case 'timeout':
        if (e.teamId) teams[e.teamId].timeouts += 1;
        break;
      case 'clock': // clock set by hand; the stint restart above already did the work
        break;
      case 'tag': // shot tags (paint, fast break): read by the official report only
        break;
      case 'adj':
        if (e.playerId && e.teamId && e.statKey && e.delta) {
          const p = line(e.playerId, e.teamId);
          p[e.statKey] = Math.max(0, p[e.statKey] + e.delta);
        }
        break;
      default: {
        const t = e.type as PlayType;
        if (!e.playerId) {
          // team event
          if (e.teamId && (t === 'or' || t === 'dr')) teams[e.teamId].teamRebounds += 1;
          if (e.teamId && MADE[t]) teams[e.teamId].pts += MADE[t]!; // basic mode: team-only score
          break;
        }
        const p = line(e.playerId, e.teamId ?? '');
        p[t] += 1;
        if (t === 'pf' && e.teamId) teams[e.teamId].foulsThisPeriod += 1;
      }
    }
  }

  // running stints up to "now"
  // (a clock set back above the last event counts only up to that event until the next one restarts it)
  const until = Math.min(nowClock ?? clock, clock);
  if (periodOpen) {
    for (const pid of Object.keys(stintStart)) {
      line(pid, players[pid].teamId).seconds += Math.max(0, stintStart[pid] - until);
    }
  }

  for (const p of Object.values(players)) {
    p.pts = 2 * p.p2 + 3 * p.p3 + p.p1;
    p.reb = p.or + p.dr;
    p.fgm2 = `${p.p2}-${p.p2 + p.m2}`;
    p.fgm3 = `${p.p3}-${p.p3 + p.m3}`;
    p.ftm = `${p.p1}-${p.p1 + p.m1}`;
    p.fouledOut = p.pf >= FOUL_OUT;
    p.onCourt = teams[p.teamId]?.onCourt.includes(p.playerId) ?? false;
    if (teams[p.teamId]) teams[p.teamId].pts += p.pts;
  }

  return { period, clock: nowClock ?? clock, started, periodOpen, players, teams, effective };
}

export function mmss(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The last event that can still be undone (not already voided, not a correction). */
export function lastUndoable(state: GameState): GameEvent | undefined {
  for (let i = state.effective.length - 1; i >= 0; i--) {
    const e = state.effective[i];
    if (e.type !== 'adj' && e.type !== 'period_start' && e.type !== 'clock' && e.type !== 'tag') return e;
  }
  return undefined;
}
