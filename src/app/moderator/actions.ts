'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireModerator } from '@/lib/auth';
import { supabaseServer } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isCategory, MAX_TEAM_SIZE, statModeFor } from '@/lib/league/categories';
import { syncFromGrassroots } from '@/lib/grassroots/sync';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const back = (path: string, msg: { ok?: string; err?: string }): never => {
  const q = new URLSearchParams(msg as Record<string, string>).toString();
  redirect(`${path}?${q}`);
};

// ───────────── statisticians ─────────────
export async function createStatistician(f: FormData) {
  await requireModerator();
  const full_name = str(f, 'full_name'), email = str(f, 'email').toLowerCase(), phone = str(f, 'phone'), password = str(f, 'password');
  if (full_name.length < 2 || !email.includes('@')) back('/moderator/statisticians', { err: 'Нэр, имэйлээ шалгана уу' });
  if (password.length < 8) back('/moderator/statisticians', { err: 'Нууц үг дор хаяж 8 тэмдэгт' });
  const { error } = await supabaseAdmin().auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name, phone },
  });
  if (error) back('/moderator/statisticians', { err: error.message.includes('already') ? 'Энэ имэйлээр эрх аль хэдийн байна' : error.message });
  revalidatePath('/moderator/statisticians');
  back('/moderator/statisticians', { ok: `${full_name} нэмэгдлээ. Нэвтрэх: ${email}` });
}

export async function setStatisticianActive(f: FormData) {
  await requireModerator();
  const id = str(f, 'id'), active = str(f, 'active') === '1';
  const admin = supabaseAdmin();
  const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : '876000h' });
  if (error) back('/moderator/statisticians', { err: error.message });
  await admin.from('profiles').update({ active }).eq('id', id);
  revalidatePath('/moderator/statisticians');
  back('/moderator/statisticians', { ok: active ? 'Эрхийг сэргээлээ' : 'Эрхийг түр хаалаа' });
}

export async function resetPassword(f: FormData) {
  await requireModerator();
  const id = str(f, 'id'), password = str(f, 'password');
  if (password.length < 8) back('/moderator/statisticians', { err: 'Нууц үг дор хаяж 8 тэмдэгт' });
  const { error } = await supabaseAdmin().auth.admin.updateUserById(id, { password });
  if (error) back('/moderator/statisticians', { err: error.message });
  back('/moderator/statisticians', { ok: 'Нууц үг солигдлоо' });
}

// ───────────── tournaments & games ─────────────
export async function createTournament(f: FormData) {
  await requireModerator();
  const name = str(f, 'name');
  const districtIds = f.getAll('district_ids').map(String).filter(Boolean);
  if (name.length < 3) back('/moderator/tournaments', { err: 'Тэмцээний нэр оруулна уу' });
  if (!districtIds.length) back('/moderator/tournaments', { err: 'Дор хаяж нэг тойрог сонгоно уу' });
  const db = await supabaseServer();
  const { data: ds } = await db.from('districts').select('name').in('id', districtIds);
  const { data, error } = await db.from('tournaments').insert({
    name, district: (ds ?? []).map((d) => d.name).join(', ') || null, venue: str(f, 'venue') || null,
    starts_on: str(f, 'starts_on') || null, ends_on: str(f, 'ends_on') || null,
  }).select('id').single();
  if (error) back('/moderator/tournaments', { err: error.message });
  const link = await db.from('tournament_districts').insert(districtIds.map((d) => ({ tournament_id: data!.id, district_id: d })));
  if (link.error) back('/moderator/tournaments', { err: link.error.message });
  revalidatePath('/moderator/tournaments');
  redirect(`/moderator/tournaments/${data!.id}?ok=${encodeURIComponent('Тэмцээн үүслээ. Сонгосон тойргийн сургуулиуд орсон. Одоо тоглолтуудаа нэмнэ үү.')}`);
}

export async function createGame(f: FormData) {
  await requireModerator();
  const tid = str(f, 'tournament_id'), home = str(f, 'home_team_id'), away = str(f, 'away_team_id');
  const path = `/moderator/tournaments/${tid}`;
  if (!home || !away || home === away) back(path, { err: 'Хоёр өөр баг сонгоно уу' });
  const date = str(f, 'date'), time = str(f, 'time');
  if (!date || !time) back(path, { err: 'Огноо, цагаа оруулна уу' });
  const db = await supabaseServer();
  const { data: teams } = await db.from('teams').select('id, age_group, school:schools(district_id)').in('id', [home, away]);
  const { data: tds } = await db.from('tournament_districts').select('district_id').eq('tournament_id', tid);
  const allowed = new Set((tds ?? []).map((x) => x.district_id));
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  if ((teams ?? []).some((t: any) => !allowed.has(t.school?.district_id))) back(path, { err: 'Баг энэ тэмцээний тойрогт хамаарахгүй байна' });
  const cats = new Set((teams ?? []).map((t) => t.age_group));
  if (cats.size !== 1) back(path, { err: 'Хоёр баг нэг ангилалд (жишээ нь U13B) байх ёстой' });
  const category = [...cats][0];
  if (!isCategory(category)) back(path, { err: 'Ангилал буруу' });
  const minutes = Number(str(f, 'period_minutes') || 6);
  const { error } = await db.from('games').insert({
    tournament_id: tid, home_team_id: home, away_team_id: away,
    starts_at: `${date}T${time}:00+08:00`, court: str(f, 'court') || null,
    age_group: category, stat_mode: statModeFor(category),
    periods: Number(str(f, 'periods') || 4), period_seconds: Math.round(minutes * 60),
    statistician_id: str(f, 'statistician_id') || null,
  });
  if (error) back(path, { err: error.message });
  revalidatePath(path);
  back(path, { ok: 'Тоглолт нэмэгдлээ' });
}

