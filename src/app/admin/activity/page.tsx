import { requireSuperAdmin } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { ROLE_LABEL, type Role } from '@/lib/roles';
import { fmtDateTime, fmtDayTime } from '@/lib/format';

type SP = Promise<{ kind?: string; before?: string }>;
type Kind = 'login' | 'visit' | 'change' | 'warning' | 'error';
interface UserRow { id: string; full_name: string; role: Role; active: boolean; last_sign_in_at: string | null; last_seen_at: string | null; days_30: number; changes_30: number; scored_30: number; problems_7: number }
interface LogRow { id: number; at: string; actor: string | null; kind: Kind; summary: string; path: string | null; device: string | null }

const PAGE = 50;
const DAY = 86_400_000;
const FILTERS: { key: string; label: string; kinds?: Kind[] }[] = [
  { key: 'all', label: 'Бүгд' },
  { key: 'login', label: 'Нэвтрэлт', kinds: ['login', 'visit'] },
  { key: 'change', label: 'Өөрчлөлт', kinds: ['change'] },
  { key: 'problem', label: 'Асуудал', kinds: ['warning', 'error'] },
];
const KIND: Record<Kind, { label: string; tag: string }> = {
  login: { label: 'Нэвтэрсэн', tag: 'done' },
  visit: { label: 'Орсон', tag: 'soon' },
  change: { label: 'Өөрчлөлт', tag: 'live' },
  warning: { label: 'Анхаар', tag: 'amber' },
  error: { label: 'Алдаа', tag: 'warn' },
};

