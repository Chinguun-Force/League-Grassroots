// GET /api/v1/games?status=live|final|scheduled&since=ISO&tournament_id=
// Games with their current score. Add `include=boxscore` for full player lines.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { GAME_COLUMNS, loadBoxScores } from '@/lib/league/boxscore';
import { apiKeyOk, json, unauthorized } from '@/lib/league/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!apiKeyOk(req)) return unauthorized();
  const url = new URL(req.url);
  const db = supabaseAdmin();
  let q = db.from('games').select(GAME_COLUMNS).order('starts_at').limit(200);
  const status = url.searchParams.get('status');
  const since = url.searchParams.get('since');
  const tournament = url.searchParams.get('tournament_id');
  if (status) q = q.eq('status', status);
  if (since) q = q.gt('stats_updated_at', since);
  if (tournament) q = q.eq('tournament_id', tournament);
  const { data, error } = await q;
  if (error) return json({ error: error.message }, { status: 500 });
  const boxes = await loadBoxScores(db, data ?? []);
  const full = url.searchParams.get('include') === 'boxscore';
  return json({ games: full ? boxes : boxes.map(({ players, ...rest }) => rest) });
}
