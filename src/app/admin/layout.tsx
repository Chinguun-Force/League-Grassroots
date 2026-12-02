import Link from 'next/link';
import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/auth';
import { signOut } from './actions';

export const metadata: Metadata = { title: 'Grassroots League · Админ' };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireAdmin();
  return (
    <div className="admin">
      <nav className="admin-nav" aria-label="Админ цэс">
        <div className="col" style={{ gap: 2, padding: '0 6px 14px' }}>
          <strong style={{ fontSize: 18 }}>Grassroots League</strong>
          <small style={{ color: '#c9d4e5' }}>Админ · {me.full_name}</small>
        </div>
        <Link href="/admin/tournaments">Тэмцээн</Link>
        <Link href="/admin/statisticians">Статистикчид</Link>
        <Link href="/admin/grassroots">Grassroots өгөгдөл</Link>
        <Link href="/admin/api">API (Grassroots-д)</Link>
        <form action={signOut} style={{ marginTop: 'auto' }}>
          <button className="press" style={{ background: 'none', border: 0, color: '#F08A4B', fontWeight: 700, fontSize: 15, padding: '12px 12px', cursor: 'pointer' }}>Гарах</button>
        </form>
      </nav>
      <main className="admin-main">{children}</main>
    </div>
  );
}
