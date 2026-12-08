// Placeholder until a database is connected.
// The app talks to its database through the supabase-js query shape (`from().select().eq()…`, `auth.getUser()`,
// `rpc()`), so that type is kept for the call sites. The Supabase implementation that used to live here is in
// archive/supabase/ (client, server, admin, middleware, migrations). Plug in a real client in src/lib/db/*.ts —
// the Grassroots database, Supabase again, or an adapter over the Grassroots API.
import type { SupabaseClient } from '@supabase/supabase-js';

export class DbNotConnected extends Error {
  constructor() {
    super('Өгөгдлийн сан холбогдоогүй байна. src/lib/db/-д холболтоо хийнэ (хуучин Supabase хувилбар: archive/supabase/).');
    this.name = 'DbNotConnected';
  }
}

// Any property read returns itself; any call throws DbNotConnected. `then` stays undefined so `await` never hangs.
const handler: ProxyHandler<() => void> = {
  get: (_target, key) => (key === 'then' ? undefined : notConnected),
  apply: () => { throw new DbNotConnected(); },
};
const notConnected: unknown = new Proxy(() => {}, handler);

export const notConnectedClient = notConnected as SupabaseClient;
