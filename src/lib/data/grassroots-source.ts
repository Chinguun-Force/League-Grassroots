// Placeholder for the Grassroots API. When the agency shares it:
//  1. Map their class → Team, child → Player, game → Game (keep their ids as external_id).
//  2. Rosters + starting 5 come from the coach screen in grassroots.mn.
//  3. Push our events (or a final box score) back so parents see stats and get notified.
//  4. Set NEXT_PUBLIC_DATA_SOURCE=grassroots.
// Until then every call fails loudly instead of silently returning fake data.

import type { DataSource } from './source';
import { NotImplementedError } from './source';

export class GrassrootsSource implements DataSource {
  listMyGames(): never { throw new NotImplementedError('listMyGames'); }
  getGameBundle(): never { throw new NotImplementedError('getGameBundle'); }
  pushEvents(): never { throw new NotImplementedError('pushEvents'); }
  setGameStatus(): never { throw new NotImplementedError('setGameStatus'); }
  heartbeat(): never { throw new NotImplementedError('heartbeat'); }
  saveStarters(): never { throw new NotImplementedError('saveStarters'); }
  remindCoach(): never { throw new NotImplementedError('remindCoach'); }
  answerRequest(): never { throw new NotImplementedError('answerRequest'); }
}
