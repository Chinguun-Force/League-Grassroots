import { supabaseServer } from '@/lib/supabase/server';
import { addTeamManually, runSync } from '../actions';
import { grassrootsConfigured } from '@/lib/grassroots/sync';
import { CATEGORIES, MAX_TEAM_SIZE } from '@/lib/league/categories';
import { Flash } from '@/components/Flash';

type SP = Promise<{ ok?: string; err?: string }>;
import { fmtDateTime } from '@/lib/format';
import { Submit } from '@/components/Submit';
const byName = (a: string, b: string) => a.localeCompare(b, 'mn', { numeric: true });

export default async function GrassrootsData({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const db = await supabaseServer();
  const [dc, s, t, p, runs, teams, districts] = await Promise.all([
    db.from('districts').select('*', { count: 'exact', head: true }),
    db.from('schools').select('*', { count: 'exact', head: true }),
    db.from('teams').select('*', { count: 'exact', head: true }),
    db.from('players').select('*', { count: 'exact', head: true }),
    db.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(5),
    db.from('teams').select('id, school, district, age_group, coach_name, external_id, players(count)').order('age_group').order('school'),
    db.from('districts').select('id, name, external_id, schools(name)').order('name'),
  ]);
  const configured = grassrootsConfigured();

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="col" style={{ gap: 4 }}>
        <h1 className="title" style={{ fontSize: 28 }}>Grassroots өгөгдөл</h1>
        <span className="muted">Тойрог (сургуулиудтайгаа), анги (баг), хүүхдийн мэдээллийг grassroots.mn-ээс татна. Энд засахгүй — Grassroots дээр засна.</span>
      </div>
      <Flash {...msg} />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
        {[['Тойрог', dc.count], ['Сургууль', s.count], ['Анги (баг)', t.count], ['Хүүхэд', p.count]].map(([k, v]) => (
          <div key={String(k)} className="card col" style={{ gap: 2 }}><strong style={{ fontSize: 28 }}>{v ?? 0}</strong><span className="muted">{k}</span></div>
        ))}
      </div>

      <section className="card col">
        <div className="row between" style={{ flexWrap: 'wrap' }}>
          <strong style={{ fontSize: 17 }}>Grassroots-оос татах</strong>
          <span className={`tag ${configured ? 'done' : 'warn'}`}>{configured ? 'API холбогдсон' : 'API тохируулаагүй'}</span>
        </div>
        {!configured && <div className="note amber">GRASSROOTS_API_URL, GRASSROOTS_API_KEY тохируулахад идэвхжинэ. Тэр болтол доороос багийг гараар нэмж болно.</div>}
        <form action={runSync}><Submit className="btn dark press" disabled={!configured} pending="Татаж байна…">Одоо татах</Submit></form>
        {(runs.data ?? []).map((r) => (
          <div key={r.id} className="row between" style={{ fontSize: 13, borderTop: '1px solid var(--line)', paddingTop: 8 }}>
            <span>{fmtDateTime(r.started_at)}</span>
            <span className={`tag ${r.ok ? 'done' : 'warn'}`}>{r.ok ? `${r.schools}/${r.teams}/${r.players}` : 'Алдаа'}</span>
            <span className="muted" style={{ flex: 1, textAlign: 'right' }}>{r.message}</span>
          </div>
        ))}
      </section>

      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Тойрог</th><th style={{ textAlign: 'left' }}>Сургуулиуд</th><th>Эх үүсвэр</th></tr></thead>
          <tbody>
            {(districts.data ?? []).map((d) => (
              <tr key={d.id}>
                <td style={{ fontWeight: 800 }}>{d.name}</td>
                <td style={{ textAlign: 'left', whiteSpace: 'normal' }}>{(d.schools ?? []).map((x: { name: string }) => x.name).sort(byName).join(', ') || '—'}</td>
                <td>{d.external_id ? 'Grassroots' : 'Гараар'}</td>
              </tr>
            ))}
            {!districts.data?.length && <tr><td colSpan={3} className="muted">Тойрог алга.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Сургууль</th><th>Тойрог</th><th>Ангилал</th><th>Дасгалжуулагч</th><th>Хүүхэд</th><th>Эх үүсвэр</th></tr></thead>
          <tbody>
            {[...(teams.data ?? [])].sort((a, b) => CATEGORIES.indexOf(a.age_group) - CATEGORIES.indexOf(b.age_group) || byName(a.school, b.school)).map((tm) => (
              <tr key={tm.id}>
                <td style={{ fontWeight: 800 }}>{tm.school}</td><td>{tm.district ?? '—'}</td><td>{tm.age_group}</td><td>{tm.coach_name ?? '—'}</td>
                <td style={(tm.players?.[0]?.count ?? 0) > MAX_TEAM_SIZE ? { color: 'var(--red-ink)', fontWeight: 800 } : undefined}>{tm.players?.[0]?.count ?? 0}{(tm.players?.[0]?.count ?? 0) > MAX_TEAM_SIZE ? ` / ${MAX_TEAM_SIZE}` : ''}</td><td>{tm.external_id ? 'Grassroots' : 'Гараар'}</td>
              </tr>
            ))}
            {!teams.data?.length && <tr><td colSpan={6} className="muted">Баг алга.</td></tr>}
          </tbody>
        </table>
      </div>

      <form action={addTeamManually} className="card col" style={{ maxWidth: 720 }}>
        <strong style={{ fontSize: 17 }}>Баг гараар нэмэх (API ирэх хүртэл)</strong>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Сургууль<input className="input" name="school" required placeholder="10-р сургууль" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Ангилал
            <select className="input" name="age_group" required defaultValue="U13B">{CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
          </label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Тойрог<input className="input" name="district" required list="district-names" placeholder="Майнерс" /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Дасгалжуулагч<input className="input" name="coach_name" /></label>
        </div>
        <label className="col" style={{ gap: 6, fontWeight: 800 }}>Хүүхдүүд (мөр бүрт нэг: «7 Анар»)
          <textarea name="players" rows={8} className="input" style={{ height: 'auto', padding: 12 }} placeholder={'4 Бат-Очир\n5 Тэмүүлэн\n7 Анар'} />
        </label>
        <datalist id="district-names">{(districts.data ?? []).map((d) => <option key={d.id} value={d.name} />)}</datalist>
        <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Нэмж байна…">Баг нэмэх</Submit>
      </form>
    </div>
  );
}
