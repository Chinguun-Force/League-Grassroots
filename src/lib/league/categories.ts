import type { AgeGroup } from '../types';

export const AGES = [7, 9, 11, 13, 15, 18] as const;
export const CATEGORIES: AgeGroup[] = AGES.flatMap((a) => [`U${a}B`, `U${a}G`] as AgeGroup[]);
export const isCategory = (v: string): v is AgeGroup => (CATEGORIES as string[]).includes(v);
/** U7 / U9 keep only the team score. */
export const statModeFor = (c: AgeGroup) => (/^U(7|9)[BG]$/.test(c) ? 'basic' : 'full');
export const categoryLabel = (c: string) => `${c} · ${c.endsWith('G') ? 'охид' : 'хөвгүүд'}`;
