// Builds the public box score that Grassroots reads. Runs on the server with the admin client.
import type { SupabaseClient } from '@supabase/supabase-js';
import { computeState } from '../stats/box';
import { eventFromRow } from '../data/rows';
import type { RosterEntry } from '../types';

export interface ApiPlayerLine {
  player_id: string;
  player_external_id: string | null; // Grassroots child id
  team_external_id: string | null;   // Grassroots class id
  name: string;
  jersey: number | null;
  on_court: boolean;
  seconds: number;
  pts: number;
  fg2m: number; fg2a: number; fg3m: number; fg3a: number; ftm: number; fta: number;
  oreb: number; dreb: number; reb: number;
  ast: number; stl: number; blk: number; tov: number; pf: number;
}

export interface ApiTeam { team_id: string; team_external_id: string | null; school: string; age_group: string; pts: number }

export interface ApiBoxScore {
  game_id: string;
  game_external_id: string | null;
  tournament: { id: string; name: string } | null;
  starts_at: string;
  court: string | null;
  age_group: string;
  stat_mode: 'full' | 'basic';
  status: 'scheduled' | 'live' | 'final';
  period: number;
  clock: number;
  home: ApiTeam;
  away: ApiTeam;
  players: ApiPlayerLine[];
  stats_updated_at: string | null;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export const GAME_COLUMNS = '*, tournament:tournaments(id, name), home:teams!games_home_team_id_fkey(*), away:teams!games_away_team_id_fkey(*)';

const PAGE = 1000;
async function fetchAll(query: () => any): Promise<{ data: any[]; error: { message: string } | null }> {
  const rows: any[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await query().range(from, from + PAGE - 1);
    if (error) return { data: rows, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE) return { data: rows, error: null };
  }
}

export async function loadBoxScores(db: SupabaseClient, games: any[]): Promise<ApiBoxScore[]> {
  if (!games.length) return [];
  const ids = games.map((g) => g.id);
  const teamIds = [...new Set(games.flatMap((g) => [g.home_team_id, g.away_team_id]))];
  // PostgREST returns at most 1000 rows per request, so page through every table.
  const [ev, ro, pl] = await Promise.all([
    fetchAll(() => db.from('game_events').select('*').in('game_id', ids).order('client_seq').order('id')),
    fetchAll(() => db.from('game_rosters').select('*').in('game_id', ids).order('game_id').order('player_id')),
    fetchAll(() => db.from('players').select('id, team_id, external_id, full_name, jersey').in('team_id', teamIds).order('id')),
  ]);
  for (const r of [ev, ro, pl]) if (r.error) throw new Error(r.error.message);
  const players = new Map((pl.data as any[]).map((p) => [p.id, p]));

  return games.map((g) => {
    const events = (ev.data as any[]).filter((e) => e.game_id === g.id).map(eventFromRow);
    const roster: RosterEntry[] = (ro.data as any[]).filter((r) => r.game_id === g.id)
      .map((r) => ({ playerId: r.player_id, teamId: r.team_id, jersey: r.jersey, isStarter: r.is_starter, source: r.source }));
    const s = computeState(events, roster, [g.home_team_id, g.away_team_id], g.period_seconds);
    const team = (t: any): ApiTeam => ({ team_id: t.id, team_external_id: t.external_id, school: t.school, age_group: t.age_group, pts: s.teams[t.id]?.pts ?? 0 });
    const teamExt = (id: string) => (id === g.home_team_id ? g.home : g.away)?.external_id ?? null;
    return {
      game_id: g.id,
      game_external_id: g.external_id,
      tournament: g.tournament ?? null,
      starts_at: g.starts_at,
      court: g.court,
      age_group: g.age_group,
      stat_mode: g.stat_mode,
      status: g.status,
      period: s.period,
      clock: s.clock,
      home: team(g.home),
      away: team(g.away),
      stats_updated_at: g.stats_updated_at,
      players: Object.values(s.players)
        .filter((l) => l.seconds > 0 || l.pts > 0 || l.onCourt || l.reb + l.as + l.st + l.bl + l.to + l.pf > 0)
        .map((l) => {
          const p = players.get(l.playerId);
          return {
            player_id: l.playerId, player_external_id: p?.external_id ?? null, team_external_id: teamExt(l.teamId),
            name: p?.full_name ?? '', jersey: p?.jersey ?? null, on_court: l.onCourt, seconds: l.seconds, pts: l.pts,
            fg2m: l.p2, fg2a: l.p2 + l.m2, fg3m: l.p3, fg3a: l.p3 + l.m3, ftm: l.p1, fta: l.p1 + l.m1,
            oreb: l.or, dreb: l.dr, reb: l.reb, ast: l.as, stl: l.st, blk: l.bl, tov: l.to, pf: l.pf,
          };
        }),
    };
  });
}

/** Sum of a child's lines across games. */
export function totals(lines: ApiPlayerLine[]) {
  const keys = ['seconds', 'pts', 'fg2m', 'fg2a', 'fg3m', 'fg3a', 'ftm', 'fta', 'oreb', 'dreb', 'reb', 'ast', 'stl', 'blk', 'tov', 'pf'] as const;
  const t: Record<string, number> = { games: lines.length };
  for (const k of keys) t[k] = lines.reduce((n, l) => n + l[k], 0);
  return t;
}
