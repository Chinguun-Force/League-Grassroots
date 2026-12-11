import type { Metadata } from 'next';
import { requireRegistrar } from '@/lib/auth';
import { ConsoleShell } from '@/components/ConsoleShell';

export const metadata: Metadata = { title: 'Grassroots League · Бүртгэл' };

export default async function RegistryLayout({ children }: { children: React.ReactNode }) {
  const me = await requireRegistrar();
  return <ConsoleShell me={me}>{children}</ConsoleShell>;
}
