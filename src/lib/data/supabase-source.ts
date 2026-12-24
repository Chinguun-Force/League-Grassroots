'use client';

import type { SupabaseClient } from '@supabase/supabase-js';
import { supabaseBrowser } from '../supabase/client';
import type { CorrectionRequest, Game, GameBundle, GameEvent, GameStatus, Player, RosterEntry, Team } from '../types';
import type { DataSource } from './source';
import { eventFromRow } from './rows';

const team = (r: any): Team => ({ id: r.id, school: r.school, district: r.district, ageGroup: r.age_group, coachName: r.coach_name });

const game = (r: any): Game => ({
  id: r.id,
  tournamentName: r.tournament?.name ?? '',
  startsAt: r.starts_at,
  court: r.court,
  ageGroup: r.age_group,
  statMode: r.stat_mode,
  periods: r.periods,
  periodSeconds: r.period_seconds,
  status: r.status,
  home: team(r.home),
  away: team(r.away),
  statisticianId: r.statistician_id ?? null,
});

const player = (r: any): Player => ({
  id: r.id, teamId: r.team_id, fullName: r.full_name, jersey: r.jersey, examPassed: r.exam_passed, paid: r.paid,
});

const roster = (r: any): RosterEntry => ({
  playerId: r.player_id, teamId: r.team_id, jersey: r.jersey, isStarter: r.is_starter, source: r.source,
});

const request = (r: any): CorrectionRequest => ({
  id: r.id, gameId: r.game_id, playerId: r.player_id, kind: r.kind, message: r.message, coachName: r.coach_name,
  status: r.status, answer: r.answer, createdAt: r.created_at,
});

const eventToRow = (e: GameEvent) => ({
  id: e.id, game_id: e.gameId, client_seq: e.clientSeq, period: e.period, clock: e.clock, type: e.type,
  team_id: e.teamId ?? null, player_id: e.playerId ?? null, player_in_id: e.playerInId ?? null, ref_id: e.refId ?? null,
  stat_key: e.statKey ?? null, delta: e.delta ?? null, reason: e.reason ?? null, request_id: e.requestId ?? null,
  ...(e.tags ? { tags: e.tags } : {}),
});

const GAME_SELECT = '*, tournament:tournaments(name), home:teams!games_home_team_id_fkey(*), away:teams!games_away_team_id_fkey(*)';

function check<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data;
}

export class SupabaseSource implements DataSource {
  constructor(private db: SupabaseClient = supabaseBrowser()) {}

  async lockHolder(gameId: string, deviceId: string): Promise<string | null> {
    const { data: who, error } = await this.db.rpc('game_lock_holder', { g: gameId, device: deviceId });
    if (error) return null;
    return (who as string | null) ?? null;
  }

  async updatePlayer(playerId: string, fullName: string, jersey: number | null): Promise<Player> {
    const { data: row, error } = await this.db.rpc('stat_update_player', { p_player: playerId, p_name: fullName, p_jersey: jersey });
    if (error) throw new Error(error.message);
    return player(row);
  }

  async pushClock(gameId: string, period: number, seconds: number, running: boolean): Promise<void> {
    const { error } = await this.db.rpc('set_game_clock', { p_game: gameId, p_period: period, p_seconds: seconds, p_running: running });
    if (error) throw new Error(error.message);
  }

  async listMyGames(): Promise<Game[]> {
    const rows = check(await this.db.from('games').select(GAME_SELECT).order('starts_at'));
    return (rows as any[]).map(game);
  }

  async getGameBundle(gameId: string): Promise<GameBundle> {
    const g = check(await this.db.from('games').select(GAME_SELECT).eq('id', gameId).single());
    const [players, rosterRows, events, requests] = await Promise.all([
      this.db.from('players').select('*').in('team_id', [(g as any).home_team_id, (g as any).away_team_id]).order('jersey'),
      this.db.from('game_rosters').select('*').eq('game_id', gameId),
      this.db.from('game_events').select('*').eq('game_id', gameId).order('client_seq'),
      this.db.from('correction_requests').select('*').eq('game_id', gameId).order('created_at', { ascending: false }),
    ]);
    return {
      game: game(g),
      players: (check(players) as any[]).map(player),
      roster: (check(rosterRows) as any[]).map(roster),
      events: (check(events) as any[]).map(eventFromRow),
      requests: (check(requests) as any[]).map(request),
    };
  }

  async pushEvents(events: GameEvent[]): Promise<void> {
    if (!events.length) return;
    const { error } = await this.db.from('game_events').upsert(events.map(eventToRow), { onConflict: 'id', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  }

  async setGameStatus(gameId: string, status: GameStatus, deviceId: string): Promise<void> {
    const { error } = await this.db.rpc('set_game_state', { g: gameId, new_status: status, device: deviceId });
    if (error) throw new Error(error.message);
  }

  async heartbeat(gameId: string, deviceId: string): Promise<void> {
    await this.db.rpc('heartbeat', { g: gameId, device: deviceId });
  }

  async saveStarters(gameId: string, teamId: string, entries: RosterEntry[]): Promise<void> {
    const rows = entries.map((e) => ({
      game_id: gameId, team_id: teamId, player_id: e.playerId, jersey: e.jersey, is_starter: e.isStarter, source: 'statistician',
    }));
    const { error } = await this.db.from('game_rosters').upsert(rows, { onConflict: 'game_id,player_id' });
    if (error) throw new Error(error.message);
  }

  async remindCoach(gameId: string, teamId: string): Promise<void> {
    const { error } = await this.db.from('outbox').insert({ kind: 'roster_reminder', game_id: gameId, payload: { team_id: teamId } });
    if (error) throw new Error(error.message);
  }

  async answerRequest(requestId: string, status: 'applied' | 'rejected', answer: string): Promise<CorrectionRequest> {
    const { data: { user } } = await this.db.auth.getUser();
    const row = check(await this.db.from('correction_requests')
      .update({ status, answer, answered_by: user?.id, answered_at: new Date().toISOString() })
      .eq('id', requestId).select('*').single());
    await this.db.from('outbox').insert({ kind: 'request_answer', game_id: (row as any).game_id, payload: { request_id: requestId, status } });
    return request(row);
  }
}
