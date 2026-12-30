// Left navigation shared by the super admin, moderator and registrar consoles.
import Link from 'next/link';
import type { Profile } from '@/lib/auth';
import { ROLE_LABEL } from '@/lib/roles';
import { signOut } from '@/lib/session-actions';
import { Submit } from './Submit';

const SECTIONS = [
  { href: '/admin/activity', label: 'Хяналт', roles: ['super_admin'] },
  { href: '/admin/users', label: 'Хэрэглэгчид', roles: ['super_admin'] },
  { href: '/', label: 'Оноо бүртгэх', roles: ['statistician'] },
  { href: '/moderator/tournaments', label: 'Тэмцээн, тоглолтын хуваарь', roles: ['super_admin', 'moderator', 'statistician'] },
  { href: '/registry', label: 'Сургууль, баг, тамирчид', roles: ['super_admin', 'registrar'] },
] as const;

export function ConsoleShell({ me, children }: { me: Profile; children: React.ReactNode }) {
  const links = SECTIONS.filter((s) => (s.roles as readonly string[]).includes(me.role));
  return (
    <div className="moderator">
      <nav className="moderator-nav" aria-label="Цэс">
        <div className="col" style={{ gap: 2, padding: '0 6px 14px' }}>
          <strong style={{ fontSize: 18 }}>Grassroots League</strong>
          <div className="row" style={{ gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <small style={{ color: '#c9d4e5' }}>{ROLE_LABEL[me.role]} · {me.full_name}</small>
            <form action={signOut}>
              <Submit className="press" style={{ background: 'none', border: 0, color: '#F08A4B', fontWeight: 700, fontSize: 13, padding: 0, cursor: 'pointer' }} pending="Гарч байна…">Гарах</Submit>
            </form>
          </div>
        </div>
        {links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}
      </nav>
      <main className="moderator-main">{children}</main>
    </div>
  );
}
