// Server-only (uses the secret key; import it only from route handlers and server components): builds the public live feed of one game with the secret key, but only for games a
// moderator marked public. Everything is computed from the same event log as the box score.
import { supabaseAdmin } from '../supabase/admin';
import { eventFromRow } from '../data/rows';
import { gameReport } from '../stats/report';
import { LABELS, MADE, type PlayerLine } from '../stats/box';
import { categoryLabel } from '../league/categories';
import { embedFor } from './embed';
import type { LiveFeed, LivePlay } from './types';
import type { PlayType, RosterEntry } from '../types';

const TEAM_FOUL_BONUS = 5;
const frac = (m: number, a: number) => `${m}/${a}`;

export async function loadLiveFeed(gameId: string): Promise<LiveFeed | null> {
  if (!/^[0-9a-f-]{36}$/i.test(gameId)) return null;
  const db = supabaseAdmin();
  const { data: g } = await db.from('games')
    .select('id, starts_at, court, age_group, periods, period_seconds, status, public_live, stream_url, clock_period, clock_seconds, clock_running, clock_at, home_team_id, away_team_id, tournament:tournaments(name), home:teams!games_home_team_id_fkey(id, school), away:teams!games_away_team_id_fkey(id, school)')
    .eq('id', gameId).maybeSingle();
  if (!g || !g.public_live) return null;
  const [{ data: players }, { data: rosterRows }, { data: eventRows }] = await Promise.all([
    db.from('players').select('id, team_id, full_name, jersey').in('team_id', [g.home_team_id, g.away_team_id]),
    db.from('game_rosters').select('player_id, team_id, jersey, is_starter, source').eq('game_id', gameId),
    db.from('game_events').select('*').eq('game_id', gameId).order('client_seq').order('id').range(0, 9999),
  ]);
  const roster: RosterEntry[] = (rosterRows ?? []).map((r) => ({ playerId: r.player_id, teamId: r.team_id, jersey: r.jersey, isStarter: r.is_starter, source: r.source }));
  const rep = gameReport((eventRows ?? []).map(eventFromRow), roster, [g.home_team_id, g.away_team_id], g.period_seconds, g.periods);
  const st = rep.state;
  const byId = new Map((players ?? []).map((p) => [p.id, p]));
  const jersey = (pid: string) => roster.find((r) => r.playerId === pid)?.jersey ?? byId.get(pid)?.jersey ?? null;
  const nm = (pid?: string | null) => (pid ? byId.get(pid)?.full_name ?? '' : '');
  /* eslint-disable @typescript-eslint/no-explicit-any */
  const team = (t: any) => ({
    id: t.id, school: t.school, pts: st.teams[t.id]?.pts ?? 0,
    fouls: st.teams[t.id]?.foulsThisPeriod ?? 0, timeouts: st.teams[t.id]?.timeouts ?? 0,
    bonus: (st.teams[t.id]?.foulsThisPeriod ?? 0) >= TEAM_FOUL_BONUS,
  });
  const home = g.home as any, away = g.away as any;

  const plays: LivePlay[] = [];
  for (let i = st.effective.length - 1; i >= 0 && plays.length < 12; i--) {
    const e = st.effective[i];
    const who = nm(e.playerId);
    const pts = MADE[e.type as PlayType] ?? 0;
    let text = '';
    if (e.type === 'sub') text = `Солилт · ↑ ${nm(e.playerInId)} ↓ ${who}`;
    else if (e.type === 'period_start') text = `${e.period}-р үе эхэллээ`;
    else if (e.type === 'period_end') text = `${e.period}-р үе дууслаа`;
    else if (e.type === 'timeout') text = 'Завсарлага';
    else if (pts) text = `${who || 'Баг'} · +${pts} ${pts === 1 ? 'чөлөөт' : 'оноо'}`;
    else if (e.type in LABELS) text = `${who || 'Баг'} · ${e.type.startsWith('m') ? '✗ ' : ''}${LABELS[e.type as PlayType]}`;
    if (text) plays.push({ id: e.id, text, teamId: e.teamId ?? null, period: e.period, clock: e.clock, pts });
  }

  const line = (l: PlayerLine) => ({
    id: l.playerId, teamId: l.teamId, name: nm(l.playerId), jersey: jersey(l.playerId), onCourt: l.onCourt,
    seconds: l.seconds, pts: l.pts, reb: l.reb, ast: l.as, stl: l.st, blk: l.bl, to: l.to, pf: l.pf,
    fg: frac(l.p2 + l.p3, l.p2 + l.m2 + l.p3 + l.m3), tp: frac(l.p3, l.p3 + l.m3), ft: frac(l.p1, l.p1 + l.m1),
  });

  return {
    id: g.id, tournament: (g.tournament as any)?.name ?? 'Grassroots League', ageGroup: g.age_group, category: categoryLabel(g.age_group),
    court: g.court, startsAt: g.starts_at, status: g.status, periods: g.periods, periodSeconds: g.period_seconds,
    home: team(home), away: team(away),
    periodPts: { home: rep.teams[home.id].periodPts, away: rep.teams[away.id].periodPts },
    clock: g.clock_at ? { period: g.clock_period ?? 1, seconds: g.clock_seconds ?? g.period_seconds, running: !!g.clock_running && g.status === 'live', at: Date.parse(g.clock_at) } : null,
    serverNow: Date.now(),
    embed: embedFor(g.stream_url),
    players: Object.values(st.players).map(line).sort((a, b) => (a.jersey ?? 999) - (b.jersey ?? 999)),
    plays,
  };
}
