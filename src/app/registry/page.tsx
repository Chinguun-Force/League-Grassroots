import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import { addTeam, runSync } from './actions';
import { grassrootsConfigured } from '@/lib/grassroots/sync';
import { CATEGORIES, MAX_TEAM_SIZE, categoryLabel } from '@/lib/league/categories';
import { Flash } from '@/components/Flash';
import { Submit } from '@/components/Submit';
import { fmtDateTime } from '@/lib/format';

type SP = Promise<{ ok?: string; err?: string; q?: string }>;
const byName = (a: string, b: string) => a.localeCompare(b, 'mn', { numeric: true });

export default async function Registry({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const q = (msg.q ?? '').trim().toLowerCase();
  const db = await supabaseServer();
  const [dc, s, t, p, runs, teams, districts] = await Promise.all([
    db.from('districts').select('*', { count: 'exact', head: true }),
    db.from('schools').select('*', { count: 'exact', head: true }),
    db.from('teams').select('*', { count: 'exact', head: true }),
    db.from('players').select('*', { count: 'exact', head: true }),
    db.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(3),
    db.from('teams').select('id, school, district, age_group, coach_name, external_id, players(count)'),
    db.from('districts').select('id, name, external_id, schools(name)').order('name'),
  ]);
  const configured = grassrootsConfigured();
  const list = [...(teams.data ?? [])]
    .filter((tm) => !q || `${tm.school} ${tm.district ?? ''} ${tm.age_group} ${tm.coach_name ?? ''}`.toLowerCase().includes(q))
    .sort((a, b) => byName(a.district ?? '', b.district ?? '') || byName(a.school, b.school) || CATEGORIES.indexOf(a.age_group) - CATEGORIES.indexOf(b.age_group));

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="col" style={{ gap: 4 }}>
        <h1 className="title" style={{ fontSize: 28 }}>Сургууль, баг, тамирчид</h1>
        <span className="muted">Grassroots-тэй холбогдох хүртэл тойрог, сургууль, баг, хүүхдийг энд гараар бүртгэнэ. Нэг баг хамгийн ихдээ {MAX_TEAM_SIZE} хүүхэдтэй.</span>
      </div>
      <Flash ok={msg.ok} err={msg.err} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
        {[['Тойрог', dc.count], ['Сургууль', s.count], ['Баг', t.count], ['Хүүхэд', p.count]].map(([k, v]) => (
          <div key={String(k)} className="card col" style={{ gap: 2 }}><strong style={{ fontSize: 28 }}>{v ?? 0}</strong><span className="muted">{k}</span></div>
        ))}
      </div>

      <form action={addTeam} className="card col" style={{ maxWidth: 760 }}>
        <strong style={{ fontSize: 17 }}>Баг бүртгэх</strong>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Тойрог<input className="input" name="district" required list="district-names" placeholder="Майнерс" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Сургууль<input className="input" name="school" required placeholder="Эрдэнэт 10-р сургууль" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Ангилал
            <select className="input" name="age_group" required defaultValue="U13B">{CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select>
          </label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Дасгалжуулагч<input className="input" name="coach_name" placeholder="М. Мөнхбат" /></label>
        </div>
        <label className="col" style={{ gap: 6, fontWeight: 800 }}>Хүүхдүүд — мөр бүрт нэг: «өмсгөлийн дугаар нэр» (хамгийн ихдээ {MAX_TEAM_SIZE})
          <textarea name="players" rows={8} className="input" style={{ height: 'auto', padding: 12 }} placeholder={'4 Бат-Очир\n5 Тэмүүлэн\n7 Анар'} />
        </label>
        <span className="muted" style={{ fontSize: 13 }}>Excel-ээс хоёр баганыг (дугаар, нэр) хуулж буулгаж болно. Шинэ тойрог, сургууль бол автоматаар үүснэ.</span>
        <datalist id="district-names">{(districts.data ?? []).map((d) => <option key={d.id} value={d.name} />)}</datalist>
        <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Бүртгэж байна…">Баг бүртгэх</Submit>
      </form>

      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18 }}>Багууд · {list.length}</h2>
        <form className="row" style={{ gap: 6 }}>
          <input className="input" name="q" defaultValue={msg.q ?? ''} placeholder="Сургууль, тойрог, U13B…" style={{ height: 40, width: 240 }} aria-label="Баг хайх" />
          <button className="btn ghost small press">Хайх</button>
        </form>
      </div>
      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Сургууль</th><th>Тойрог</th><th>Ангилал</th><th>Дасгалжуулагч</th><th>Хүүхэд</th><th></th></tr></thead>
          <tbody>
            {list.map((tm) => {
              const n = tm.players?.[0]?.count ?? 0;
              return (
                <tr key={tm.id}>
                  <td style={{ fontWeight: 800 }}><Link href={`/registry/teams/${tm.id}`} style={{ textDecoration: 'underline' }}>{tm.school}</Link></td>
                  <td>{tm.district ?? '—'}</td><td>{tm.age_group}</td><td>{tm.coach_name ?? '—'}</td>
                  <td style={n > MAX_TEAM_SIZE ? { color: 'var(--red-ink)', fontWeight: 800 } : n === 0 ? { color: 'var(--amber-ink)', fontWeight: 800 } : undefined}>{n} / {MAX_TEAM_SIZE}</td>
                  <td><Link href={`/registry/teams/${tm.id}`} className="btn ghost small press">Засах</Link></td>
                </tr>
              );
            })}
            {!list.length && <tr><td colSpan={6} className="muted">{q ? 'Хайлтад тохирох баг алга.' : 'Баг алга. Дээрх маягтаар бүртгэнэ үү.'}</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Тойрог</th><th>Сургуулиуд</th></tr></thead>
          <tbody>
            {(districts.data ?? []).map((d) => (
              <tr key={d.id}>
                <td style={{ fontWeight: 800 }}>{d.name}</td>
                <td style={{ whiteSpace: 'normal' }}>{(d.schools ?? []).map((x: { name: string }) => x.name).sort(byName).join(', ') || '—'}</td>
              </tr>
            ))}
            {!districts.data?.length && <tr><td colSpan={2} className="muted">Тойрог алга.</td></tr>}
          </tbody>
        </table>
      </div>

      <details className="card col">
        <summary style={{ cursor: 'pointer', fontWeight: 800 }}>Grassroots-оос татах {configured ? '' : '· холбогдоогүй'}</summary>
        {!configured && <div className="note amber" style={{ marginTop: 10 }}>GRASSROOTS_API_URL, GRASSROOTS_API_KEY тохируулахад идэвхжинэ.</div>}
        <form action={runSync} style={{ marginTop: 10 }}><Submit className="btn dark press" disabled={!configured} pending="Татаж байна…">Одоо татах</Submit></form>
        {(runs.data ?? []).map((r) => (
          <div key={r.id} className="row between" style={{ fontSize: 13, borderTop: '1px solid var(--line)', paddingTop: 8 }}>
            <span>{fmtDateTime(r.started_at)}</span>
            <span className={`tag ${r.ok ? 'done' : 'warn'}`}>{r.ok ? `${r.schools}/${r.teams}/${r.players}` : 'Алдаа'}</span>
            <span className="muted" style={{ flex: 1, textAlign: 'right' }}>{r.message}</span>
          </div>
        ))}
      </details>
    </div>
  );
}
