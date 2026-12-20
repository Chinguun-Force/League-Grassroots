'use server';

// Registrar: districts, schools, teams (classes) and children. Entered by hand until the Grassroots link is ready.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { matchSchool } from '@/lib/registry/schoolKey';
import { requireRegistrar } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isCategory, MAX_TEAM_SIZE } from '@/lib/league/categories';
import { syncFromGrassroots } from '@/lib/grassroots/sync';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const back = (path: string, msg: { ok?: string; err?: string }): never => {
  const q = new URLSearchParams(msg as Record<string, string>).toString();
  redirect(`${path}?${q}`);
};
const inUse = (m: string) => /foreign key|violates/i.test(m);

/** "7 Анар" → jersey 7, name Анар; a line without a number is just the name. */
const parseLine = (l: string) => {
  const m = l.match(/^(\d{1,2})\s+(.+)$/);
  return { jersey: m ? Number(m[1]) : null, full_name: (m ? m[2] : l).trim() };
};
const lines = (f: FormData, k: string) => str(f, k).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

// ───────────── Grassroots import (when the API is connected) ─────────────
export async function runSync() {
  await requireRegistrar();
  const r = await syncFromGrassroots(supabaseAdmin());
  revalidatePath('/registry');
  back('/registry', r.ok
    ? { ok: `${r.districts} тойрог, ${r.schools} сургууль, ${r.teams} анги, ${r.players} хүүхэд татлаа. ${r.message}` }
    : { err: r.message });
}

// ───────────── teams ─────────────
export async function addTeam(f: FormData) {
  await requireRegistrar();
  const school = str(f, 'school'), districtName = str(f, 'district'), category = str(f, 'age_group');
  if (school.length < 2 || districtName.length < 2 || !isCategory(category)) back('/registry', { err: 'Тойрог, сургууль, ангиллаа оруулна уу' });
  const kids = lines(f, 'players');
  if (kids.length > MAX_TEAM_SIZE) back('/registry', { err: `Нэг баг хамгийн ихдээ ${MAX_TEAM_SIZE} хүүхэдтэй байна (${kids.length} оруулсан)` });
  const db = await supabaseServer();

  // find or create the district and the school (hand-entered rows have no external_id)
  // district: same name ignoring case and spacing
  const { data: allDistricts } = await db.from('districts').select('id, name');
  let dist = (allDistricts ?? []).find((d) => d.name.toLowerCase().replace(/\s+/g, ' ').trim() === districtName.toLowerCase().replace(/\s+/g, ' ').trim()) ?? null;
  if (!dist) {
    const r = await db.from('districts').insert({ name: districtName }).select('id, name').single();
    if (r.error) back('/registry', { err: r.error.message });
    dist = r.data;
  }
  // school: "17 сургууль" typed for an existing "Эрдэнэт 17-р сургууль" goes to that school instead of making a twin
  const { data: districtSchools } = await db.from('schools').select('id, name').eq('district_id', dist!.id);
  const { match, ambiguous } = matchSchool(school, districtSchools ?? []);
  if (!match && ambiguous.length) {
    back('/registry', { err: `«${school}» гэдэг нь ${ambiguous.map((x) => `«${x.name}»`).join(', ')}-ийн аль нь болохыг тодорхойлж чадсангүй. Сургуулийн нэрийг яг жагсаалтаас сонгоно уу.` });
  }
  let sch = match;
  if (!sch) {
    const r = await db.from('schools').insert({ name: school, district_id: dist!.id, district: dist!.name }).select('id, name').single();
    if (r.error) back('/registry', { err: r.error.message });
    sch = r.data;
  }
  const schoolName = sch!.name;
  const districtLabel = dist!.name;
  const dup = await db.from('teams').select('id').eq('school_id', sch!.id).eq('age_group', category).limit(1).maybeSingle();
  if (dup.data) back(`/registry/teams/${dup.data.id}`, { err: `${schoolName} ${category} баг аль хэдийн бүртгэлтэй байна. Хүүхдүүдийг энд нэмнэ үү.` });

  const { data: team, error } = await db.from('teams').insert({
    school: schoolName, school_id: sch!.id, district: districtLabel, age_group: category, coach_name: str(f, 'coach_name') || null,
  }).select('id').single();
  if (error) back('/registry', { err: error.message });
  if (kids.length) {
    const p = await db.from('players').insert(kids.map((l) => ({ team_id: team!.id, ...parseLine(l) })));
    if (p.error) back(`/registry/teams/${team!.id}`, { err: p.error.message });
  }
  revalidatePath('/registry');
  const renamed = schoolName !== school ? ` («${school}» гэснийг бүртгэлтэй «${schoolName}»-д нэмлээ)` : '';
  back(`/registry/teams/${team!.id}`, { ok: `${districtLabel} · ${schoolName} ${category} — ${kids.length} хүүхэдтэй баг нэмэгдлээ${renamed}` });
}

