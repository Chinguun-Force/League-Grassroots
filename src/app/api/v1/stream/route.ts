// GET /api/v1/stream?since=ISO&game_id=  — real-time box scores as Server-Sent Events.
// Every change sends `event: boxscore` with `id: <cursor>`. The connection ends after ~4.5 min;
// EventSource reconnects by itself and sends Last-Event-ID, so nothing is missed.
import { supabaseAdmin } from '@/lib/supabase/admin';
import { GAME_COLUMNS, loadBoxScores } from '@/lib/league/boxscore';
import { apiKeyOk, unauthorized } from '@/lib/league/api-auth';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

const POLL_MS = 2000;
const LIFETIME_MS = 270_000;

export async function GET(req: Request) {
  if (!apiKeyOk(req)) return unauthorized();
  const url = new URL(req.url);
  let cursor = req.headers.get('last-event-id') ?? url.searchParams.get('since') ?? new Date().toISOString();
  const gameId = url.searchParams.get('game_id');
  const db = supabaseAdmin();
  const enc = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (s: string) => controller.enqueue(enc.encode(s));
      const started = Date.now();
      let lastPing = Date.now();
      send(': connected\n\n');
      try {
        while (!req.signal.aborted && Date.now() - started < LIFETIME_MS) {
          let q = db.from('games').select(GAME_COLUMNS).gt('stats_updated_at', cursor).order('stats_updated_at').limit(20);
          if (gameId) q = q.eq('id', gameId);
          const { data } = await q;
          if (data?.length) {
            for (const box of await loadBoxScores(db, data)) {
              cursor = box.stats_updated_at ?? cursor;
              send(`id: ${cursor}\nevent: boxscore\ndata: ${JSON.stringify(box)}\n\n`);
            }
          } else if (Date.now() - lastPing > 15000) {
            send(': ping\n\n');
            lastPing = Date.now();
          }
          await new Promise((r) => setTimeout(r, POLL_MS));
        }
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive' },
  });
}
