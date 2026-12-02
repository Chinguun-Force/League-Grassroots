// GET /api/v1/changes?since=ISO — every game whose stats changed after `since`, with full box scores.
// Poll this (e.g. every 5–10 s) and store `cursor` for the next call.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { GAME_COLUMNS, loadBoxScores } from '@/lib/league/boxscore';
import { apiKeyOk, json, unauthorized } from '@/lib/league/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  if (!apiKeyOk(req)) return unauthorized();
  const since = new URL(req.url).searchParams.get('since') ?? '1970-01-01T00:00:00Z';
  const db = supabaseAdmin();
  const { data, error } = await db.from('games').select(GAME_COLUMNS).gt('stats_updated_at', since).order('stats_updated_at').limit(50);
  if (error) return json({ error: error.message }, { status: 500 });
  const rows = data ?? [];
  const cursor = rows.length ? rows[rows.length - 1].stats_updated_at : since;
  return json({ cursor, has_more: rows.length === 50, games: await loadBoxScores(db, rows) });
}