export async function updateTeam(f: FormData) {
  await requireRegistrar();
  const id = str(f, 'id');
  const db = await supabaseServer();
  const { error } = await db.from('teams').update({ coach_name: str(f, 'coach_name') || null }).eq('id', id);
  if (error) back(`/registry/teams/${id}`, { err: error.message });
  revalidatePath(`/registry/teams/${id}`);
  back(`/registry/teams/${id}`, { ok: 'Хадгаллаа' });
}

export async function deleteTeam(f: FormData) {
  await requireRegistrar();
  const id = str(f, 'id');
  if (f.get('confirm') !== 'on') back(`/registry/teams/${id}`, { err: 'Устгахын өмнө баталгаажуулах тэмдгийг чагтлана уу' });
  const db = await supabaseServer();
  const used = await db.from('games').select('id', { count: 'exact', head: true }).or(`home_team_id.eq.${id},away_team_id.eq.${id}`);
  if ((used.count ?? 0) > 0) back(`/registry/teams/${id}`, { err: `Энэ баг ${used.count} тоглолтод орсон тул устгах боломжгүй. Эхлээд модератор тоглолтыг устгана.` });
  const { error } = await db.from('teams').delete().eq('id', id);
  if (error) back(`/registry/teams/${id}`, { err: inUse(error.message) ? 'Тоглолтод орсон тул устгах боломжгүй' : error.message });
  revalidatePath('/registry');
  back('/registry', { ok: 'Баг устгагдлаа' });
}

// ───────────── children ─────────────
export async function addPlayers(f: FormData) {
  await requireRegistrar();
  const teamId = str(f, 'team_id');
  const path = `/registry/teams/${teamId}`;
  const kids = lines(f, 'players');
  if (!kids.length) back(path, { err: 'Хүүхдийн нэр оруулна уу' });
  const db = await supabaseServer();
  const { count } = await db.from('players').select('id', { count: 'exact', head: true }).eq('team_id', teamId);
  if ((count ?? 0) + kids.length > MAX_TEAM_SIZE) {
    back(path, { err: `Нэг баг хамгийн ихдээ ${MAX_TEAM_SIZE} хүүхэдтэй. Одоо ${count ?? 0} байна, ${MAX_TEAM_SIZE - (count ?? 0)}-г л нэмж болно.` });
  }
  const { error } = await db.from('players').insert(kids.map((l) => ({ team_id: teamId, ...parseLine(l) })));
  if (error) back(path, { err: error.message });
  revalidatePath(path);
  back(path, { ok: `${kids.length} хүүхэд нэмэгдлээ` });
}

export async function updatePlayer(f: FormData) {
  await requireRegistrar();
  const id = str(f, 'id'), teamId = str(f, 'team_id');
  const path = `/registry/teams/${teamId}`;
  const full_name = str(f, 'full_name');
  if (full_name.length < 2) back(path, { err: 'Нэр хоосон байж болохгүй' });
  const j = str(f, 'jersey');
  const jersey = j === '' ? null : Number(j);
  if (jersey !== null && (!Number.isInteger(jersey) || jersey < 0 || jersey > 99)) back(path, { err: 'Өмсгөлийн дугаар 0–99' });
  const db = await supabaseServer();
  const { error } = await db.from('players').update({
    full_name, jersey, exam_passed: f.get('exam_passed') === 'on', paid: f.get('paid') === 'on',
  }).eq('id', id);
  if (error) back(path, { err: error.message });
  revalidatePath(path);
  back(path, { ok: `${full_name} — хадгаллаа` });
}

export async function deletePlayer(f: FormData) {
  await requireRegistrar();
  const id = str(f, 'id'), teamId = str(f, 'team_id');
  const path = `/registry/teams/${teamId}`;
  const db = await supabaseServer();
  const { error } = await db.from('players').delete().eq('id', id);
  if (error) back(path, { err: inUse(error.message) ? 'Энэ хүүхэд тоглолтод бүртгэгдсэн тул устгах боломжгүй' : error.message });
  revalidatePath(path);
  back(path, { ok: 'Хүүхэд хасагдлаа' });
}
