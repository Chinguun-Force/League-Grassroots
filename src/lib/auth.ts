import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';
import { homeFor, type Role } from './roles';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: Role;
  active: boolean;
}

export async function currentProfile(): Promise<Profile | null> {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from('profiles').select('id, full_name, email, role, active').eq('id', user.id).single();
  return (data as Profile | null) ?? null;
}

/** Top of every console page and server action. The super admin may use every console. */
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const p = await currentProfile();
  if (!p) redirect('/login');
  if (!p.active) redirect('/login');
  if (p.role !== 'super_admin' && !roles.includes(p.role)) redirect(homeFor(p.role));
  return p;
}

export const requireModerator = () => requireRole('moderator');
export const requireRegistrar = () => requireRole('registrar');
export const requireSuperAdmin = () => requireRole('super_admin');
