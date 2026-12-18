// Tournament results: game scores, standings per category and player totals, computed from the event log.
// Runs on the server with the signed-in moderator's client (RLS lets moderators read every game).
import type { SupabaseClient } from '@supabase/supabase-js';
import { computeState } from '../stats/box';
import { eventFromRow } from '../data/rows';
import { CATEGORIES } from './categories';
import type { AgeGroup, GameStatus, RosterEntry } from '../types';

/** FIBA: a win is 2 classification points, a loss 1. */
export const WIN_POINTS = 2;
export const LOSS_POINTS = 1;

export interface GameResult {
  id: string;
  startsAt: string;
  court: string | null;
  ageGroup: AgeGroup;
  status: GameStatus;
  home: { id: string; school: string; pts: number };
  away: { id: string; school: string; pts: number };
}

export interface Standing {
  teamId: string;
  school: string;
  played: number;
  won: number;
  lost: number;
  drawn: number;
  pointsFor: number;
  pointsAgainst: number;
  diff: number;
  points: number;
}

export interface PlayerTotal {
  playerId: string;
  name: string;
  jersey: number | null;
  school: string;
  ageGroup: AgeGroup;
  games: number;
  seconds: number;
  pts: number;
  fg2: string; fg3: string; ft: string;
  reb: number; ast: number; stl: number; blk: number; tov: number; pf: number;
  or: number; dr: number;
  fgm: number; fga: number; tpm: number; tpa: number; ftm: number; fta: number;
}

/** Per-game average of a total, one decimal. */
export const perGame = (total: number, games: number) => (games ? Math.round((10 * total) / games) / 10 : 0);
export const pctOf = (m: number, a: number) => (a ? Math.round((1000 * m) / a) / 10 : null);

/** The five leader boards the league asked for: points, rebounds, assists, steals, blocks — by per-game average. */
export const LEADER_STATS: { key: 'pts' | 'reb' | 'ast' | 'stl' | 'blk'; label: string }[] = [
  { key: 'pts', label: 'Оноо' }, { key: 'reb', label: 'Самбар' }, { key: 'ast', label: 'Ассист' },
  { key: 'stl', label: 'Бөмбөг таслалт' }, { key: 'blk', label: 'Хаалт' },
];
export function leaders(players: PlayerTotal[], key: (typeof LEADER_STATS)[number]['key'], n = 5): PlayerTotal[] {
  return players.filter((p) => p.games > 0 && p[key] > 0)
    .sort((a, b) => perGame(b[key], b.games) - perGame(a[key], a.games) || b[key] - a[key] || a.name.localeCompare(b.name, 'mn'))
    .slice(0, n);
}

export interface TournamentResults {
  games: GameResult[];
  standings: { ageGroup: AgeGroup; rows: Standing[] }[];
  players: PlayerTotal[];
}

/* eslint-disable @typescript-eslint/no-explicit-any */
const PAGE = 1000;
async function fetchAll(query: () => any): Promise<any[]> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query().range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return rows;
  }
}

