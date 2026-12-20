import Link from 'next/link';
import { supabaseServer } from '@/lib/supabase/server';
import { addTeam, runSync } from './actions';
import { grassrootsConfigured } from '@/lib/grassroots/sync';
import { CATEGORIES, MAX_TEAM_SIZE, categoryLabel } from '@/lib/league/categories';
import { Flash } from '@/components/Flash';
import { Submit } from '@/components/Submit';
import { fmtDateTime } from '@/lib/format';

type SP = Promise<{ ok?: string; err?: string; q?: string; g?: string; ad?: string; as?: string; ac?: string }>;
const AGE_COLS = [11, 13, 15, 18] as const;
const byName = (a: string, b: string) => a.localeCompare(b, 'mn', { numeric: true });

export default async function Registry({ searchParams }: { searchParams: SP }) {
  const msg = await searchParams;
  const q = (msg.q ?? '').trim().toLowerCase();
  const g: 'B' | 'G' = msg.g === 'G' ? 'G' : 'B';
  // "+ Баг" in the grid opens the form below already filled in
  const pre = { district: msg.ad ?? '', school: msg.as ?? '', cat: msg.ac && CATEGORIES.includes(msg.ac as never) ? msg.ac : 'U13B' };
  const db = await supabaseServer();
  const [dc, s, t, p, runs, teams, districts] = await Promise.all([
    db.from('districts').select('*', { count: 'exact', head: true }),
    db.from('schools').select('*', { count: 'exact', head: true }),
    db.from('teams').select('*', { count: 'exact', head: true }),
    db.from('players').select('*', { count: 'exact', head: true }),
    db.from('sync_runs').select('*').order('started_at', { ascending: false }).limit(3),
    db.from('teams').select('id, school_id, school, district, age_group, coach_name, external_id, players(count)'),
    db.from('districts').select('id, name, external_id, schools(id, name)').order('name'),
  ]);
  const configured = grassrootsConfigured();
  // one row per school, grouped by district; columns = the four ages of the chosen gender
  const teamAt = new Map<string, NonNullable<typeof teams.data>[number]>();
  for (const tm of teams.data ?? []) teamAt.set(`${tm.school_id}|${tm.age_group}`, tm);
  const genderCount = (gg: 'B' | 'G') => (teams.data ?? []).filter((tm) => tm.age_group.endsWith(gg)).length;
  const groups = (districts.data ?? []).map((d) => ({
    id: d.id, name: d.name,
    schools: [...((d.schools ?? []) as { id: string; name: string }[])].sort((a, b) => byName(a.name, b.name))
      .filter((sc) => !q || `${sc.name} ${d.name} ${AGE_COLS.map((a) => teamAt.get(`${sc.id}|U${a}${g}`)?.coach_name ?? '').join(' ')}`.toLowerCase().includes(q)),
  })).filter((d) => d.schools.length).sort((a, b) => byName(a.name, b.name));
  const shown = groups.reduce((n, d) => n + d.schools.length, 0);
  const link = (extra: Record<string, string>) => `/registry?${new URLSearchParams({ g, ...(msg.q ? { q: msg.q } : {}), ...extra })}`;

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

      <form action={addTeam} className="card col" style={{ maxWidth: 760 }} id="add" key={`${pre.district}|${pre.school}|${pre.cat}`}>
        <strong style={{ fontSize: 17 }}>Баг бүртгэх</strong>
        <div className="grid2">
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Тойрог<input className="input" name="district" required list="district-names" placeholder="Майнерс" defaultValue={pre.district} /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Сургууль<input className="input" name="school" required list="school-names" placeholder="Эрдэнэт 10-р сургууль" defaultValue={pre.school} /></label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Ангилал
            <select className="input" name="age_group" required defaultValue={pre.cat}>{CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c)}</option>)}</select>
          </label>
          <label className="col" style={{ gap: 6, fontWeight: 800 }}>Дасгалжуулагч<input className="input" name="coach_name" placeholder="М. Мөнхбат" /></label>
        </div>
        <label className="col" style={{ gap: 6, fontWeight: 800 }}>Хүүхдүүд — мөр бүрт нэг: «өмсгөлийн дугаар нэр» (хамгийн ихдээ {MAX_TEAM_SIZE})
          <textarea name="players" rows={8} className="input" style={{ height: 'auto', padding: 12 }} placeholder={'4 Бат-Очир\n5 Тэмүүлэн\n7 Анар'} />
        </label>
        <span className="muted" style={{ fontSize: 13 }}>Excel-ээс хоёр баганыг (дугаар, нэр) хуулж буулгаж болно. Шинэ тойрог, сургууль бол автоматаар үүснэ.</span>
        <datalist id="district-names">{(districts.data ?? []).map((d) => <option key={d.id} value={d.name} />)}</datalist>
        <datalist id="school-names">{(districts.data ?? []).flatMap((d) => ((d.schools ?? []) as { id: string; name: string }[]).map((sc) => <option key={sc.id} value={sc.name} />))}</datalist>
        <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Бүртгэж байна…">Баг бүртгэх</Submit>
      </form>

      <div className="row between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="seg reg-gender" role="tablist" aria-label="Хүйс">
          <Link role="tab" aria-selected={g === 'B'} className={g === 'B' ? 'on' : ''} href={link({ g: 'B' })}>Хөвгүүд · {genderCount('B')}</Link>
          <Link role="tab" aria-selected={g === 'G'} className={g === 'G' ? 'on' : ''} href={link({ g: 'G' })}>Охид · {genderCount('G')}</Link>
        </div>
        <form className="row" style={{ gap: 6 }}>
          <input type="hidden" name="g" value={g} />
          <input className="input" name="q" defaultValue={msg.q ?? ''} placeholder="Сургууль, тойрог, дасгалжуулагч…" style={{ height: 40, width: 260 }} aria-label="Сургууль хайх" />
          <button className="btn ghost small press">Хайх</button>
        </form>
      </div>
      <div className="tablebox">
        <table className="box reg-grid">
          <thead>
            <tr><th>Сургууль · {shown}</th>{AGE_COLS.map((a) => <th key={a}>U{a}</th>)}</tr>
          </thead>
          {groups.map((d) => (
            <tbody key={d.id}>
              <tr className="reg-district"><td colSpan={5}>{d.name} · {d.schools.length} сургууль</td></tr>
              {d.schools.map((sc) => (
                <tr key={sc.id}>
                  <td className="reg-school">{sc.name}</td>
                  {AGE_COLS.map((a) => {
                    const cat = `U${a}${g}`;
                    const tm = teamAt.get(`${sc.id}|${cat}`);
                    if (!tm) {
                      return (
                        <td key={a}>
                          <Link className="reg-add" href={`${link({ ad: d.name, as: sc.name, ac: cat })}#add`} aria-label={`${sc.name} ${cat} баг бүртгэх`}>+ Баг</Link>
                        </td>
                      );
                    }
                    const n = tm.players?.[0]?.count ?? 0;
                    return (
                      <td key={a}>
                        <Link className={`reg-team ${n > MAX_TEAM_SIZE ? 'over' : n === 0 ? 'empty' : ''}`} href={`/registry/teams/${tm.id}`} aria-label={`${sc.name} ${cat}: ${n} хүүхэд`}>
                          <b>{n}<small> / {MAX_TEAM_SIZE}</small></b>
                          <span>{tm.coach_name ?? 'Дасгалжуулагчгүй'}</span>
                        </Link>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          ))}
          {!groups.length && <tbody><tr><td colSpan={5} className="muted">{q ? 'Хайлтад тохирох сургууль алга.' : 'Сургууль алга. Дээрх маягтаар баг бүртгэхэд сургууль автоматаар үүснэ.'}</td></tr></tbody>}
        </table>
      </div>
      <span className="muted" style={{ fontSize: 13 }}>Тоо дээр дарж багийн хүүхдүүдийг засна. «+ Баг» дарахад доорх маягт тухайн сургууль, ангиллаар бөглөгдөнө.</span>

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
