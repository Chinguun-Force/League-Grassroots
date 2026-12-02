// The app talks only to this interface. Today it is backed by Supabase;
// when the Grassroots API arrives, add an implementation in grassroots-source.ts
// and switch NEXT_PUBLIC_DATA_SOURCE — screens do not change.

import type { CorrectionRequest, Game, GameBundle, GameEvent, GameStatus, RosterEntry } from '../types';

export interface DataSource {
  /** Games assigned to the signed-in statistician, soonest first. */
  listMyGames(): Promise<Game[]>;
  getGameBundle(gameId: string): Promise<GameBundle>;

  /** Idempotent: events already stored (same id) are ignored. */
  pushEvents(events: GameEvent[]): Promise<void>;

  /** Moves the game to live/final and takes (or keeps) the one-device lock. */
  setGameStatus(gameId: string, status: GameStatus, deviceId: string): Promise<void>;
  heartbeat(gameId: string, deviceId: string): Promise<void>;

  /** Statistician fills starters for a team whose coach did not send them. */
  saveStarters(gameId: string, teamId: string, entries: RosterEntry[]): Promise<void>;
  remindCoach(gameId: string, teamId: string): Promise<void>;

  answerRequest(requestId: string, status: 'applied' | 'rejected', answer: string): Promise<CorrectionRequest>;
}

export class NotImplementedError extends Error {
  constructor(what: string) {
    super(`${what}: Grassroots API холболт хараахан хийгдээгүй`);
  }
}
