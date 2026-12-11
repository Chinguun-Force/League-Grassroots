import type { AgeGroup } from '../types';

export const AGES = [7, 9, 11, 12, 13, 14, 15, 16, 17, 18] as const;
export const CATEGORIES: AgeGroup[] = AGES.flatMap((a) => [`U${a}B`, `U${a}G`] as AgeGroup[]);
/** A team has at most 18 children (registration forms allow it): 5 on court + up to 13 on the bench. */
export const MAX_TEAM_SIZE = 18;
export const isCategory = (v: string): v is AgeGroup => (CATEGORIES as string[]).includes(v);
/** U7 / U9 keep only the team score. */
export const statModeFor = (c: AgeGroup) => (/^U(7|9)[BG]$/.test(c) ? 'basic' : 'full');
export const categoryLabel = (c: string) => `${c} · ${c.endsWith('G') ? 'охид' : 'хөвгүүд'}`;
