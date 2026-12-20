// "17 сургууль", "Эрдэнэт 17-р сургууль" and "17-р сургууль" are the same school: compare names by what is
// left after dropping the city, the word "school", ordinal suffixes, spacing and punctuation.
const NOISE = /(ерөнхий боловсролын|сургуулийн|сургууль|дугаар|эрдэнэт|ебс)/g;

export function schoolKey(name: string): string {
  const s = name.toLowerCase().replace(NOISE, ' ');
  const num = s.match(/\d+/);
  if (num) return num[0].replace(/^0+/, ''); // numbered schools: the number is the identity
  return s.replace(/[^a-zа-яөүё0-9]/gi, '');
}

/** The existing school a typed name most likely means: exact (ignoring case/spacing) first, then same key. */
export function matchSchool<T extends { name: string }>(typed: string, existing: T[]): { match: T | null; ambiguous: T[] } {
  const norm = (x: string) => x.toLowerCase().replace(/\s+/g, ' ').trim();
  const exact = existing.find((s) => norm(s.name) === norm(typed));
  if (exact) return { match: exact, ambiguous: [] };
  const key = schoolKey(typed);
  if (!key) return { match: null, ambiguous: [] };
  const same = existing.filter((s) => schoolKey(s.name) === key);
  return same.length === 1 ? { match: same[0], ambiguous: [] } : { match: null, ambiguous: same };
}
