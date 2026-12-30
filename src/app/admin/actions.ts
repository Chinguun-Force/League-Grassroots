'use server';

// Super admin: creates every League login (moderators, registrars, statisticians, other super admins).
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireSuperAdmin } from '@/lib/auth';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { isRole, ROLE_LABEL } from '@/lib/roles';

const PATH = '/admin/users';
const str = (f: FormData, k: string) => String(f.get(k) ?? '').trim();
const back = (msg: { ok?: string; err?: string }): never => {
  redirect(`${PATH}?${new URLSearchParams(msg as Record<string, string>).toString()}`);
};

/** User management runs with the secret key, so the database cannot see who did it: write the log line here. */
async function logChange(actor: string, summary: string) {
  await supabaseAdmin().from('activity_log').insert({ actor, kind: 'change', summary: summary.slice(0, 500) });
}
const nameOf = async (id: string) =>
  (await supabaseAdmin().from('profiles').select('full_name').eq('id', id).maybeSingle()).data?.full_name ?? 'хэрэглэгч';

export async function createUser(f: FormData) {
  const me = await requireSuperAdmin();
  const full_name = str(f, 'full_name'), email = str(f, 'email').toLowerCase(), phone = str(f, 'phone'), password = str(f, 'password');
  const role = str(f, 'role');
  if (!isRole(role)) back({ err: 'Эрхээ сонгоно уу' });
  if (full_name.length < 2 || !email.includes('@')) back({ err: 'Нэр, имэйлээ шалгана уу' });
  if (password.length < 8) back({ err: 'Нууц үг дор хаяж 8 тэмдэгт' });
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name, phone }, app_metadata: { league_role: role },
  });
  if (error) back({ err: error.message.includes('already') ? 'Энэ имэйлээр эрх аль хэдийн байна' : error.message });
  // the sign-up trigger makes the profile; set the role here too in case the trigger predates it
  await admin.from('profiles').update({ role, full_name, phone: phone || null, email }).eq('id', data.user!.id);
  await logChange(me.id, `Хэрэглэгч нэмсэн: ${full_name} (${ROLE_LABEL[role as keyof typeof ROLE_LABEL]})`);
  revalidatePath(PATH);
  back({ ok: `${ROLE_LABEL[role as keyof typeof ROLE_LABEL]} ${full_name} нэмэгдлээ. Нэвтрэх: ${email}` });
}

export async function setRole(f: FormData) {
  const me = await requireSuperAdmin();
  const id = str(f, 'id'), role = str(f, 'role');
  if (!isRole(role)) back({ err: 'Эрх буруу' });
  if (id === me.id) back({ err: 'Өөрийнхөө эрхийг өөрчлөх боломжгүй' });
  const admin = supabaseAdmin();
  const { error } = await admin.from('profiles').update({ role }).eq('id', id);
  if (error) back({ err: error.message });
  await admin.auth.admin.updateUserById(id, { app_metadata: { league_role: role } });
  await logChange(me.id, `Эрх сольсон: ${await nameOf(id)} → ${ROLE_LABEL[role as keyof typeof ROLE_LABEL]}`);
  revalidatePath(PATH);
  back({ ok: `Эрх солигдлоо: ${ROLE_LABEL[role as keyof typeof ROLE_LABEL]}` });
}

export async function setActive(f: FormData) {
  const me = await requireSuperAdmin();
  const id = str(f, 'id'), active = str(f, 'active') === '1';
  if (id === me.id) back({ err: 'Өөрийгөө хаах боломжгүй' });
  const admin = supabaseAdmin();
  const { error } = await admin.auth.admin.updateUserById(id, { ban_duration: active ? 'none' : '876000h' });
  if (error) back({ err: error.message });
  await admin.from('profiles').update({ active }).eq('id', id);
  await logChange(me.id, `${active ? 'Эрх сэргээсэн' : 'Эрх түр хаасан'}: ${await nameOf(id)}`);
  revalidatePath(PATH);
  back({ ok: active ? 'Эрхийг сэргээлээ' : 'Эрхийг түр хаалаа' });
}

export async function resetPassword(f: FormData) {
  const me = await requireSuperAdmin();
  const id = str(f, 'id'), password = str(f, 'password');
  if (password.length < 8) back({ err: 'Нууц үг дор хаяж 8 тэмдэгт' });
  const { error } = await supabaseAdmin().auth.admin.updateUserById(id, { password });
  if (error) back({ err: error.message });
  await logChange(me.id, `Нууц үг сольсон: ${await nameOf(id)}`);
  back({ ok: 'Нууц үг солигдлоо' });
}