export default async function Activity({ searchParams }: { searchParams: SP }) {
  await requireSuperAdmin();
  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.key === sp.kind) ?? FILTERS[0];
  const before = /^\d+$/.test(sp.before ?? '') ? sp.before! : null;
  const db = await supabaseServer();
  const now = Date.now();
  const iso = (ms: number) => new Date(now - ms).toISOString();

  let q = db.from('activity_log').select('id, at, actor, kind, summary, path, device').order('id', { ascending: false }).limit(PAGE + 1);
  if (filter.kinds) q = q.in('kind', filter.kinds);
  if (before) q = q.lt('id', before);
  const problems = (kind: Kind) => db.from('activity_log').select('id', { count: 'exact', head: true }).eq('kind', kind).gt('at', iso(DAY));

  const [log, usersRes, errors, warnings, finished, stuck, missed] = await Promise.all([
    q,
    db.rpc('activity_users'),
    problems('error'),
    problems('warning'),
    db.from('games').select('id', { count: 'exact', head: true }).eq('status', 'final').gt('finished_at', iso(7 * DAY)),
    db.from('games').select('id', { count: 'exact', head: true }).eq('status', 'live').lt('starts_at', iso(DAY / 6)),
    db.from('games').select('id', { count: 'exact', head: true }).eq('status', 'scheduled').lt('starts_at', iso(DAY / 12)),
  ]);
  const failed = [log, usersRes, errors, warnings, finished, stuck, missed].find((r) => r.error)?.error;
  const users = (usersRes.data ?? []) as UserRow[];
  const names = new Map(users.map((u) => [u.id, u.full_name]));
  const rows = (log.data ?? []) as LogRow[];
  const shown = rows.slice(0, PAGE);
  const enabled = users.filter((u) => u.active);
  const recent = enabled.filter((u) => u.last_seen_at && now - Date.parse(u.last_seen_at) < 7 * DAY).length;
  const nErr = errors.count ?? 0, nWarn = warnings.count ?? 0;

  const todo = [
    stuck.count ? `${stuck.count} тоглолт эхэлснээс хойш 4 цаг өнгөрсөн ч дуусгаагүй байна.` : '',
    missed.count ? `${missed.count} тоглолтын цаг өнгөрсөн ч эхлүүлээгүй байна.` : '',
  ].filter(Boolean);
  const link = (kind: string, id?: number) => `/admin/activity?${new URLSearchParams({ kind, ...(id ? { before: String(id) } : {}) })}#log`;

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="row between" style={{ flexWrap: 'wrap' }}>
        <div className="col" style={{ gap: 4 }}>
          <h1 className="title" style={{ fontSize: 28 }}>Хяналт</h1>
          <span className="muted">Систем хэвийн ажиллаж байгаа эсэх, хэн хэр идэвхтэй ашиглаж байгаа.</span>
        </div>
        <a href="/admin/activity" className="btn ghost small press">Шинэчлэх</a>
      </div>

      {failed
        ? <div className="note warn" role="alert">Мэдээллийг бүрэн уншиж чадсангүй: {failed.message}</div>
        : nErr ? <div className="note warn" role="status">Сүүлийн 24 цагт {nErr} алдаа бүртгэгдсэн. <a href={link('problem')} style={{ textDecoration: 'underline' }}>Харах</a></div>
          : <div className="note" role="status" style={{ background: 'var(--green-soft)', color: 'var(--green-ink)' }}>Сүүлийн 24 цагт алдаа бүртгэгдээгүй.</div>}
      {todo.map((t) => <div key={t} className="note amber">{t} <a href="/moderator/tournaments" style={{ textDecoration: 'underline' }}>Тэмцээн рүү очих</a></div>)}

      <div className="stats">
        <Stat label="Идэвхтэй хэрэглэгч, 7 хоног" value={`${recent} / ${enabled.length}`} />
        <Stat label="Дууссан тоглолт, 7 хоног" value={String(finished.count ?? 0)} />
        <Stat label="Алдаа, 24 цаг" value={String(nErr)} />
        <Stat label="Анхааруулга, 24 цаг" value={String(nWarn)} />
      </div>

      <h2 className="title">Хэрэглэгчид</h2>
      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Нэр</th><th>Сүүлд орсон</th><th>Эрх</th><th className="num">Идэвхтэй өдөр</th><th className="num">Өөрчлөлт</th><th className="num">Оноо бүртгэл</th><th className="num">Асуудал, 7 хоног</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td style={{ fontWeight: 800 }}>{u.full_name}{!u.active && <span className="muted"> (хаалттай)</span>}</td>
                <td>{u.last_seen_at ? <>{ago(now - Date.parse(u.last_seen_at))} <span className="muted">· {fmtDayTime(u.last_seen_at)}</span></> : <span className="tag amber">Нэг ч удаа ороогүй</span>}</td>
                <td>{ROLE_LABEL[u.role]}</td>
                <td className="num">{u.days_30}</td><td className="num">{u.changes_30}</td><td className="num">{u.scored_30}</td>
                <td className="num">{u.problems_7}</td>
              </tr>
            ))}
            {!users.length && <tr><td colSpan={7} className="muted">Хэрэглэгч алга.</td></tr>}
          </tbody>
        </table>
      </div>
      <span className="muted" style={{ fontSize: 13 }}>Идэвхтэй өдөр, өөрчлөлт, оноо бүртгэл нь сүүлийн 30 хоногийнх.</span>

      <h2 className="title" id="log">Үйлдлийн түүх</h2>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        {FILTERS.map((f) => <a key={f.key} href={link(f.key)} aria-current={f === filter ? 'page' : undefined} className={`chip press ${f === filter ? 'on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center' }}>{f.label}</a>)}
      </div>
      <ul className="feed">
        {shown.map((r) => (
          <li key={r.id}>
            <span className={`tag ${KIND[r.kind].tag}`}>{KIND[r.kind].label}</span>
            <div className="col" style={{ gap: 2, minWidth: 0, flex: 1 }}>
              <strong>{r.actor ? names.get(r.actor) ?? 'Хэрэглэгч' : 'Систем'}</strong>
              {r.summary && <span style={{ overflowWrap: 'anywhere' }}>{r.summary}</span>}
              <span className="muted" style={{ fontSize: 12 }}>{[fmtDateTime(r.at), r.device, r.kind === 'error' || r.kind === 'warning' ? r.path : null].filter(Boolean).join(' · ')}</span>
            </div>
          </li>
        ))}
        {!shown.length && <li className="muted">Бүртгэл алга.</li>}
      </ul>
      {rows.length > PAGE && <a href={link(filter.key, shown[shown.length - 1].id)} className="btn ghost small press" style={{ alignSelf: 'flex-start' }}>Өмнөх бүртгэл</a>}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="card col" style={{ gap: 4 }}><span className="label">{label}</span><strong style={{ fontSize: 26 }}>{value}</strong></div>;
}

function ago(ms: number): string {
  const m = Math.max(0, Math.floor(ms / 60_000));
  if (m < 60) return m < 2 ? 'Дөнгөж сая' : `${m} минутын өмнө`;
  if (m < 1440) return `${Math.floor(m / 60)} цагийн өмнө`;
  return `${Math.floor(m / 1440)} хоногийн өмнө`;
}
