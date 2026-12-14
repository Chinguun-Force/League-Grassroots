import { describe, expect, it } from 'vitest';
import { computeState, lastUndoable } from './box';
import type { GameEvent, RosterEntry } from '../types';

const H = 'home', A = 'away';
const roster: RosterEntry[] = [
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((id, i) => ({ playerId: id, teamId: H, jersey: i + 1, isStarter: i < 5, source: 'coach' as const })),
  ...['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((id, i) => ({ playerId: id, teamId: A, jersey: i + 1, isStarter: i < 5, source: 'coach' as const })),
];
let seq = 0;
const ev = (p: Partial<GameEvent>): GameEvent => ({ id: `e${++seq}`, gameId: 'g', clientSeq: seq, period: 1, clock: 360, type: 'p2', ...p });

describe('computeState', () => {
  it('adds up points, shooting lines and team score', () => {
    const events = [
      ev({ type: 'period_start', clock: 360 }),
      ev({ type: 'p2', teamId: H, playerId: 'h1', clock: 340 }),
      ev({ type: 'm2', teamId: H, playerId: 'h1', clock: 330 }),
      ev({ type: 'p3', teamId: A, playerId: 'a1', clock: 320 }),
      ev({ type: 'p1', teamId: H, playerId: 'h2', clock: 300 }),
    ];
    const s = computeState(events, roster, [H, A], 360);
    expect(s.teams[H].pts).toBe(3);
    expect(s.teams[A].pts).toBe(3);
    expect(s.players.h1.fgm2).toBe('1-2');
    expect(s.players.a1.pts).toBe(3);
  });

  it('void removes an event (undo)', () => {
    const shot = ev({ type: 'p3', teamId: H, playerId: 'h1', clock: 200 });
    const s = computeState([ev({ type: 'period_start' }), shot, ev({ type: 'void', refId: shot.id, clock: 199 })], roster, [H, A], 360);
    expect(s.teams[H].pts).toBe(0);
  });

  it('a clock set back by hand does not lose or double minutes', () => {
    // clock ran on during a stoppage: last event at 200, then the statistician sets it back to 250
    const events = [
      ev({ type: 'period_start', period: 1, clock: 360 }),
      ev({ type: 'p2', teamId: H, playerId: 'h1', clock: 200 }), // h2 has 160 s so far
      ev({ type: 'clock', clock: 250 }), // set back by hand
      ev({ type: 'p2', teamId: H, playerId: 'h1', clock: 230 }),
      ev({ type: 'period_end', period: 1, clock: 100 }),
    ];
    const s = computeState(events, roster, [H, A], 360);
    // 360→200 (160 s) + 250→100 (150 s)
    expect(s.players.h2.seconds).toBe(310);
    expect(s.teams[H].pts).toBe(4);
    // live, right after the correction, clock running down from 250 to 240
    const live = computeState(events.slice(0, 3), roster, [H, A], 360, 240);
    expect(live.players.h2.seconds).toBe(170);
  });

  it('tracks minutes through substitutions and period ends', () => {
    const events = [
      ev({ type: 'period_start', period: 1, clock: 360 }),
      ev({ type: 'sub', teamId: H, playerId: 'h1', playerInId: 'h6', clock: 240 }), // h1 played 120 s
      ev({ type: 'period_end', period: 1, clock: 0 }), // h6 played 240 s
      ev({ type: 'period_start', period: 2, clock: 360 }),
    ];
    const s = computeState(events, roster, [H, A], 360, 300); // 60 s into period 2
    expect(s.players.h1.seconds).toBe(120);
    expect(s.players.h1.onCourt).toBe(false);
    expect(s.players.h6.seconds).toBe(300);
    expect(s.players.h2.seconds).toBe(420);
  });

  it('flags foul-out and counts team fouls per period', () => {
    const start = ev({ type: 'period_start' });
    const fouls = Array.from({ length: 5 }, (_, i) => ev({ type: 'pf', teamId: H, playerId: 'h2', clock: 300 - i }));
    const s = computeState([start, ...fouls], roster, [H, A], 360);
    expect(s.players.h2.fouledOut).toBe(true);
    expect(s.teams[H].foulsThisPeriod).toBe(5);
    const s2 = computeState([start, ...fouls, ev({ type: 'period_start', period: 2 })], roster, [H, A], 360);
    expect(s2.teams[H].foulsThisPeriod).toBe(0);
  });

  it('applies corrections and team events', () => {
    const s = computeState([
      ev({ type: 'period_start' }),
      ev({ type: 'dr', teamId: H, playerId: null }),
      ev({ type: 'timeout', teamId: A }),
      ev({ type: 'adj', teamId: H, playerId: 'h1', statKey: 'dr', delta: 1, reason: 'video' }),
      ev({ type: 'adj', teamId: H, playerId: 'h1', statKey: 'p2', delta: -1, reason: 'video' }),
    ], roster, [H, A], 360);
    expect(s.teams[H].teamRebounds).toBe(1);
    expect(s.teams[A].timeouts).toBe(1);
    expect(s.players.h1.dr).toBe(1);
    expect(s.players.h1.p2).toBe(0); // never below zero
  });

  it('lastUndoable skips corrections', () => {
    const shot = ev({ type: 'p2', teamId: H, playerId: 'h1' });
    const s = computeState([ev({ type: 'period_start' }), shot, ev({ type: 'adj', teamId: H, playerId: 'h1', statKey: 'dr', delta: 1, reason: 'x' })], roster, [H, A], 360);
    expect(lastUndoable(s)?.id).toBe(shot.id);
  });
});
