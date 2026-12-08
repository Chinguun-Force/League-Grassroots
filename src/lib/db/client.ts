'use client';
// Database client for the browser (statistician screens, login), acting as the signed-in user.
// Not connected yet: see ./not-connected.ts. The archived Supabase version: archive/supabase/src/lib/supabase/client.ts
import { notConnectedClient } from './not-connected';

export function dbBrowser() {
  return notConnectedClient;
}
