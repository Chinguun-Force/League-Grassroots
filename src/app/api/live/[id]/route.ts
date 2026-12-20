// Public live data for one game (only games a moderator marked public). The CDN keeps each answer
// for a second, so thousands of viewers polling cost about one database read per second.
import { NextResponse } from 'next/server';
import { loadLiveFeed } from '@/lib/live/feed';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const feed = await loadLiveFeed(id);
  if (!feed) return NextResponse.json({ error: 'Олдсонгүй' }, { status: 404, headers: { 'Cache-Control': 'public, s-maxage=10' } });
  return NextResponse.json(feed, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=1, stale-while-revalidate=4' } });
}
