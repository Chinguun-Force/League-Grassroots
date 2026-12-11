// Pulls districts (with their schools), classes (= teams) and children (= players) from the Grassroots API.
// Runs on the server with the admin client. Idempotent: everything is matched on external_id.
//
// Expected Grassroots API (to agree with the agency — adjust the mappers below if theirs differs):
//   GET {GRASSROOTS_API_URL}/districts → [{ id, name, schools: [{ id, name }] }]
//   GET {GRASSROOTS_API_URL}/classes   → [{ id, school_id, category: "U13B", coach_name }]
//   GET {GRASSROOTS_API_URL}/children  → [{ id, class_id, full_name, jersey_number, exam_passed, paid }]
//   Header: Authorization: Bearer {GRASSROOTS_API_KEY}

import type { SupabaseClient } from '@supabase/supabase-js';
import { isCategory, MAX_TEAM_SIZE } from '../league/categories';

/* eslint-disable @typescript-eslint/no-explicit-any */
// The mock API is for local testing only: never import it into the production database.
export const grassrootsConfigured = () => {
  const url = process.env.GRASSROOTS_API_URL ?? '';
  return !!url && !(process.env.VERCEL_ENV === 'production' && url.includes('/api/mock/'));
};

async function get(path: string): Promise<any[]> {
  const base = process.env.GRASSROOTS_API_URL!.replace(/\/$/, '');
  const res = await fetch(`${base}${path}`, {
    headers: { Authorization: `Bearer ${process.env.GRASSROOTS_API_KEY ?? ''}`, Accept: 'application/json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Grassroots ${path}: HTTP ${res.status}`);
  const body = await res.json();
  return Array.isArray(body) ? body : body.data ?? body.items ?? [];
}

export interface SyncResult { ok: boolean; districts: number; schools: number; teams: number; players: number; message: string }

export async function syncFromGrassroots(db: SupabaseClient): Promise<SyncResult> {
  if (!grassrootsConfigured()) {
    return { ok: false, districts: 0, schools: 0, teams: 0, players: 0, message: 'GRASSROOTS_API_URL тохируулаагүй — Grassroots API ирэхэд идэвхжинэ.' };
  }
  const { data: run } = await db.from('sync_runs').insert({}).select('id').single();
  const now = new Date().toISOString();
  try {
    const [districts, classes, children] = await Promise.all([get('/districts'), get('/classes'), get('/children')]);

    const d = await db.from('districts').upsert(
      districts.map((x) => ({ external_id: String(x.id), name: x.name, synced_at: now })),
      { onConflict: 'external_id' },
    ).select('id, external_id, name');
    if (d.error) throw new Error(d.error.message);
    const districtBy = new Map((d.data ?? []).map((r: any) => [r.external_id, r]));

    // each district carries its schools
    const schools = districts.flatMap((x) => (Array.isArray(x.schools) ? x.schools : []).map((sc: any) => ({ ...sc, district_ext: String(x.id) })));
    const s = await db.from('schools').upsert(
      schools.map((x) => {
        const dist: any = districtBy.get(x.district_ext);
        return { external_id: String(x.id), name: x.name, district_id: dist?.id ?? null, district: dist?.name ?? null, synced_at: now };
      }),
      { onConflict: 'external_id' },
    ).select('id, external_id, name, district');
    if (s.error) throw new Error(s.error.message);
    const schoolBy = new Map((s.data ?? []).map((r: any) => [r.external_id, r]));

    const validClasses = classes.filter((c) => isCategory(String(c.category)));
    const t = await db.from('teams').upsert(
      validClasses.map((c) => {
        const sc: any = schoolBy.get(String(c.school_id));
        return {
          external_id: String(c.id), school_id: sc?.id ?? null, school: sc?.name ?? c.school_name ?? '—',
          district: sc?.district ?? null, age_group: String(c.category), coach_name: c.coach_name ?? null, synced_at: now,
        };
      }),
      { onConflict: 'external_id' },
    ).select('id, external_id');
    if (t.error) throw new Error(t.error.message);
    const teamBy = new Map((t.data ?? []).map((r: any) => [r.external_id, r.id]));

    const rows = children.filter((k) => teamBy.has(String(k.class_id))).map((k) => ({
      external_id: String(k.id), team_id: teamBy.get(String(k.class_id)), full_name: k.full_name,
      jersey: k.jersey_number ?? null, exam_passed: k.exam_passed ?? true, paid: k.paid ?? true, synced_at: now,
    }));
    for (let i = 0; i < rows.length; i += 500) {
      const p = await db.from('players').upsert(rows.slice(i, i + 500), { onConflict: 'external_id' });
      if (p.error) throw new Error(p.error.message);
    }

    const skipped = classes.length - validClasses.length;
    // a class should have at most MAX_TEAM_SIZE children; import them all, but say which classes are over
    const perClass = new Map<string, number>();
    for (const r of rows) perClass.set(r.team_id, (perClass.get(r.team_id) ?? 0) + 1);
    const over = [...perClass.values()].filter((n) => n > MAX_TEAM_SIZE).length;
    const notes = [
      skipped && `${skipped} анги ангиллын кодгүй (U13B гэх мэт) тул алгассан`,
      over && `${over} анги ${MAX_TEAM_SIZE}-аас олон хүүхэдтэй — Grassroots дээр шалгана уу`,
    ].filter(Boolean);
    const result = { ok: true, districts: districts.length, schools: schools.length, teams: validClasses.length, players: rows.length,
      message: notes.length ? notes.join('. ') : 'Амжилттай' };
    if (run) await db.from('sync_runs').update({ ...result, finished_at: new Date().toISOString() }).eq('id', run.id);
    return result;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (run) await db.from('sync_runs').update({ ok: false, message, finished_at: new Date().toISOString() }).eq('id', run.id);
    return { ok: false, districts: 0, schools: 0, teams: 0, players: 0, message };
  }
}
