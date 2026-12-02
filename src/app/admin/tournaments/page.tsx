import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import { createTournament } from '../actions';
import { Flash } from '@/components/Flash';

type SP = Promise<{ ok?: string; err?: string }>;

export default async function Tournaments({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const db = await supabaseServer();
  const { data: list } = await db.from('tournaments').select('*, games(count)').order('starts_on', { ascending: false });

  return (
    <div className="col" style={{ gap: 18 }}>
      <h1 className="title" style={{ fontSize: 28 }}>Тэмцээн</h1>
      <Flash {...msg} />
      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Нэр</th><th>Тойрог</th><th>Байршил</th><th>Огноо</th><th>Тоглолт</th></tr></thead>
          <tbody>
            {(list ?? []).map((t) => (
              <tr key={t.id}>
                <td><Link href={`/admin/tournaments/${t.id}`} style={{ fontWeight: 800, textDecoration: 'underline' }}>{t.name}</Link></td>
                <td>{t.district ?? '—'}</td><td>{t.venue ?? '—'}</td>
                <td>{t.starts_on ?? ''}{t.ends_on ? ` – ${t.ends_on}` : ''}</td>
                <td>{t.games?.[0]?.count ?? 0}</td>
              </tr>
            ))}
            {!list?.length && <tr><td colSpan={5} className="muted">Тэмцээн алга. Доор шинээр үүсгэнэ үү.</td></tr>}
          </tbody>
        </table>
      </div>

      <form action={createTournament} className="card col" style={{ maxWidth: 720 }}>
        <strong style={{ fontSize: 17 }}>Шинэ тэмцээн</strong>
        <label className="col" style={{ gap: 6, fontWeight: 800 }}>Нэр<input className="input" name="name" required placeholder="Өвлийн аварга 2026" /></label>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Тойрог<input className="input" name="district" placeholder="Майнерс" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Байршил<input className="input" name="venue" placeholder="Эрдэнэт спорт ордон" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Эхлэх<input className="input" type="date" name="starts_on" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Дуусах<input className="input" type="date" name="ends_on" /></label>
        </div>
        <button className="btn dark press" style={{ alignSelf: 'flex-start' }}>Тэмцээн үүсгэх</button>
      </form>
    </div>
  );
}
