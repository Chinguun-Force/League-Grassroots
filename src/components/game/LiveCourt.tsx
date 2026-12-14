'use client';

// The scoring court: a wooden basketball floor with all ten players on it.
// Wide (tablet, landscape): horizontal court, home team on the left half, away on the right.
// Narrow (phone): vertical court, home team in the top half, away in the bottom half.
// Players keep their spot: a substitute takes the place of the player who went out.
import type { CSSProperties, ReactNode } from 'react';

// home half, in metres on a 28 × 15 court (x along the court); the away half mirrors x
const SLOTS: [number, number][] = [[11.2, 7.5], [8.6, 2.6], [8.6, 12.4], [4.1, 3.9], [4.1, 11.1]];
// standing court (phone): the half is narrow and short, so wings and bigs sit in different lanes
const SLOTS_V: [number, number][] = [[12.0, 7.5], [8.3, 2.3], [8.3, 12.7], [3.6, 5.0], [3.6, 10.0]];
export const POS = ['PG', 'SG', 'SF', 'PF', 'C'];

/** Where slot i of a side sits, as percentages of the court box in both orientations. */
export function slotStyle(side: 0 | 1, i: number): CSSProperties {
  const [hx, hy] = SLOTS[i % SLOTS.length];
  const [vx, vy] = SLOTS_V[i % SLOTS_V.length];
  const x = side === 0 ? hx : 28 - hx;
  const xv = side === 0 ? vx : 28 - vx;
  return {
    '--hl': `${((x + 1) / 30) * 100}%`, '--ht': `${((hy + 1) / 17) * 100}%`,
    '--vl': `${((vy + 1) / 17) * 100}%`, '--vt': `${((xv + 1) / 30) * 100}%`,
  } as CSSProperties;
}

function HalfLines() {
  return (
    <>
      <rect x={0} y={5.05} width={5.8} height={4.9} className="paint" />
      <path d="M0 5.05 H5.8 V9.95 H0" />
      <path d="M5.8 5.7 A1.8 1.8 0 0 1 5.8 9.3" />
      <path d="M5.8 5.7 A1.8 1.8 0 0 0 5.8 9.3" strokeDasharray="0.3 0.25" />
      <path d="M0 0.9 L2.99 0.9 A6.75 6.75 0 0 1 2.99 14.1 L0 14.1" />
      <path d="M1.575 6.25 A1.25 1.25 0 0 1 1.575 8.75" strokeDasharray="0.15 0.15" />
      <path d="M1.2 6.6 V8.4" strokeWidth={0.14} />
      <circle cx={1.575} cy={7.5} r={0.23} className="rim" />
      {[1.75, 2.85, 3.95].map((x) => <path key={x} d={`M${x} 4.9 V5.05 M${x} 9.95 V10.1`} strokeWidth={0.1} />)}
    </>
  );
}

/** The floor, drawn in horizontal court coordinates (−1…29 × −1…16, a 1 m apron around the lines). */
function Floor({ id }: { id: string }) {
  return (
    <>
      <defs>
        <pattern id={`${id}-planks`} width={7} height={1.5} patternUnits="userSpaceOnUse">
          <rect width={7} height={0.5} fill="#D9A46A" />
          <rect y={0.5} width={7} height={0.5} fill="#CF975B" />
          <rect y={1} width={7} height={0.5} fill="#DDAB73" />
          <path d="M0 0.5 H7 M0 1 H7 M0 1.5 H7" stroke="#B9824A" strokeWidth={0.02} />
          <path d="M2.3 0 V0.5 M5.6 0.5 V1 M3.9 1 V1.5" stroke="#B9824A" strokeWidth={0.03} />
        </pattern>
      </defs>
      <rect x={-1} y={-1} width={30} height={17} fill={`url(#${id}-planks)`} />
      <rect x={-1} y={-1} width={30} height={17} fill="none" stroke="#9A5B26" strokeWidth={2} strokeOpacity={0.55} />
      <g className="lines" fill="none" stroke="#fff" strokeWidth={0.08} strokeLinecap="round">
        <rect x={0} y={0} width={28} height={15} />
        <path d="M14 0 V15" />
        <circle cx={14} cy={7.5} r={1.8} />
        <HalfLines />
        <g transform="translate(28,0) scale(-1,1)"><HalfLines /></g>
      </g>
    </>
  );
}

export function CourtFloor({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div className="floor-court" role="group" aria-label={label}>
      <svg className="floor-h" viewBox="-1 -1 30 17" aria-hidden><Floor id="fh" /></svg>
      <svg className="floor-v" viewBox="-1 -1 17 30" aria-hidden>
        {/* transpose x ↔ y: the same court, standing up */}
        <g transform="matrix(0 1 1 0 0 0)"><Floor id="fv" /></g>
      </svg>
      {children}
    </div>
  );
}
