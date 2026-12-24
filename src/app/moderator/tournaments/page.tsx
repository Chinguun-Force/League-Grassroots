import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import { createTournament } from '../actions';
import { Flash } from '@/components/Flash';
import { currentProfile } from '@/lib/auth';
import { Submit } from '@/components/Submit';

type SP = Promise<{ ok?: string; err?: string }>;

export default async function Tournaments({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const me = await currentProfile();
  const canCreate = me?.role === 'moderator' || me?.role === 'super_admin';
  const db = await supabaseServer();
  const [{ data: list }, { data: districts }] = await Promise.all([
    db.from('tournaments').select('*, games(count), tournament_districts(districts(name))').order('starts_on', { ascending: false }),
    db.from('districts').select('id, name, schools(count)').order('name'),
  ]);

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
                <td><Link href={`/moderator/tournaments/${t.id}`} style={{ fontWeight: 800, textDecoration: 'underline' }}>{t.name}</Link></td>
                <td>{(t.tournament_districts ?? []).map((x: { districts: { name: string } | null }) => x.districts?.name).filter(Boolean).join(', ') || t.district || '—'}</td><td>{t.venue ?? '—'}</td>
                <td>{t.starts_on ?? ''}{t.ends_on ? ` – ${t.ends_on}` : ''}</td>
                <td>{t.games?.[0]?.count ?? 0}</td>
              </tr>
            ))}
            {!list?.length && <tr><td colSpan={5} className="muted">{canCreate ? 'Тэмцээн алга. Доор шинээр үүсгэнэ үү.' : 'Тэмцээн алга. Модератор тэмцээн үүсгэсний дараа энд тоглолтоо нэмнэ.'}</td></tr>}
          </tbody>
        </table>
      </div>

      {!canCreate && <div className="note info">Тэмцээн дээр дарж тоглолт нэмэх, цаг, талбайг засах, статистикч оноох боломжтой. Шинэ тэмцээнийг модератор үүсгэнэ.</div>}
      {canCreate && (
      <form action={createTournament} className="card col" style={{ maxWidth: 720 }}>
        <strong style={{ fontSize: 17 }}>Шинэ тэмцээн</strong>
        <label className="col" style={{ gap: 6, fontWeight: 800 }}>Нэр<input className="input" name="name" required placeholder="Өвлийн аварга 2026" /></label>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800, gridColumn: '1 / -1' }}>Байршил<input className="input" name="venue" placeholder="Эрдэнэт спорт ордон" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Эхлэх<input className="input" type="date" name="starts_on" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Дуусах<input className="input" type="date" name="ends_on" /></label>
        </div>
        <fieldset className="col" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
          <legend style={{ fontWeight: 800, marginBottom: 8 }}>Тойрог — сонгосон тойргийн бүх сургууль тэмцээнд орно</legend>
          {!districts?.length && <div className="note amber">Тойрог алга. <Link href="/registry" style={{ textDecoration: 'underline' }}>Сургууль, баг, тамирчид</Link> хэсэгт бүртгэлийн ажилтан нэмнэ.</div>}
          <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
            {(districts ?? []).map((d) => (
              <label key={d.id} className="chip row" style={{ gap: 8, cursor: 'pointer', height: 44 }}>
                <input type="checkbox" name="district_ids" value={d.id} style={{ width: 18, height: 18, accentColor: '#10294A' }} />
                {d.name} <span className="muted" style={{ fontWeight: 700 }}>· {d.schools?.[0]?.count ?? 0} сургууль</span>
              </label>
            ))}
          </div>
        </fieldset>
        <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} disabled={!districts?.length} pending="Үүсгэж байна…">Тэмцээн үүсгэх</Submit>
      </form>
      )}
    </div>
  );
}
