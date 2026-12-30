'use server';

import { headers } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { deviceLabel } from './device';

/** Someone could not sign in. Logged only for existing accounts, at most once a minute each; the caller learns nothing. */
export async function reportFailedLogin(email: string, reason: 'password' | 'other'): Promise<void> {
  try {
    if (typeof email !== 'string' || email.length > 200) return;
    const db = supabaseAdmin();
    const { data: p } = await db.from('profiles').select('id, active').eq('email', email.trim().toLowerCase()).maybeSingle();
    if (!p) return;
    const summary = !p.active ? 'Нэвтэрч чадсангүй: эрх нь хаалттай'
      : reason === 'password' ? 'Нэвтэрч чадсангүй: нууц үг буруу' : 'Нэвтэрч чадсангүй: системийн алдаа';
    const { data: recent } = await db.from('activity_log').select('id').eq('actor', p.id).eq('summary', summary)
      .gt('at', new Date(Date.now() - 60_000).toISOString()).limit(1);
    if (recent?.length) return;
    await db.from('activity_log').insert({
      actor: p.id, kind: 'warning', summary, path: '/login', device: deviceLabel((await headers()).get('user-agent') ?? ''),
    });
  } catch { /* the log is best effort */ }
}
