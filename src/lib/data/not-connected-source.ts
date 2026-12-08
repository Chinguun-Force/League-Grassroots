'use client';
// DataSource for the statistician screens until a database is connected: every call fails with DbNotConnected.
// The archived Supabase implementation (a complete example of every method): archive/supabase/src/lib/data/supabase-source.ts
import type { DataSource } from './source';
import { DbNotConnected } from '../db/not-connected';

const fail = async (): Promise<never> => { throw new DbNotConnected(); };

export class NotConnectedSource implements DataSource {
  listMyGames = fail;
  getGameBundle = fail;
  pushEvents = fail;
  setGameStatus = fail;
  heartbeat = fail;
  saveStarters = fail;
  remindCoach = fail;
  answerRequest = fail;
}
