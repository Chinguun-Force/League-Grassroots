'use client';

import { useEffect } from 'react';
import { report } from '@/lib/activity/report';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    void report('error', `Хуудас нээгдсэнгүй: ${error.message}${error.digest ? ` [${error.digest}]` : ''}`);
  }, [error]);
  return (
    <main className="screen" style={{ justifyContent: 'center', padding: 20 }}>
      <div className="wrap card col" style={{ maxWidth: 420, gap: 14 }}>
        <h1 className="title">Хуудас нээгдсэнгүй</h1>
        <span className="muted">Дахин оролдоно уу. Бүртгэсэн оноо төхөөрөмж дээр хадгалагдсан хэвээр байна.</span>
        <button className="btn primary press" onClick={reset}>Дахин оролдох</button>
      </div>
    </main>
  );
}
