import type { Metadata } from 'next';
import { requireSuperAdmin } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';

export const metadata: Metadata = { title: 'Grassroots League · Супер админ' };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const me = await requireSuperAdmin();
  return <ConsoleShell me={me}>{children}</ConsoleShell>;
}
