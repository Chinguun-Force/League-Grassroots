import { notFound } from 'next/navigation';
import { loadLiveFeed } from '@/lib/live/feed';
import { LiveView } from './LiveView';

type P = Promise<{ id: string }>;
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: P }) {
  const feed = await loadLiveFeed((await params).id);
  return { title: feed ? `${feed.home.school} – ${feed.away.school} · Шууд · Grassroots League` : 'Grassroots League' };
}

export default async function LivePage({ params }: { params: P }) {
  const { id } = await params;
  const feed = await loadLiveFeed(id);
  if (!feed) notFound();
  return <LiveView id={id} initial={feed} />;
}
