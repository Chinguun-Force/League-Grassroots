// GET /api/v1/games/:id — full box score (id = League id or Grassroots external id)
import { supabaseAdmin } from '@/lib/supabase/admin';
import { GAME_COLUMNS, loadBoxScores } from '@/lib/league/boxscore';
import { apiKeyOk, json, unauthorized } from '@/lib/league/api-auth';

export const dynamic = 'force-dynamic';
const UUID = /^[0-9a-f-]{36}$/i;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!apiKeyOk(req)) return unauthorized();
  const { id } = await params;
  const db = supabaseAdmin();
  const { data, error } = await db.from('games').select(GAME_COLUMNS).eq(UUID.test(id) ? 'id' : 'external_id', id).maybeSingle();
  if (error) return json({ error: error.message }, { status: 500 });
  if (!data) return json({ error: 'not_found' }, { status: 404 });
  const [box] = await loadBoxScores(db, [data]);
  return json(box);
}
