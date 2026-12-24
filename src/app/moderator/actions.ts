'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireModerator, requireRole } from '@/lib/auth';

/** Games are scheduled by moderators and statisticians; tournaments and guest teams stay with moderators. */
const requireScheduler = () => requireRole('moderator', 'statistician');
import { supabaseServer } from '@/lib/supabase/server';
import { isCategory, statModeFor } from '@/lib/league/categories';

const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const back = (path: string, msg: { ok?: string; err?: string }): never => {
  const q = new URLSearchParams(msg as Record<string, string>).toString();
  redirect(`${path}?${q}`);
};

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
  await requireScheduler();
  const tid = str(f, 'tournament_id'), home = str(f, 'home_team_id'), away = str(f, 'away_team_id');
  const path = `/moderator/tournaments/${tid}`;
  if (!home || !away || home === away) back(path, { err: 'Хоёр өөр баг сонгоно уу' });
  const date = str(f, 'date'), time = str(f, 'time');
  if (!date || !time) back(path, { err: 'Огноо, цагаа оруулна уу' });
  const db = await supabaseServer();
  const { data: teams } = await db.from('teams').select('id, age_group, school:schools(district_id)').in('id', [home, away]);
  const [{ data: tds }, { data: guests }] = await Promise.all([
    db.from('tournament_districts').select('district_id').eq('tournament_id', tid),
    db.from('tournament_teams').select('team_id').eq('tournament_id', tid),
  ]);
  const allowed = new Set((tds ?? []).map((x) => x.district_id));
  const guestIds = new Set((guests ?? []).map((x) => x.team_id));
  /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
  if ((teams ?? []).some((t: any) => !allowed.has(t.school?.district_id) && !guestIds.has(t.id))) back(path, { err: 'Баг энэ тэмцээний тойрогт хамаарахгүй байна. Өөр тойргийн багийг эхлээд «Зочин баг»-аар нэмнэ үү' });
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
  await requireScheduler();
  const gid = str(f, 'game_id'), tid = str(f, 'tournament_id');
  const db = await supabaseServer();
  const { error } = await db.from('games').update({ statistician_id: str(f, 'statistician_id') || null }).eq('id', gid);
  if (error) back(`/moderator/tournaments/${tid}`, { err: error.message });
  revalidatePath(`/moderator/tournaments/${tid}`);
  back(`/moderator/tournaments/${tid}`, { ok: 'Статистикч оноогдлоо' });
}

export async function deleteGame(f: FormData) {
  await requireScheduler();
  const gid = str(f, 'game_id'), tid = str(f, 'tournament_id');
  const db = await supabaseServer();
  const { error } = await db.from('games').delete().eq('id', gid).eq('status', 'scheduled');
  if (error) back(`/moderator/tournaments/${tid}`, { err: error.message });
  revalidatePath(`/moderator/tournaments/${tid}`);
  back(`/moderator/tournaments/${tid}`, { ok: 'Тоглолт устгагдлаа' });
}

/** Change the date, time or court of a game that has not started. */
export async function updateGame(f: FormData) {
  await requireScheduler();
  const gid = str(f, 'game_id'), tid = str(f, 'tournament_id');
  const path = `/moderator/tournaments/${tid}`;
  const date = str(f, 'date'), time = str(f, 'time');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) back(path, { err: 'Огноо, цагаа зөв оруулна уу' });
  const db = await supabaseServer();
  const { error } = await db.from('games')
    .update({ starts_at: `${date}T${time}:00+08:00`, court: str(f, 'court') || null })
    .eq('id', gid).eq('status', 'scheduled');
  if (error) back(path, { err: error.message });
  revalidatePath(path);
  back(path, { ok: 'Тоглолт засагдлаа' });
}

/** Live broadcast settings of one game: the video link (YouTube / Facebook / Cloudflare Stream) and the public page. */
export async function setStream(f: FormData) {
  await requireScheduler();
  const gameId = String(f.get('game_id') ?? '');
  const tournamentId = String(f.get('tournament_id') ?? '');
  const url = String(f.get('stream_url') ?? '').trim();
  const isPublic = f.get('public_live') === 'on';
  const back = `/moderator/tournaments/${tournamentId}`;
  if (url && !/^https:\/\/\S+$/.test(url)) redirect(`${back}?err=${encodeURIComponent('Видео холбоос https:// -ээр эхлэх ёстой')}`);
  const db = await supabaseServer();
  const { error } = await db.from('games').update({ stream_url: url || null, public_live: isPublic }).eq('id', gameId);
  if (error) redirect(`${back}?err=${encodeURIComponent(error.message)}`);
  revalidatePath(back);
  redirect(`${back}?ok=${encodeURIComponent(isPublic ? 'Шууд дамжуулалтын хуудас нээлттэй боллоо' : 'Шууд дамжуулалт хадгалагдлаа')}`);
}

/** Invite a team from another district into this tournament (it keeps its own district). */
export async function addGuestTeam(f: FormData) {
  await requireModerator();
  const tid = str(f, 'tournament_id'), team = str(f, 'team_id');
  const path = `/moderator/tournaments/${tid}`;
  if (!team) back(path, { err: 'Баг сонгоно уу' });
  const db = await supabaseServer();
  const { error } = await db.from('tournament_teams').upsert({ tournament_id: tid, team_id: team });
  if (error) back(path, { err: error.message });
  revalidatePath(path);
  back(path, { ok: 'Зочин баг нэмэгдлээ' });
}

/** Remove a guest team (games it already has stay). */
export async function removeGuestTeam(f: FormData) {
  await requireModerator();
  const tid = str(f, 'tournament_id'), team = str(f, 'team_id');
  const path = `/moderator/tournaments/${tid}`;
  const db = await supabaseServer();
  const { error } = await db.from('tournament_teams').delete().eq('tournament_id', tid).eq('team_id', team);
  if (error) back(path, { err: error.message });
  revalidatePath(path);
  back(path, { ok: 'Зочин багийг хаслаа' });
}
