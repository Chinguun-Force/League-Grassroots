import { timingSafeEqual } from 'node:crypto';

/** Grassroots calls the League API with `Authorization: Bearer <LEAGUE_API_KEY>` (or `x-api-key`). */
export function apiKeyOk(req: Request): boolean {
  const expected = process.env.LEAGUE_API_KEY;
  if (!expected) return false;
  const header = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? req.headers.get('x-api-key') ?? '';
  const a = Buffer.from(header), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export const unauthorized = () =>
  Response.json({ error: 'unauthorized', hint: 'Authorization: Bearer <LEAGUE_API_KEY>' }, { status: 401 });

export const json = (data: unknown, init?: ResponseInit) =>
  Response.json(data, { ...init, headers: { 'Cache-Control': 'no-store', ...(init?.headers ?? {}) } });
