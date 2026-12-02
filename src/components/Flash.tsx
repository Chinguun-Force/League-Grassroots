export function Flash({ ok, err }: { ok?: string; err?: string }) {
  if (err) return <div className="note warn" role="alert">{err}</div>;
  if (ok) return <div className="note" role="status" style={{ background: 'var(--green-soft)', color: 'var(--green-ink)' }}>{ok}</div>;
  return null;
}
