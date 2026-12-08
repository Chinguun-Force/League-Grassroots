// The statistician screens talk only to this interface (see ./index.ts for the implementation in use).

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

