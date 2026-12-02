'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabaseBrowser } from '@/lib/supabase/client';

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
    const { error } = await supabaseBrowser().auth.signInWithPassword({ email: email.trim(), password });
    setBusy(false);
    if (error) {
      setError(error.message === 'Invalid login credentials' ? 'Имэйл эсвэл нууц үг буруу байна' : error.message);
      return;
    }
    router.replace('/');
    router.refresh();
  }

  return (
    <main className="screen" style={{ justifyContent: 'center', padding: 20 }}>
      <form onSubmit={submit} className="wrap up col" style={{ maxWidth: 420, gap: 16 }}>
        <div className="col" style={{ gap: 6, alignItems: 'center', textAlign: 'center', marginBottom: 8 }}>
          <img src="/icon.svg" alt="" width={64} height={64} style={{ borderRadius: 16 }} />
          <h1 className="title" style={{ fontSize: 24 }}>Grassroots League</h1>
          <span className="muted" style={{ fontSize: 14 }}>Статистикчийн нэвтрэх хэсэг · league.grassroots.mn</span>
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
        <button className="btn primary press" disabled={busy || !email || !password}>{busy ? 'Нэвтэрч байна…' : 'Нэвтрэх'}</button>
        <span className="muted" style={{ fontSize: 12, textAlign: 'center' }}>Эрхгүй бол тойргийн админдаа хандана уу.</span>
      </form>
    </main>
  );
}
