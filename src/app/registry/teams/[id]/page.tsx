import Link from 'next/link';
import { notFound } from 'next/navigation';
import { supabaseServer } from '@/lib/supabase/server';
import { addPlayers, deletePlayer, deleteTeam, updatePlayer, updateTeam } from '../../actions';
import { MAX_TEAM_SIZE, categoryLabel } from '@/lib/league/categories';
import { Flash } from '@/components/Flash';
import { Submit } from '@/components/Submit';

type P = Promise<{ id: string }>;
type SP = Promise<{ ok?: string; err?: string }>;

export default async function TeamPage({ params, searchParams }: { params: P; searchParams: SP }) {
  const { id } = await params;
  const msg = await searchParams;
  const db = await supabaseServer();
  const { data: team } = await db.from('teams').select('id, school, district, age_group, coach_name, external_id').eq('id', id).maybeSingle();
  if (!team) notFound();
  const [{ data: players }, games] = await Promise.all([
    db.from('players').select('id, full_name, jersey, exam_passed, paid, external_id').eq('team_id', id).order('jersey', { nullsFirst: false }).order('full_name'),
    db.from('games').select('id', { count: 'exact', head: true }).or(`home_team_id.eq.${id},away_team_id.eq.${id}`),
  ]);
  const kids = players ?? [];
  const room = Math.max(0, MAX_TEAM_SIZE - kids.length);
  const jerseys = kids.map((k) => k.jersey).filter((j): j is number => j !== null);
  const dupJersey = jerseys.filter((j, i) => jerseys.indexOf(j) !== i);

  return (
    <div className="col" style={{ gap: 18, maxWidth: 900 }}>
      <div className="col" style={{ gap: 4 }}>
        <Link href="/registry" className="muted" style={{ fontWeight: 700 }}>← Сургууль, баг, тамирчид</Link>
        <h1 className="title" style={{ fontSize: 28 }}>{team.school} · {team.age_group}</h1>
        <span className="muted">{[team.district, categoryLabel(team.age_group), `${kids.length} / ${MAX_TEAM_SIZE} хүүхэд`, games.count ? `${games.count} тоглолтод орсон` : null].filter(Boolean).join(' · ')}</span>
      </div>
      <Flash ok={msg.ok} err={msg.err} />
      {dupJersey.length > 0 && <div className="note amber">Давхардсан өмсгөлийн дугаар: {[...new Set(dupJersey)].map((j) => `#${j}`).join(', ')}. Статистикч андуурахгүйн тулд засна уу.</div>}

      <form action={updateTeam} className="card row" style={{ gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <input type="hidden" name="id" value={team.id} />
        <label className="col" style={{ gap: 6, fontWeight: 800, flex: '1 1 260px' }}>Дасгалжуулагч<input className="input" name="coach_name" defaultValue={team.coach_name ?? ''} /></label>
        <Submit className="btn ghost press" pending="Хадгалж байна…">Хадгалах</Submit>
      </form>

      <div className="tablebox">
        <table className="box">
          <thead><tr><th colSpan={5}>Өмсгөл · Нэр · Үзлэг · Төлбөр</th><th></th></tr></thead>
          <tbody>
            {kids.map((k) => (
              <tr key={k.id}>
                <td colSpan={5} style={{ padding: 0 }}>
                  <form action={updatePlayer} className="row" style={{ gap: 8, padding: '6px 8px 6px 12px' }}>
                    <input type="hidden" name="id" value={k.id} />
                    <input type="hidden" name="team_id" value={team.id} />
                    <input className="input" name="jersey" type="number" min={0} max={99} defaultValue={k.jersey ?? ''} aria-label="Өмсгөлийн дугаар" style={{ height: 40, width: 72 }} />
                    <input className="input" name="full_name" defaultValue={k.full_name} required aria-label="Нэр" style={{ height: 40, flex: '1 1 180px', minWidth: 140 }} />
                    <label className="row" style={{ gap: 6, fontSize: 13, fontWeight: 700 }}><input type="checkbox" name="exam_passed" defaultChecked={k.exam_passed} />Орсон</label>
                    <label className="row" style={{ gap: 6, fontSize: 13, fontWeight: 700 }}><input type="checkbox" name="paid" defaultChecked={k.paid} />Төлсөн</label>
                    <Submit className="btn ghost small press" pending="…">Хадгалах</Submit>
                  </form>
                </td>
                <td>
                  <form action={deletePlayer}>
                    <input type="hidden" name="id" value={k.id} />
                    <input type="hidden" name="team_id" value={team.id} />
                    <Submit className="btn small press" style={{ background: 'transparent', color: 'var(--red-ink)' }} aria-label={`${k.full_name}-г хасах`} pending="…">Хасах</Submit>
                  </form>
                </td>
              </tr>
            ))}
            {!kids.length && <tr><td colSpan={6} className="muted">Хүүхэд бүртгээгүй байна. Доор нэмнэ үү.</td></tr>}
          </tbody>
        </table>
      </div>
      <span className="muted" style={{ fontSize: 13, marginTop: -8 }}>«Үзлэг» — эрүүл мэндийн үзлэгт орсон. Үзлэгт ороогүй хүүхэд бүрэлдэхүүнд сонгогдохгүй.</span>

      {room > 0 ? (
        <form action={addPlayers} className="card col">
          <input type="hidden" name="team_id" value={team.id} />
          <strong style={{ fontSize: 17 }}>Хүүхэд нэмэх · дахиад {room} хүртэл</strong>
          <textarea name="players" rows={Math.min(room, 6)} className="input" style={{ height: 'auto', padding: 12 }} placeholder={'8 Тэнгис\n12 Төгөлдөр'} aria-label="Хүүхдүүд, мөр бүрт нэг" />
          <Submit className="btn dark press" style={{ alignSelf: 'flex-start' }} pending="Нэмж байна…">Нэмэх</Submit>
        </form>
      ) : (
        <div className="note info">Баг дүүрсэн ({MAX_TEAM_SIZE} хүүхэд). Шинэ хүүхэд нэмэхийн өмнө нэгийг хасна уу.</div>
      )}

      <form action={deleteTeam} className="row" style={{ justifyContent: 'flex-end', gap: 10, flexWrap: 'wrap' }}>
        <input type="hidden" name="id" value={team.id} />
        {!games.count && <label className="row muted" style={{ gap: 6, fontSize: 13, fontWeight: 700 }}><input type="checkbox" name="confirm" required />Баг болон {kids.length} хүүхдийг бүрмөсөн устгана</label>}
        <Submit className="btn small press" style={{ background: 'transparent', color: 'var(--red-ink)' }} disabled={!!games.count} pending="Устгаж байна…">Багийг устгах</Submit>
      </form>
    </div>
  );
}
