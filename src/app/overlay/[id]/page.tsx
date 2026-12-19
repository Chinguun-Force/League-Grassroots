import { notFound } from 'next/navigation';
import { loadLiveFeed } from '@/lib/live/feed';
import { Overlay } from './Overlay';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Overlay · Grassroots League', robots: { index: false } };

export default async function OverlayPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ pos?: string }> }) {
  const { id } = await params;
  const { pos } = await searchParams;
  const feed = await loadLiveFeed(id);
  if (!feed) notFound();
  return (
    <>
      {/* OBS shows the page over the video: no background anywhere */}
      <style>{'html,body{background:transparent!important}'}</style>
      <Overlay id={id} initial={feed} pos={pos === 'top' ? 'top' : 'bottom'} />
    </>
  );
}
