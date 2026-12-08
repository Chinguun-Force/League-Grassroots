import { redirect } from 'next/navigation';
import { supabaseServer } from './supabase/server';

export interface Profile {
  id: string;
  full_name: string;
  email: string | null;
  role: 'statistician' | 'moderator';
  active: boolean;
}

export async function currentProfile(): Promise<Profile | null> {
  const db = await supabaseServer();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db.from('profiles').select('id, full_name, email, role, active').eq('id', user.id).single();
  return (data as Profile | null) ?? null;
}

/** Use at the top of every moderator page and server action. */
export async function requireModerator(): Promise<Profile> {
  const p = await currentProfile();
  if (!p) redirect('/login');
  if (p.role !== 'moderator') redirect('/');
  return p;
}