export async function loadResults(db: SupabaseClient, tournamentId: string): Promise<TournamentResults> {
  const games = await fetchAll(() => db.from('games')
    .select('id, starts_at, court, age_group, status, period_seconds, home_team_id, away_team_id, home:teams!games_home_team_id_fkey(id, school), away:teams!games_away_team_id_fkey(id, school)')
    .eq('tournament_id', tournamentId).order('starts_at').order('id'));
  const ids = games.map((g) => g.id);
  if (!ids.length) return { games: [], standings: [], players: [] };
  const teamIds = [...new Set(games.flatMap((g) => [g.home_team_id, g.away_team_id]))];
  const [events, rosters, players] = await Promise.all([
    fetchAll(() => db.from('game_events').select('*').in('game_id', ids).order('client_seq').order('id')),
    fetchAll(() => db.from('game_rosters').select('*').in('game_id', ids).order('game_id').order('player_id')),
    fetchAll(() => db.from('players').select('id, team_id, full_name, jersey').in('team_id', teamIds).order('id')),
  ]);
  const playerBy = new Map(players.map((p) => [p.id, p]));
  const school = new Map<string, string>(games.flatMap((g) => [[g.home.id, g.home.school], [g.away.id, g.away.school]]));

  const results: GameResult[] = [];
  const totals = new Map<string, PlayerTotal & { m2: number; a2: number; m3: number; a3: number; m1: number; a1: number }>();
  for (const g of games) {
    const ev = events.filter((e) => e.game_id === g.id).map(eventFromRow);
    const roster: RosterEntry[] = rosters.filter((r) => r.game_id === g.id)
      .map((r) => ({ playerId: r.player_id, teamId: r.team_id, jersey: r.jersey, isStarter: r.is_starter, source: r.source }));
    const s = computeState(ev, roster, [g.home_team_id, g.away_team_id], g.period_seconds);
    results.push({
      id: g.id, startsAt: g.starts_at, court: g.court, ageGroup: g.age_group, status: g.status,
      home: { id: g.home_team_id, school: g.home.school, pts: s.teams[g.home_team_id]?.pts ?? 0 },
      away: { id: g.away_team_id, school: g.away.school, pts: s.teams[g.away_team_id]?.pts ?? 0 },
    });
    if (g.status === 'scheduled') continue;
    for (const l of Object.values(s.players)) {
      const played = l.seconds > 0 || l.pts > 0 || l.reb + l.as + l.st + l.bl + l.to + l.pf > 0;
      if (!played) continue;
      const p = playerBy.get(l.playerId);
      const t = totals.get(l.playerId) ?? {
        playerId: l.playerId, name: p?.full_name ?? '', jersey: p?.jersey ?? null, school: school.get(l.teamId) ?? '', ageGroup: g.age_group,
        games: 0, seconds: 0, pts: 0, fg2: '', fg3: '', ft: '', reb: 0, ast: 0, stl: 0, blk: 0, tov: 0, pf: 0,
        or: 0, dr: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, ftm: 0, fta: 0,
        m2: 0, a2: 0, m3: 0, a3: 0, m1: 0, a1: 0,
      };
      t.games += 1; t.seconds += l.seconds; t.pts += l.pts;
      t.m2 += l.p2; t.a2 += l.p2 + l.m2; t.m3 += l.p3; t.a3 += l.p3 + l.m3; t.m1 += l.p1; t.a1 += l.p1 + l.m1;
      t.or += l.or; t.dr += l.dr;
      t.reb += l.reb; t.ast += l.as; t.stl += l.st; t.blk += l.bl; t.tov += l.to; t.pf += l.pf;
      totals.set(l.playerId, t);
    }
  }

  // standings: final games only
  const table = new Map<string, Standing & { ageGroup: AgeGroup }>();
  const row = (id: string, ag: AgeGroup) => {
    if (!table.has(id)) table.set(id, { teamId: id, school: school.get(id) ?? '', ageGroup: ag, played: 0, won: 0, lost: 0, drawn: 0, pointsFor: 0, pointsAgainst: 0, diff: 0, points: 0 });
    return table.get(id)!;
  };
  for (const r of results) {
    const h = row(r.home.id, r.ageGroup), a = row(r.away.id, r.ageGroup);
    if (r.status !== 'final') continue;
    for (const [me, us, them] of [[h, r.home.pts, r.away.pts], [a, r.away.pts, r.home.pts]] as const) {
      me.played += 1; me.pointsFor += us; me.pointsAgainst += them;
      if (us > them) { me.won += 1; me.points += WIN_POINTS; }
      else if (us < them) { me.lost += 1; me.points += LOSS_POINTS; }
      else { me.drawn += 1; me.points += LOSS_POINTS; }
    }
  }
  for (const t of table.values()) t.diff = t.pointsFor - t.pointsAgainst;
  const standings = CATEGORIES
    .map((ag) => ({
      ageGroup: ag,
      rows: [...table.values()].filter((t) => t.ageGroup === ag)
        .sort((x, y) => y.points - x.points || y.diff - x.diff || y.pointsFor - x.pointsFor || x.school.localeCompare(y.school, 'mn')),
    }))
    .filter((s) => s.rows.length);

  const frac = (m: number, a: number) => `${m}-${a}`;
  const playersOut = [...totals.values()]
    .map(({ m2, a2, m3, a3, m1, a1, ...t }) => ({
      ...t, fg2: frac(m2, a2), fg3: frac(m3, a3), ft: frac(m1, a1),
      fgm: m2 + m3, fga: a2 + a3, tpm: m3, tpa: a3, ftm: m1, fta: a1,
    }))
    .sort((x, y) => CATEGORIES.indexOf(x.ageGroup) - CATEGORIES.indexOf(y.ageGroup) || y.pts - x.pts || x.name.localeCompare(y.name, 'mn'));

  return { games: results, standings, players: playersOut };
}

/** CSV that Excel opens with Cyrillic intact (UTF-8 BOM, ; is not needed: comma + quotes). */
export function toCsv(header: string[], rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    const s = v === null ? '' : String(v);
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}
