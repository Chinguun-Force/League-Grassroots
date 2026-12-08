// Server-only Supabase client with the secret key: bypasses RLS.
// Use it ONLY in server actions / route handlers after checking who is calling.
import { createClient } from '@supabase/supabase-js';

export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('SUPABASE_SECRET_KEY тохируулаагүй байна (.env.local / Vercel env)');
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
