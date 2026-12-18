// Database row → domain mappers shared by the browser and the server.
import type { GameEvent } from '../types';

/* eslint-disable @typescript-eslint/no-explicit-any */
export const eventFromRow = (r: any): GameEvent => ({
  id: r.id, gameId: r.game_id, clientSeq: Number(r.client_seq), period: r.period, clock: r.clock, type: r.type,
  teamId: r.team_id, playerId: r.player_id, playerInId: r.player_in_id, refId: r.ref_id,
  statKey: r.stat_key, delta: r.delta, reason: r.reason, requestId: r.request_id, tags: r.tags ?? null,
});

