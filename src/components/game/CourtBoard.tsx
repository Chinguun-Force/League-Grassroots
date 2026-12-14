'use client';

// Tactic-board view of the starting five: a full court, home team in the left half, away team in the right.
import type { Player } from '@/lib/types';

export const POSITIONS = ['PG', 'SG', 'SF', 'PF', 'C'] as const;
// left half, in metres on a 28 × 15 court; the away half mirrors them
const SLOTS: [number, number][] = [[11, 7.5], [8.3, 2.9], [8.3, 12.1], [4.6, 4.4], [4.6, 10.6]];

function Half() {
  return (
    <g fill="none" stroke="#fff" strokeWidth={0.07} strokeLinecap="round">
      <rect x={0} y={5.05} width={5.8} height={4.9} fill="rgba(255,255,255,.07)" />
      <circle cx={5.8} cy={7.5} r={1.8} />
      <path d="M0 0.9 L2.99 0.9 A6.75 6.75 0 0 1 2.99 14.1 L0 14.1" />
      <path d="M1.2 6.6 V8.4" strokeWidth={0.12} />
      <circle cx={1.575} cy={7.5} r={0.225} stroke="#F7A35C" />
      <path d="M1.575 6.25 A1.25 1.25 0 0 1 1.575 8.75" strokeDasharray="0.15 0.15" />
    </g>
  );
}

export interface BoardTeam {
  name: string;
  color: string;
  starters: string[];
  locked: boolean;
}

export function CourtBoard({ teams, players, onRemove }: {
  teams: [BoardTeam, BoardTeam];
  players: Player[];
  onRemove: (side: 0 | 1, playerId: string) => void;
}) {
  const byId = new Map(players.map((p) => [p.id, p]));
  return (
    <section className="courtboard" aria-label="Тактикийн самбар · гарааны 5">
      <div className="cb-head">
        <span><i style={{ background: teams[0].color }} />{teams[0].name} · {teams[0].starters.length}/5</span>
        <span>{teams[1].name} · {teams[1].starters.length}/5<i style={{ background: teams[1].color }} /></span>
      </div>
      <div className="cb-court">
        <svg viewBox="0 0 28 15" preserveAspectRatio="none" aria-hidden>
          <rect width={28} height={15} fill="#1C5A45" />
          <g fill="none" stroke="#fff" strokeWidth={0.07}>
            <rect x={0.035} y={0.035} width={27.93} height={14.93} />
            <path d="M14 0 V15" />
            <circle cx={14} cy={7.5} r={1.8} />
          </g>
          <Half />
          <g transform="translate(28,0) scale(-1,1)"><Half /></g>
        </svg>
        {([0, 1] as const).flatMap((side) => SLOTS.map(([x, y], i) => {
          const pid = teams[side].starters[i];
          const p = pid ? byId.get(pid) : undefined;
          const left = side === 0 ? x : 28 - x;
          const style = { left: `${(left / 28) * 100}%`, top: `${(y / 15) * 100}%` };
          if (!p) {
            return (
              <span key={`${side}-${i}`} className="cb-slot" style={style} aria-label={`${teams[side].name} ${POSITIONS[i]} сул`}>
                <b>{POSITIONS[i]}</b>
              </span>
            );
          }
          return (
            <button key={`${side}-${i}`} type="button" className="cb-token press" style={style} disabled={teams[side].locked}
              title={teams[side].locked ? p.fullName : `${p.fullName} — дарж хасна`}
              aria-label={`${POSITIONS[i]} ${p.fullName}${teams[side].locked ? '' : ', дарж хасах'}`}
              onClick={() => onRemove(side, p.id)}>
              <span className="cb-dot" style={{ background: teams[side].color }}>{p.jersey ?? '–'}</span>
              <span className="cb-name">{p.fullName}</span>
              <span className="cb-pos">{POSITIONS[i]}</span>
            </button>
          );
        }))}
      </div>
      <span className="muted cb-hint">Доорх жагсаалтаас одоор сонгоход талбай дээр байрлана. Талбай дээрх тоглогчийг дарж хасна.</span>
    </section>
  );
}
