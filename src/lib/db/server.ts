// Database client for server components and server actions, acting as the signed-in user.
// Not connected yet: see ./not-connected.ts. The archived Supabase version: archive/supabase/src/lib/supabase/server.ts
import { notConnectedClient } from './not-connected';

export async function dbServer() {
  return notConnectedClient;
}
