// Server-only database client with full rights (creating statistician logins, Grassroots import).
// Use it ONLY in server actions after checking who is calling.
// Not connected yet: see ./not-connected.ts. The archived Supabase version: archive/supabase/src/lib/supabase/admin.ts
import { notConnectedClient } from './not-connected';

export function dbAdmin() {
  return notConnectedClient;
}
