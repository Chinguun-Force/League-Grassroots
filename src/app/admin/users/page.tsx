import { supabaseServer } from '@/lib/supabase/server';
import { requireSuperAdmin } from '@/lib/auth';
import { ROLES, ROLE_HINT, ROLE_LABEL, isRole, type Role } from '@/lib/roles';
import { createUser, resetPassword, setActive, setRole } from '../actions';
import { Flash } from '@/components/Flash';
import { Submit } from '@/components/Submit';

type SP = Promise<{ ok?: string; err?: string; role?: string }>;
const ORDER: Role[] = ['super_admin', 'moderator', 'registrar', 'statistician'];

export default async function Users({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const me = await requireSuperAdmin();
  const filter = isRole(msg.role) ? msg.role : null;
  const db = await supabaseServer();
  const { data } = await db.from('profiles').select('id, full_name, email, phone, role, active, created_at');
  const all = (data ?? []).sort((a, b) => ORDER.indexOf(a.role) - ORDER.indexOf(b.role) || a.full_name.localeCompare(b.full_name, 'mn'));
  const people = filter ? all.filter((p) => p.role === filter) : all;
  const count = (r: Role) => all.filter((p) => p.role === r).length;

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="col" style={{ gap: 4 }}>
        <h1 className="title" style={{ fontSize: 28 }}>Хэрэглэгчид</h1>
        <span className="muted">League-д нэвтрэх бүх эрхийг энд үүсгэнэ. Хэрэглэгч league.grassroots.mn-д имэйл, нууц үгээр нэвтэрч, эрхээрээ өөрийн хэсэг рүү орно.</span>
      </div>
      <Flash ok={msg.ok} err={msg.err} />

      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
        <a href="/admin/users" className={`chip press ${!filter ? 'on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center' }}>Бүгд · {all.length}</a>
        {ORDER.map((r) => (
          <a key={r} href={`/admin/users?role=${r}`} className={`chip press ${filter === r ? 'on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center' }}>{ROLE_LABEL[r]} · {count(r)}</a>
        ))}
      </div>

      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Нэр</th><th>Имэйл</th><th>Утас</th><th>Эрх</th><th>Төлөв</th><th>Нууц үг солих</th><th></th></tr></thead>
          <tbody>
            {people.map((p) => {
              const self = p.id === me.id;
              return (
                <tr key={p.id}>
                  <td style={{ fontWeight: 800 }}>{p.full_name}{self && <span className="muted" style={{ fontWeight: 600 }}> (та)</span>}</td>
                  <td>{p.email}</td><td>{p.phone ?? '—'}</td>
                  <td>
                    {self ? <span className="tag soon">{ROLE_LABEL[p.role as Role]}</span> : (
                      <form action={setRole} className="row" style={{ gap: 6 }}>
                        <input type="hidden" name="id" value={p.id} />
                        <select name="role" className="input" defaultValue={p.role} style={{ height: 40, width: 190 }} aria-label={`${p.full_name}-ын эрх`}>
                          {ROLES.map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                        </select>
                        <Submit className="btn ghost small press" pending="…">Солих</Submit>
                      </form>
                    )}
                  </td>
                  <td><span className={`tag ${p.active ? 'done' : 'warn'}`}>{p.active ? 'Идэвхтэй' : 'Хаалттай'}</span></td>
                  <td>
                    <form action={resetPassword} className="row" style={{ gap: 6 }}>
                      <input type="hidden" name="id" value={p.id} />
                      <input className="input" name="password" type="text" minLength={8} required placeholder="Шинэ нууц үг" style={{ height: 40, width: 160 }} aria-label={`${p.full_name}-ын шинэ нууц үг`} />
                      <Submit className="btn ghost small press" pending="…">Солих</Submit>
                    </form>
                  </td>
                  <td>
                    {!self && (
                      <form action={setActive}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="active" value={p.active ? '0' : '1'} />
                        <Submit className="btn small press" style={{ background: 'transparent', color: p.active ? 'var(--red-ink)' : 'var(--green-ink)' }} pending="…">{p.active ? 'Түр хаах' : 'Сэргээх'}</Submit>
                      </form>
                    )}
                  </td>
                </tr>
              );
            })}
            {!people.length && <tr><td colSpan={7} className="muted">Хэрэглэгч алга.</td></tr>}
          </tbody>
        </table>
      </div>

      <form action={createUser} className="card col" style={{ maxWidth: 760 }}>
        <strong style={{ fontSize: 17 }}>Хэрэглэгч нэмэх</strong>
        <fieldset className="col" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend style={{ fontWeight: 800, marginBottom: 8 }}>Эрх</legend>
          {(['moderator', 'registrar', 'statistician', 'super_admin'] as Role[]).map((r) => (
            <label key={r} className="row" style={{ gap: 10, alignItems: 'flex-start', padding: '10px 12px', borderRadius: 12, background: 'var(--bg)', cursor: 'pointer' }}>
              <input type="radio" name="role" value={r} required defaultChecked={r === (filter ?? 'statistician')} style={{ marginTop: 3 }} />
              <span className="col" style={{ gap: 2 }}><strong>{ROLE_LABEL[r]}</strong><span className="muted" style={{ fontSize: 13 }}>{ROLE_HINT[r]}</span></span>
            </label>
          ))}
        </fieldset>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Нэр<input className="input" name="full_name" required placeholder="С. Сарантуяа" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Утас<input className="input" name="phone" placeholder="9911 2233" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Имэйл<input className="input" name="email" type="email" required autoComplete="off" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Түр нууц үг<input className="input" name="password" type="text" minLength={8} required autoComplete="off" placeholder="8+ тэмдэгт" /></label>
        </div>
        <span className="muted" style={{ fontSize: 13 }}>Имэйл, түр нууц үгийг хэрэглэгчид өөрөө дамжуулна. Имэйлээр урилга явахгүй.</span>
        <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Үүсгэж байна…">Эрх үүсгэх</Submit>
      </form>
    </div>
  );
}
