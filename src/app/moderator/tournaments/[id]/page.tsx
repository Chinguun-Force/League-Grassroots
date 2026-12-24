import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { addGuestTeam, assignStatistician, createGame, deleteGame, removeGuestTeam, setStream, updateGame } from '../../actions';
import { currentProfile } from '@/lib/auth';
import { CATEGORIES, categoryLabel } from '@/lib/league/categories';
import { Flash } from '@/components/Flash';

type P = Promise<{ id: string }>;
type SP = Promise<{ ok?: string; err?: string; cat?: string }>;

import { fmtDayTime } from '@/lib/format';
import { Submit } from '@/components/Submit';
/** Date / time of a timestamp in Ulaanbaatar (UTC+8), for the edit form. */
const ub = (iso: string) => new Date(new Date(iso).getTime() + 8 * 3600_000).toISOString();
const ubDate = (iso: string) => ub(iso).slice(0, 10);
const ubTime = (iso: string) => ub(iso).slice(11, 16);
const STATUS: Record<string, string> = { scheduled: 'Удахгүй', live: 'Явагдаж байна', final: 'Дууссан' };

export default async function TournamentPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const msg = await searchParams;
  const me = await currentProfile();
  const isMod = me?.role === 'moderator' || me?.role === 'super_admin';
  const db = await supabaseServer();
  const { data: t } = await db.from('tournaments').select('*').eq('id', id).maybeSingle();
  if (!t) notFound();

  const cat = msg.cat && CATEGORIES.includes(msg.cat as never) ? msg.cat : 'U13B';
  const { data: tds } = await db.from('tournament_districts').select('district_id, districts(name, schools(id, name))').eq('tournament_id', id);
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  const districts = (tds ?? []).map((x: any) => ({ name: x.districts?.name as string, schools: ((x.districts?.schools ?? []) as { id: string; name: string }[]).sort((a, b) => a.name.localeCompare(b.name, 'mn', { numeric: true })) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'mn'));
  const schoolIds = districts.flatMap((d) => d.schools.map((s) => s.id));
  const [{ data: games }, { data: districtTeams }, { data: stats }, { data: guestRows }, { data: allTeams }] = await Promise.all([
    db.from('games').select('*, home:teams!games_home_team_id_fkey(school, age_group), away:teams!games_away_team_id_fkey(school)').eq('tournament_id', id).order('starts_at'),
    db.from('teams').select('id, school, age_group, coach_name').eq('age_group', cat).in('school_id', schoolIds.length ? schoolIds : ['00000000-0000-0000-0000-000000000000']).order('school'),
    db.rpc('list_statisticians'),
    db.from('tournament_teams').select('team_id').eq('tournament_id', id),
    db.from('teams').select('id, school, school_id, age_group, coach_name, district').order('school'),
  ]);
  const activeStats = (stats ?? []) as { id: string; full_name: string }[];
  // guest teams: from other districts, invited into this tournament
  const inDistrict = new Set(schoolIds);
  const guestIds = new Set((guestRows ?? []).map((x) => x.team_id));
  const guests = (allTeams ?? []).filter((tm) => guestIds.has(tm.id));
  const guestCandidates = (allTeams ?? []).filter((tm) => !guestIds.has(tm.id) && !inDistrict.has(tm.school_id));
  const teams = [
    ...(districtTeams ?? []),
    ...guests.filter((tm) => tm.age_group === cat).map((tm) => ({ ...tm, school: `${tm.school} (зочин${tm.district ? ` · ${tm.district}` : ''})` })),
  ];
  teams.sort((a, b) => a.school.localeCompare(b.school, 'mn', { numeric: true }));

  return (
    <div className="col" style={{ gap: 18 }}>
      <div className="col" style={{ gap: 4 }}>
        <Link href="/moderator/tournaments" className="muted" style={{ fontWeight: 700 }}>← Тэмцээнүүд</Link>
        <h1 className="title" style={{ fontSize: 28 }}>{t.name}</h1>
        <span className="muted">{[t.venue, t.starts_on && `${t.starts_on} – ${t.ends_on ?? ''}`].filter(Boolean).join(' · ')}</span>
        <Link href={`/moderator/tournaments/${id}/results`} className="btn dark small press" style={{ alignSelf: 'flex-start', marginTop: 8 }}>Дүн, байр эзлэлт · экспорт</Link>
      </div>
      <section className="card col" style={{ gap: 8 }}>
        <strong>Оролцох тойрог, сургууль · {schoolIds.length}</strong>
        {districts.map((d) => (
          <div key={d.name} className="col" style={{ gap: 6 }}>
            <span className="label">{d.name}</span>
            <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
              {d.schools.map((s) => <span key={s.id} className="tag soon">{s.name}</span>)}
              {!d.schools.length && <span className="muted" style={{ fontSize: 13 }}>Сургууль алга</span>}
            </div>
          </div>
        ))}
        {!districts.length && <span className="muted">Тойрог сонгоогүй тэмцээн.</span>}
        <div className="col" style={{ gap: 6, marginTop: 6 }}>
          <span className="label">ЗОЧИН БАГ · өөр тойргоос урьсан</span>
          <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
            {guests.map((tm) => (
              <form key={tm.id} action={removeGuestTeam} className="tag soon row" style={{ gap: 6 }}>
                <input type="hidden" name="tournament_id" value={id} />
                <input type="hidden" name="team_id" value={tm.id} />
                <span>{tm.school} · {tm.age_group}{tm.district ? ` · ${tm.district}` : ''}</span>
                {isMod && <Submit className="btn small press" style={{ background: 'transparent', padding: '0 4px', height: 22 }} aria-label={`${tm.school} зочин багийг хасах`} pending="…">✕</Submit>}
              </form>
            ))}
            {!guests.length && <span className="muted" style={{ fontSize: 13 }}>Зочин баг алга.</span>}
          </div>
          {isMod && !!guestCandidates.length && (
            <form action={addGuestTeam} className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <input type="hidden" name="tournament_id" value={id} />
              <select name="team_id" className="input" required defaultValue="" style={{ maxWidth: 420 }} aria-label="Зочин баг">
                <option value="" disabled>Өөр тойргийн баг сонгох</option>
                {guestCandidates.map((tm) => <option key={tm.id} value={tm.id}>{tm.school} · {tm.age_group}{tm.district ? ` · ${tm.district}` : ''}</option>)}
              </select>
              <Submit className="btn ghost small press" pending="Нэмж байна…">Зочноор нэмэх</Submit>
            </form>
          )}
        </div>
      </section>
      <Flash ok={msg.ok} err={msg.err} />

      <div className="tablebox">
        <table className="box">
          <thead><tr><th>Цаг</th><th>Ангилал</th><th>Тоглолт</th><th>Талбай</th><th>Төлөв</th><th>Статистикч</th><th>Шууд дамжуулалт</th><th></th></tr></thead>
          <tbody>
            {(games ?? []).map((g) => (
              <tr key={g.id}>
                <td>{fmtDayTime(g.starts_at)}</td>
                <td>{g.age_group}</td>
                <td style={{ fontWeight: 800, lineHeight: 1.35 }}>{g.home?.school}<br /><span className="muted" style={{ fontWeight: 700 }}>– {g.away?.school}</span></td>
                <td>{g.court ?? '—'}</td>
                <td><span className={`tag ${g.status === 'live' ? 'live' : g.status === 'final' ? 'done' : 'soon'}`}>{STATUS[g.status]}</span></td>
                <td>
                  <form action={assignStatistician} className="row" style={{ gap: 6 }}>
                    <input type="hidden" name="game_id" value={g.id} />
                    <input type="hidden" name="tournament_id" value={id} />
                    <select name="statistician_id" defaultValue={g.statistician_id ?? ''} className="input" style={{ height: 40, minWidth: 140, borderColor: g.statistician_id ? undefined : 'var(--red-line)' }} aria-label="Статистикч">
                      <option value="">— Сонгоогүй —</option>
                      {activeStats.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                    </select>
                    <Submit className="btn ghost small press" pending="Хадгалж байна…">Хадгалах</Submit>
                  </form>
                </td>
                <td>
                  <form action={setStream} className="col" style={{ gap: 6, minWidth: 230 }}>
                    <input type="hidden" name="game_id" value={g.id} />
                    <input type="hidden" name="tournament_id" value={id} />
                    <input name="stream_url" defaultValue={g.stream_url ?? ''} className="input" style={{ height: 38 }} placeholder="YouTube / Facebook холбоос" aria-label="Видео холбоос" inputMode="url" />
                    <span className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                      <label className="row" style={{ gap: 6, fontWeight: 700, fontSize: 13 }}>
                        <input type="checkbox" name="public_live" defaultChecked={g.public_live} /> Нийтэд нээх
                      </label>
                      <Submit className="btn ghost small press" pending="…">Хадгалах</Submit>
                      {g.public_live && <Link className="btn ghost small press" href={`/live/${g.id}`} target="_blank">Үзэх ↗</Link>}
                      {g.public_live && <Link className="btn ghost small press" href={`/overlay/${g.id}`} target="_blank" title="OBS → Sources → Browser: энэ хаяг, 1920×1080">OBS ↗</Link>}
                    </span>
                  </form>
                </td>
                <td>
                  {g.status === 'scheduled' && (
                    <details style={{ marginBottom: 6 }}>
                      <summary className="btn ghost small press" style={{ listStyle: 'none' }}>Засах</summary>
                      <form action={updateGame} className="col" style={{ gap: 6, marginTop: 6, minWidth: 190 }}>
                        <input type="hidden" name="game_id" value={g.id} />
                        <input type="hidden" name="tournament_id" value={id} />
                        <input className="input" style={{ height: 38 }} type="date" name="date" required defaultValue={ubDate(g.starts_at)} aria-label="Огноо" />
                        <input className="input" style={{ height: 38 }} type="time" name="time" required defaultValue={ubTime(g.starts_at)} aria-label="Цаг" />
                        <input className="input" style={{ height: 38 }} name="court" defaultValue={g.court ?? ''} placeholder="Талбай" aria-label="Талбай" />
                        <Submit className="btn dark small press" pending="Хадгалж байна…">Хадгалах</Submit>
                      </form>
                    </details>
                  )}
                  {g.status === 'scheduled' && (
                    <form action={deleteGame}>
                      <input type="hidden" name="game_id" value={g.id} />
                      <input type="hidden" name="tournament_id" value={id} />
                      <Submit className="btn small press" style={{ background: 'transparent', color: 'var(--red-ink)' }} aria-label="Тоглолт устгах" pending="Устгаж байна…">Устгах</Submit>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {!games?.length && <tr><td colSpan={8} className="muted">Тоглолт алга.</td></tr>}
          </tbody>
        </table>
      </div>

      <section className="card col" style={{ maxWidth: 820 }}>
        <strong style={{ fontSize: 17 }}>Тоглолт нэмэх</strong>
        <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
          {CATEGORIES.map((c) => (
            <Link key={c} href={`/moderator/tournaments/${id}?cat=${c}`} className={`chip press ${c === cat ? 'on' : ''}`} style={{ display: 'inline-flex', alignItems: 'center' }}>{c}</Link>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 13 }}>{categoryLabel(cat)} · {teams.length} баг (зочин багийг оролцуулаад)</span>
        {teams.length < 2 ? (
          <div className="note amber">Энэ ангилалд 2-оос цөөн баг байна. <Link href="/registry" style={{ textDecoration: 'underline' }}>Сургууль, баг, тамирчид</Link> хэсэгт бүртгэлийн ажилтан нэмнэ.</div>
        ) : (
          <form action={createGame} className="col">
            <input type="hidden" name="tournament_id" value={id} />
            <div className="grid2">
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Баг 1 (гэрийн)
                <select name="home_team_id" className="input" required defaultValue="">
                  <option value="" disabled>Сонгох</option>
                  {teams.map((tm) => <option key={tm.id} value={tm.id}>{tm.school}{tm.coach_name ? ` · ${tm.coach_name}` : ''}</option>)}
                </select>
              </label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Баг 2
                <select name="away_team_id" className="input" required defaultValue="">
                  <option value="" disabled>Сонгох</option>
                  {teams.map((tm) => <option key={tm.id} value={tm.id}>{tm.school}{tm.coach_name ? ` · ${tm.coach_name}` : ''}</option>)}
                </select>
              </label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Огноо<input className="input" type="date" name="date" required defaultValue={t.starts_on ?? ''} /></label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Цаг<input className="input" type="time" name="time" required defaultValue="14:00" /></label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Талбай<input className="input" name="court" placeholder="Талбай 1" /></label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Статистикч
                <select name="statistician_id" className="input" defaultValue="">
                  <option value="">— Дараа оноох —</option>
                  {activeStats.map((s) => <option key={s.id} value={s.id}>{s.full_name}</option>)}
                </select>
              </label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Үеийн тоо<input className="input" type="number" name="periods" min={1} max={6} defaultValue={4} /></label>
              <label className="col" style={{ gap: 6, fontWeight: 800 }}>Нэг үе (минут)<input className="input" type="number" name="period_minutes" min={2} max={12} step={0.5} defaultValue={6} /></label>
            </div>
            <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Нэмж байна…">Тоглолт нэмэх</Submit>
          </form>
        )}
      </section>
    </div>
  );
}
