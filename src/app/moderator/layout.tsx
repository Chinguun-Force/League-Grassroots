import type { Metadata } from 'next';
import { requireRole } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';

export const metadata: Metadata = { title: 'Grassroots League · Модератор' };

export default async function ModeratorLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRole('moderator', 'statistician');
  return <ConsoleShell me={me}>{children}</ConsoleShell>;
}