export async function assignStatistician(f: FormData) {
  await requireModerator();
  const gid = str(f, 'game_id'), tid = str(f, 'tournament_id');
  const db = await supabaseServer();
  const { error } = await db.from('games').update({ statistician_id: str(f, 'statistician_id') || null }).eq('id', gid);
  if (error) back(`/moderator/tournaments/${tid}`, { err: error.message });
  revalidatePath(`/moderator/tournaments/${tid}`);
  back(`/moderator/tournaments/${tid}`, { ok: 'Статистикч оноогдлоо' });
}

export async function deleteGame(f: FormData) {
  await requireModerator();
  const gid = str(f, 'game_id'), tid = str(f, 'tournament_id');
  const db = await supabaseServer();
  const { error } = await db.from('games').delete().eq('id', gid).eq('status', 'scheduled');
  if (error) back(`/moderator/tournaments/${tid}`, { err: error.message });
  revalidatePath(`/moderator/tournaments/${tid}`);
  back(`/moderator/tournaments/${tid}`, { ok: 'Тоглолт устгагдлаа' });
}

// ───────────── Grassroots data ─────────────
export async function runSync() {
  await requireModerator();
  const r = await syncFromGrassroots(supabaseAdmin());
  revalidatePath('/moderator/grassroots');
  back('/moderator/grassroots', r.ok
    ? { ok: `${r.districts} тойрог, ${r.schools} сургууль, ${r.teams} анги, ${r.players} хүүхэд татлаа. ${r.message}` }
    : { err: r.message });
}

/** Until the Grassroots API exists: add a team and its children by hand. */
export async function addTeamManually(f: FormData) {
  await requireModerator();
  const school = str(f, 'school'), districtName = str(f, 'district'), category = str(f, 'age_group');
  if (school.length < 2 || districtName.length < 2 || !isCategory(category)) back('/moderator/grassroots', { err: 'Тойрог, сургууль, ангиллаа оруулна уу' });
  const lines = str(f, 'players').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length > MAX_TEAM_SIZE) back('/moderator/grassroots', { err: `Нэг баг хамгийн ихдээ ${MAX_TEAM_SIZE} хүүхэдтэй байна (${lines.length} оруулсан)` });
  const db = await supabaseServer();

  // find or create the district and the school (manual rows have no external_id)
  let { data: dist } = await db.from('districts').select('id').eq('name', districtName).limit(1).maybeSingle();
  if (!dist) {
    const r = await db.from('districts').insert({ name: districtName }).select('id').single();
    if (r.error) back('/moderator/grassroots', { err: r.error.message });
    dist = r.data;
  }
  let { data: sch } = await db.from('schools').select('id').eq('district_id', dist!.id).eq('name', school).limit(1).maybeSingle();
  if (!sch) {
    const r = await db.from('schools').insert({ name: school, district_id: dist!.id, district: districtName }).select('id').single();
    if (r.error) back('/moderator/grassroots', { err: r.error.message });
    sch = r.data;
  }

  const { data: team, error } = await db.from('teams').insert({
    school, school_id: sch!.id, district: districtName, age_group: category, coach_name: str(f, 'coach_name') || null,
  }).select('id').single();
  if (error) back('/moderator/grassroots', { err: error.message });
  // one child per line: "7 Анар" (number optional)
  const players = lines.map((l) => {
    const m = l.match(/^(\d{1,2})\s+(.+)$/);
    return { team_id: team!.id, jersey: m ? Number(m[1]) : null, full_name: m ? m[2] : l };
  });
  if (players.length) {
    const p = await db.from('players').insert(players);
    if (p.error) back('/moderator/grassroots', { err: p.error.message });
  }
  revalidatePath('/moderator/grassroots');
  back('/moderator/grassroots', { ok: `${districtName} · ${school} ${category} — ${players.length} хүүхэдтэй баг нэмэгдлээ` });
}

// ───────────── session ─────────────
export async function signOut() {
  const db = await supabaseServer();
  await db.auth.signOut();
  redirect('/login');
}
