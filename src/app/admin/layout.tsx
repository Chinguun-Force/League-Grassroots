import Link from 'next/link';
import { requireAdmin } from '@/lib/auth';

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
        <Link href="/" style={{ marginTop: 'auto', color: '#F08A4B' }}>Статистикчийн дэлгэц →</Link>
      </nav>
      <main className="admin-main">{children}</main>
    </div>
  );
}
