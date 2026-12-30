'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';
import { report } from '@/lib/activity/report';
import { reportFailedLogin } from '@/lib/activity/failed-login';
import { homeFor } from '@/lib/roles';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const db = supabaseBrowser();
    const { data, error } = await db.auth.signInWithPassword({ email: email.trim(), password });
    if (error) {
      setBusy(false);
      void reportFailedLogin(email, error.message === 'Invalid login credentials' ? 'password' : 'other').catch(() => {});
      setError(error.message === 'Invalid login credentials' ? 'Имэйл эсвэл нууц үг буруу байна' : error.message);
      return;
    }
    void report('login');
    const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    router.replace(homeFor(p?.role));
    router.refresh();
  }

  return (
    <main className="screen" style={{ justifyContent: 'center', padding: 20 }}>
      <form onSubmit={submit} data-no-progress className="wrap up col" style={{ maxWidth: 420, gap: 16 }}>
        <div className="col" style={{ gap: 6, alignItems: 'center', textAlign: 'center', marginBottom: 8 }}>
          <img src="/android-chrome-192x192.png" alt="" width={64} height={64} />
          <h1 className="title" style={{ fontSize: 24 }}>Grassroots League</h1>
          <span className="muted" style={{ fontSize: 14 }}>Статистикч, модератор нэвтрэх · league.grassroots.mn</span>
        </div>
        <label className="col" style={{ gap: 6, fontSize: 14, fontWeight: 800 }}>
          Имэйл
          <input className="input" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="col" style={{ gap: 6, fontSize: 14, fontWeight: 800 }}>
          Нууц үг
          <input className="input" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <div className="note warn" role="alert">{error}</div>}
        <button className="btn primary press" disabled={busy || !email || !password}>{busy && <span className="spin-sm" aria-hidden />}{busy ? 'Нэвтэрч байна…' : 'Нэвтрэх'}</button>
        <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>Эрхгүй бол тэмцээний модератортоо хандана уу.</span>
      </form>
    </main>
  );
}
