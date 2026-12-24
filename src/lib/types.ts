// Domain types shared by every data source (Supabase today, Grassroots API later).

/** Age group × gender: U13B = U13 boys, U13G = U13 girls. */
export type AgeGroup = `U${11 | 13 | 15 | 18}${'B' | 'G'}`;
export type GameStatus = 'scheduled' | 'live' | 'final';
export type StatMode = 'full' | 'basic';

export interface Team {
  id: string;
  school: string;
  district?: string | null;
  ageGroup: AgeGroup;
  coachName?: string | null;
}

export interface Player {
  id: string;
  teamId: string;
  fullName: string;
  jersey: number | null;
  examPassed: boolean;
  paid: boolean;
}

export interface RosterEntry {
  playerId: string;
  teamId: string;
  jersey: number | null;
  isStarter: boolean;
  source: 'coach' | 'statistician';
}

export interface Game {
  id: string;
  tournamentName: string;
  startsAt: string;
  court: string | null;
  ageGroup: AgeGroup;
  statMode: StatMode;
  periods: number;
  periodSeconds: number;
  status: GameStatus;
  home: Team;
  away: Team;
  /** the statistician the moderator assigned; any statistician may still score or fix the game */
  statisticianId?: string | null;
}

/** Shot / play events a statistician taps. */
export const PLAY_TYPES = ['p2', 'm2', 'p3', 'm3', 'p1', 'm1', 'or', 'dr', 'as', 'st', 'bl', 'to', 'pf'] as const;
export type PlayType = (typeof PLAY_TYPES)[number];
export type EventType = PlayType | 'sub' | 'timeout' | 'period_start' | 'period_end' | 'void' | 'adj' | 'clock' | 'tag';

/** Stat keys that can be corrected afterwards. */
export type StatKey = PlayType;

export interface GameEvent {
  id: string;
  gameId: string;
  clientSeq: number;
  period: number;
  clock: number; // seconds left in the period
  type: EventType;
  teamId?: string | null;
  playerId?: string | null; // null on a team event (team rebound, timeout)
  playerInId?: string | null; // 'sub'
  refId?: string | null; // 'void'
  statKey?: StatKey | null; // 'adj'
  delta?: number | null; // 'adj'
  reason?: string | null; // 'adj'
  requestId?: string | null;
  tags?: ShotTag[] | null; // 'tag'
}

export type ShotTag = 'paint' | 'fastbreak';

export interface CorrectionRequest {
  id: string;
  gameId: string;
  playerId: string | null;
  kind: string;
  message: string;
  coachName: string | null;
  status: 'pending' | 'applied' | 'rejected';
  answer: string | null;
  createdAt: string;
}

/** Everything the live screen needs for one game. */
export interface GameBundle {
  game: Game;
  players: Player[];
  roster: RosterEntry[];
  events: GameEvent[];
  requests: CorrectionRequest[];
}
