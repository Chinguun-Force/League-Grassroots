import { supabaseServer } from '@/lib/supabase/server';
import { createStatistician, resetPassword, setStatisticianActive } from '../actions';
import { Flash } from '@/components/Flash';
import { Submit } from '@/components/Submit';

type SP = Promise<{ ok?: string; err?: string }>;

export default async function Statisticians({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const db = await supabaseServer();
  const [{ data: people }, { data: games }] = await Promise.all([
    db.from('profiles').select('id, full_name, email, phone, active, created_at').eq('role', 'statistician').order('full_name'),
    db.from('games').select('statistician_id, status'),
  ]);
  const count = (id: string) => (games ?? []).filter((g) => g.statistician_id === id && g.status !== 'final').length;

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="col" style={{ gap: 4 }}>
        <h1 className="title" style={{ fontSize: 28 }}>Статистикчид</h1>
        <span className="muted">Зөвхөн статистикч оноо бүртгэж, засна. Тэд league.grassroots.mn-д имэйл, нууц үгээр нэвтэрнэ.</span>
      </div>
      <Flash {...msg} />

      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Нэр</th><th>Имэйл</th><th>Утас</th><th>Удахгүй тоглолт</th><th>Төлөв</th><th>Нууц үг солих</th><th></th></tr></thead>
          <tbody>
            {(people ?? []).map((p) => (
              <tr key={p.id}>
                <td style={{ fontWeight: 800 }}>{p.full_name}</td>
                <td>{p.email}</td><td>{p.phone ?? '—'}</td><td>{count(p.id)}</td>
                <td><span className={`tag ${p.active ? 'done' : 'warn'}`}>{p.active ? 'Идэвхтэй' : 'Хаалттай'}</span></td>
                <td>
                  <form action={resetPassword} className="row" style={{ gap: 6 }}>
                    <input type="hidden" name="id" value={p.id} />
                    <input className="input" name="password" type="text" minLength={8} required placeholder="Шинэ нууц үг" style={{ height: 40, width: 170 }} aria-label={`${p.full_name}-ын шинэ нууц үг`} />
                    <Submit className="btn ghost small press" pending="Сольж байна…">Солих</Submit>
                  </form>
                </td>
                <td>
                  <form action={setStatisticianActive}>
                    <input type="hidden" name="id" value={p.id} />
                    <input type="hidden" name="active" value={p.active ? '0' : '1'} />
                    <Submit className="btn small press" style={{ background: 'transparent', color: p.active ? 'var(--red-ink)' : 'var(--green-ink)' }} pending="Хадгалж байна…">{p.active ? 'Түр хаах' : 'Сэргээх'}</Submit>
                  </form>
                </td>
              </tr>
            ))}
            {!people?.length && <tr><td colSpan={7} className="muted">Статистикч алга. Доор нэмнэ үү.</td></tr>}
          </tbody>
        </table>
      </div>

      <form action={createStatistician} className="card col" style={{ maxWidth: 720 }}>
        <strong style={{ fontSize: 17 }}>Статистикч нэмэх</strong>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Нэр<input className="input" name="full_name" required placeholder="С. Сарантуяа" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Утас<input className="input" name="phone" placeholder="9911 2233" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Имэйл<input className="input" name="email" type="email" required autoComplete="off" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Түр нууц үг<input className="input" name="password" type="text" minLength={8} required autoComplete="off" placeholder="8+ тэмдэгт" /></label>
        </div>
        <span className="muted" style={{ fontSize: 13 }}>Имэйл, түр нууц үгийг статистикчид өөрөө дамжуулна. Имэйлээр урилга явахгүй.</span>
        <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Үүсгэж байна…">Эрх үүсгэх</Submit>
      </form>
    </div>
  );
}
