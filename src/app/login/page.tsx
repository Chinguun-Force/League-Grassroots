'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { dbBrowser } from '@/lib/db/client';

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
    const db = dbBrowser();
    let res;
    try {
      res = await db.auth.signInWithPassword({ email: email.trim(), password });
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : String(e));
      return;
    }
    const { data, error } = res;
    if (error) {
      setBusy(false);
      setError(error.message === 'Invalid login credentials' ? 'Имэйл эсвэл нууц үг буруу байна' : error.message);
      return;
    }
    const { data: p } = await db.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
    router.replace(p?.role === 'moderator' ? '/moderator' : '/');
    router.refresh();
  }

  return (
    <main className="screen" style={{ justifyContent: 'center', padding: 20 }}>
      <form onSubmit={submit} data-no-progress className="wrap up col" style={{ maxWidth: 420, gap: 16 }}>
        <div className="col" style={{ gap: 6, alignItems: 'center', textAlign: 'center', marginBottom: 8 }}>
          <img src="/icon.svg" alt="" width={64} height={64} style={{ borderRadius: 16 }} />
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
