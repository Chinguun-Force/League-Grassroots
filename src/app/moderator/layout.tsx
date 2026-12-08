import Link from 'next/link';
import type { Metadata } from 'next';
import { requireModerator } from '@/lib/auth';
import { signOut } from './actions';
import { Submit } from '@/components/Submit';

export const metadata: Metadata = { title: 'Grassroots League · Модератор' };

export default async function ModeratorLayout({ children }: { children: React.ReactNode }) {
  const me = await requireModerator();
  return (
    <div className="moderator">
      <nav className="moderator-nav" aria-label="Модераторын цэс">
        <div className="col" style={{ gap: 2, padding: '0 6px 14px' }}>
          <strong style={{ fontSize: 18 }}>Grassroots League</strong>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <small style={{ color: '#c9d4e5' }}>Модератор · {me.full_name}</small>
            <form action={signOut}>
              <Submit className="press" style={{ background: 'none', border: 0, color: '#F08A4B', fontWeight: 700, fontSize: 13, padding: 0, cursor: 'pointer' }} pending="Гарч байна…">Гарах</Submit>
            </form>
          </div>
        </div>
        <Link href="/moderator/tournaments">Тэмцээн</Link>
        <Link href="/moderator/statisticians">Статистикчид</Link>
        <Link href="/moderator/grassroots">Grassroots өгөгдөл</Link>
      </nav>
      <main className="moderator-main">{children}</main>
    </div>
  );
}
