import { describe, expect, it } from 'vitest';
import { gameReport } from './report';
import type { GameEvent, RosterEntry } from '../types';

const H = 'home', A = 'away';
const roster: RosterEntry[] = [
  ...['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map((id, i) => ({ playerId: id, teamId: H, jersey: i + 1, isStarter: i < 5, source: 'coach' as const })),
  ...['a1', 'a2', 'a3', 'a4', 'a5', 'a6'].map((id, i) => ({ playerId: id, teamId: A, jersey: i + 1, isStarter: i < 5, source: 'coach' as const })),
];
let seq = 0;
const ev = (p: Partial<GameEvent>): GameEvent => ({ id: `e${++seq}`, gameId: 'g', clientSeq: seq, period: 1, clock: 360, type: 'p2', ...p });

describe('gameReport', () => {
  const events = [
    ev({ type: 'period_start', clock: 360 }),
    ev({ type: 'p2', teamId: H, playerId: 'h1', clock: 340 }), // 2-0 home leads
    ev({ type: 'm3', teamId: A, playerId: 'a1', clock: 320 }),
    ev({ type: 'or', teamId: A, playerId: 'a2', clock: 318 }),
    ev({ type: 'p2', teamId: A, playerId: 'a2', clock: 316 }), // 2-2 tied, 2 second-chance pts
    ev({ type: 'sub', teamId: H, playerId: 'h1', playerInId: 'h6', clock: 300 }),
    ev({ type: 'p3', teamId: A, playerId: 'a3', clock: 280 }), // 2-5 away leads: lead change
    ev({ type: 'period_end', clock: 0 }),
    ev({ type: 'period_start', period: 2, clock: 360 }),
    ev({ type: 'p3', teamId: H, playerId: 'h6', period: 2, clock: 300 }), // 5-5 tied (bench pts 3)
    ev({ type: 'p1', teamId: H, playerId: 'h6', period: 2, clock: 300 }), // 6-5 home leads again: lead change
    ev({ type: 'period_end', period: 2, clock: 0 }),
  ];
  const r = gameReport(events, roster, [H, A], 360, 2);

  it('splits points by period and finds bench and second-chance points', () => {
    expect(r.teams[H].periodPts).toEqual([2, 4]);
    expect(r.teams[A].periodPts).toEqual([5, 0]);
    expect(r.teams[H].benchPts).toBe(4);
    expect(r.teams[A].secondChancePts).toBe(2);
  });

  it('counts +/- only while on court', () => {
    expect(r.plusMinus.h1).toBe(2 - 2); // on court for 2-0 and 2-2, subbed before the 3
    expect(r.plusMinus.h6).toBe(-3 + 4); // came in: -3 then +4
    expect(r.plusMinus.a1).toBe(5 - 6);
  });

  it('counts ties, lead changes, runs and biggest leads', () => {
    expect(r.timesTied).toBe(2);
    expect(r.leadChanges).toBe(2);
    expect(r.teams[A].biggestRun).toBe(5);
    expect(r.teams[A].biggestLead).toBe(3);
    expect(r.teams[H].biggestLead).toBe(2);
    // home: 340→316 in Q1 (24 s) and 5:00 left in Q2 to the final buzzer (300 s); away: 2-5 at 4:40 in Q1 to the tie in Q2 (280 + 60 s)
    expect(r.teams[A].timeLeading).toBe(280 + 60);
    expect(r.teams[H].timeLeading).toBe(24 + 300);
  });

  it('finds points off turnovers, in the paint and on the fast break', () => {
    const start = [
      ev({ type: 'period_start', clock: 360 }),
      ev({ type: 'to', teamId: H, playerId: 'h1', clock: 260 }),
      ev({ type: 'st', teamId: A, playerId: 'a2', clock: 260 }),
    ];
    const shot = ev({ type: 'p2', teamId: A, playerId: 'a1', clock: 250 }); // 2 off the turnover (created in order: events sort by sequence)
    const tagged = [
      ...start,
      shot,
      ev({ type: 'tag', refId: shot.id, tags: ['fastbreak'], clock: 250 }),
      ev({ type: 'tag', refId: shot.id, tags: ['paint', 'fastbreak'], clock: 250 }), // latest wins
      ev({ type: 'p3', teamId: H, playerId: 'h2', clock: 230 }), // not off a turnover
      ev({ type: 'm2', teamId: A, playerId: 'a3', clock: 210 }),
      ev({ type: 'dr', teamId: H, playerId: 'h3', clock: 208 }),
      ev({ type: 'to', teamId: H, playerId: 'h3', clock: 200 }),
      ev({ type: 'm2', teamId: A, playerId: 'a3', clock: 190 }),
      ev({ type: 'or', teamId: A, playerId: 'a4', clock: 188 }),
      ev({ type: 'p2', teamId: A, playerId: 'a4', clock: 186 }), // same possession after the turnover: off TO and second chance
      ev({ type: 'p2', teamId: H, playerId: 'h4', clock: 170 }),
    ];
    const t = gameReport(tagged, roster, [H, A], 360, 4).teams;
    expect(t[A].pointsOffTurnovers).toBe(4);
    expect(t[H].pointsOffTurnovers).toBe(0);
    expect(t[A].pointsInPaint).toBe(2);
    expect(t[A].fastBreakPts).toBe(2);
    expect(t[A].secondChancePts).toBe(2);
  });
});
