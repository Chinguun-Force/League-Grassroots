// Official game report (FIBA-style box score): everything computeState gives, plus what needs a replay
// of the scoring timeline — points per period, +/- , bench and second-chance points, leads and runs.
import { computeState, MADE, type GameState, type PlayerLine } from './box';
import type { GameEvent, PlayType, RosterEntry } from '../types';

export interface TeamReport {
  teamId: string;
  pts: number;
  periodPts: number[]; // points scored in each period (index 0 = 1st)
  benchPts: number;
  secondChancePts: number;
  pointsOffTurnovers: number;
  pointsInPaint: number;
  fastBreakPts: number;
  biggestLead: number;
  biggestRun: number;
  timeLeading: number; // seconds
  teamRebounds: number;
}

export interface GameReport {
  state: GameState;
  periods: number; // periods actually played (at least the scheduled number)
  teams: Record<string, TeamReport>;
  plusMinus: Record<string, number>;
  starters: Set<string>;
  leadChanges: number;
  timesTied: number;
}

const OPP = (teamIds: [string, string], t: string) => (t === teamIds[0] ? teamIds[1] : teamIds[0]);

export function gameReport(
  events: GameEvent[],
  roster: RosterEntry[],
  teamIds: [string, string],
  periodSeconds: number,
  scheduledPeriods: number,
): GameReport {
  const state = computeState(events, roster, teamIds, periodSeconds);
  const starters = new Set(roster.filter((r) => r.isStarter).map((r) => r.playerId));
  const teamOf = Object.fromEntries(roster.map((r) => [r.playerId, r.teamId]));

  let periods = scheduledPeriods;
  for (const e of state.effective) periods = Math.max(periods, e.period);
  const teams: Record<string, TeamReport> = {};
  for (const t of teamIds) {
    teams[t] = {
      teamId: t, pts: state.teams[t]?.pts ?? 0, periodPts: Array(periods).fill(0), benchPts: 0, secondChancePts: 0,
      pointsOffTurnovers: 0, pointsInPaint: 0, fastBreakPts: 0, biggestLead: 0, biggestRun: 0, timeLeading: 0, teamRebounds: state.teams[t]?.teamRebounds ?? 0,
    };
  }
  for (const p of Object.values(state.players)) {
    if (!starters.has(p.playerId) && teams[p.teamId]) teams[p.teamId].benchPts += p.pts;
  }

  // replay: who is on court, the score, and possession hints
  const onCourt: Record<string, string[]> = Object.fromEntries(teamIds.map((t) => [t, roster.filter((r) => r.teamId === t && r.isStarter).map((r) => r.playerId)]));
  const plusMinus: Record<string, number> = {};
  const score: Record<string, number> = Object.fromEntries(teamIds.map((t) => [t, 0]));
  const secondChance: Record<string, boolean> = Object.fromEntries(teamIds.map((t) => [t, false]));
  // possession that started from the other team's turnover
  const offTurnover: Record<string, boolean> = Object.fromEntries(teamIds.map((t) => [t, false]));
  // shot tags: the latest 'tag' event for a shot wins (an empty list clears it)
  const tagsOf = new Map<string, string[]>();
  for (const e of state.effective) if (e.type === 'tag' && e.refId) tagsOf.set(e.refId, e.tags ?? []);
  let leader: string | null = null; // team ahead, null when tied
  let lastLeader: string | null = null; // last team that was ahead
  let leadChanges = 0;
  let timesTied = 0;
  let runTeam: string | null = null;
  let run = 0;
  let lastElapsed = 0;
  const elapsedAt = (e: GameEvent) => (e.period - 1) * periodSeconds + (periodSeconds - e.clock);

  for (const e of state.effective) {
    const t = e.type;
    if (t === 'sub' && e.teamId && e.playerId && e.playerInId) {
      const list = onCourt[e.teamId];
      const i = list?.indexOf(e.playerId) ?? -1;
      if (i >= 0) list[i] = e.playerInId;
      continue;
    }
    if (t === 'period_start' || t === 'period_end') {
      for (const k of teamIds) { secondChance[k] = false; offTurnover[k] = false; }
      continue;
    }
    const team = e.teamId ?? (e.playerId ? teamOf[e.playerId] : undefined);
    if (!team || !teams[team]) continue;
    const opp = OPP(teamIds, team);

    if (t === 'or') { secondChance[team] = true; continue; }
    if (t === 'dr') { secondChance[opp] = false; offTurnover[opp] = false; continue; }
    if (t === 'st') { secondChance[opp] = false; offTurnover[opp] = false; offTurnover[team] = true; continue; }
    if (t === 'to') { secondChance[team] = false; offTurnover[team] = false; offTurnover[opp] = true; continue; }

    const pts = MADE[t as PlayType];
    if (!pts) continue;
    // time leading, up to this basket
    const now = elapsedAt(e);
    if (leader) teams[leader].timeLeading += Math.max(0, now - lastElapsed);
    lastElapsed = now;

    score[team] += pts;
    teams[team].periodPts[e.period - 1] = (teams[team].periodPts[e.period - 1] ?? 0) + pts;
    if (secondChance[team]) teams[team].secondChancePts += pts;
    if (offTurnover[team]) teams[team].pointsOffTurnovers += pts;
    const tags = tagsOf.get(e.id) ?? [];
    if (t === 'p2' && tags.includes('paint')) teams[team].pointsInPaint += pts;
    if (t !== 'p1' && tags.includes('fastbreak')) teams[team].fastBreakPts += pts;
    if (t !== 'p1') { secondChance[team] = false; offTurnover[team] = false; }
    secondChance[opp] = false;
    offTurnover[opp] = false;
    for (const pid of onCourt[team] ?? []) plusMinus[pid] = (plusMinus[pid] ?? 0) + pts;
    for (const pid of onCourt[opp] ?? []) plusMinus[pid] = (plusMinus[pid] ?? 0) - pts;

    run = runTeam === team ? run + pts : pts;
    runTeam = team;
    teams[team].biggestRun = Math.max(teams[team].biggestRun, run);
    const margin = score[team] - score[opp];
    if (margin > 0) teams[team].biggestLead = Math.max(teams[team].biggestLead, margin);
    const nowLeader = margin > 0 ? team : margin < 0 ? opp : null;
    if (nowLeader === null && leader !== null) timesTied += 1;
    // a lead change: a team goes ahead when the last team that led was the other one (directly or across a tie)
    if (nowLeader !== null && lastLeader !== null && nowLeader !== lastLeader) leadChanges += 1;
    if (nowLeader !== null) lastLeader = nowLeader;
    leader = nowLeader;
  }
  // time leading up to the end of the last event
  const last = state.effective[state.effective.length - 1];
  if (last && leader) teams[leader].timeLeading += Math.max(0, elapsedAt(last) - lastElapsed);

  return { state, periods, teams, plusMinus, starters, leadChanges, timesTied };
}

/** "4/9" and percentage helpers for the report tables */
export const made = (m: number, a: number) => `${m}/${a}`;
export const pct = (m: number, a: number) => (a ? ((100 * m) / a).toFixed(1) : '');
export function shooting(p: Pick<PlayerLine, 'p2' | 'm2' | 'p3' | 'm3' | 'p1' | 'm1'>) {
  const fgm = p.p2 + p.p3;
  const fga = fgm + p.m2 + p.m3;
  return {
    fgm, fga, p2a: p.p2 + p.m2, p3a: p.p3 + p.m3, fta: p.p1 + p.m1,
  };
}
