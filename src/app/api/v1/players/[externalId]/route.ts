// GET /api/v1/players/:externalId — one child's stats per game + totals (Grassroots child id)
import { supabaseAdmin } from '@/lib/supabase/admin';
import { GAME_COLUMNS, loadBoxScores, totals } from '@/lib/league/boxscore';
import { apiKeyOk, json, unauthorized } from '@/lib/league/api-auth';

export const dynamic = 'force-dynamic';

export async function GET(req: Request, { params }: { params: Promise<{ externalId: string }> }) {
  if (!apiKeyOk(req)) return unauthorized();
  const { externalId } = await params;
  const db = supabaseAdmin();
  const { data: player } = await db.from('players').select('id, team_id, full_name, jersey').eq('external_id', externalId).maybeSingle();
  if (!player) return json({ error: 'not_found' }, { status: 404 });
  const { data: games, error } = await db.from('games').select(GAME_COLUMNS)
    .or(`home_team_id.eq.${player.team_id},away_team_id.eq.${player.team_id}`)
    .neq('status', 'scheduled').order('starts_at');
  if (error) return json({ error: error.message }, { status: 500 });
  const boxes = await loadBoxScores(db, games ?? []);
  const lines = boxes.flatMap((b) => b.players.filter((l) => l.player_id === player.id).map((l) => ({
    game_id: b.game_id, game_external_id: b.game_external_id, starts_at: b.starts_at, status: b.status,
    opponent: b.home.team_id === player.team_id ? b.away.school : b.home.school, ...l,
  })));
  return json({ player_external_id: externalId, name: player.full_name, jersey: player.jersey, games: lines, totals: totals(lines) });
}
